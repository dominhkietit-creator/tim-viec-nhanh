import { execFile } from "node:child_process";
import { requireCandidateSession } from "@/lib/server-auth";
import {
  LOCAL_VOICE_LIMITS,
  createVoiceResourceGuard,
  globalVoiceInferenceGuard,
  isLocalVoiceEnabled,
  sanitizeTtsText,
} from "@/lib/local-voice-server";

const ttsGuard = createVoiceResourceGuard({
  maxConcurrent: LOCAL_VOICE_LIMITS.ttsMaxConcurrent,
  maxQueue: LOCAL_VOICE_LIMITS.ttsMaxQueue,
  queueTimeoutMs: LOCAL_VOICE_LIMITS.ttsQueueTimeoutMs,
  rateLimitPerWindow: LOCAL_VOICE_LIMITS.ttsUserRateLimitPerMin,
  windowMs: 60_000,
});

function makeWav(pcm) {
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(pcm.length + 36, 4);
  header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(22050, 24);
  header.writeUInt32LE(44100, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

function synthesize(text, signal) {
  if (signal?.aborted) {
    return Promise.reject(Object.assign(new Error("Request aborted"), { code: "ABORTED" }));
  }
  return new Promise((resolve, reject) => {
    const controller = new AbortController();
    const cancel = () => controller.abort();
    const timeout = setTimeout(cancel, LOCAL_VOICE_LIMITS.ttsTimeoutMs);
    signal?.addEventListener("abort", cancel, { once: true });

    const cleanup = () => {
      clearTimeout(timeout);
      signal?.removeEventListener("abort", cancel);
    };

    const child = execFile(
      "/opt/piper/bin/python",
      [
        "-m",
        "piper_tts",
        "-m",
        "/opt/voice/vi_VN-vais1000-medium.onnx",
        "--output-raw",
        "--sentence-silence",
        "0.22",
      ],
      {
        encoding: "buffer",
        maxBuffer: 8 * 1024 * 1024,
        signal: controller.signal,
      },
      (error, audio) => {
        cleanup();
        if (error || !audio || !audio.length) {
          reject(error || new Error("Piper returned no audio"));
          return;
        }
        resolve(makeWav(audio));
      }
    );
    child.stdin.on("error", () => {});
    child.stdin.end(text, "utf8");
  });
}

export async function POST(request) {
  if (!isLocalVoiceEnabled()) {
    return Response.json(
      { message: "Chế độ phỏng vấn giọng nói cục bộ hiện chưa được bật." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
  const auth = await requireCandidateSession(request);
  if (!auth.ok) {
    return new Response(null, { status: auth.status });
  }
  const rawText = (await request.json().catch(() => null))?.text;
  const validated = sanitizeTtsText(rawText, LOCAL_VOICE_LIMITS.ttsMaxChars);
  if (!validated.ok) {
    return new Response(null, { status: 400 });
  }

  const rate = ttsGuard.checkRateLimit(auth.userId ?? auth.email);
  if (!rate.ok) {
    return new Response(null, {
      status: 429,
      headers: { "Retry-After": String(rate.retryAfterSec), "Cache-Control": "no-store" },
    });
  }

  let release;
  let releaseGlobal;
  try {
    release = await ttsGuard.acquire(request.signal);
    releaseGlobal = await globalVoiceInferenceGuard.acquire(request.signal);
  } catch (err) {
    release?.();
    if (err?.code === "ABORTED") return new Response(null, { status: 499 });
    return new Response(null, { status: 429, headers: { "Retry-After": "2", "Cache-Control": "no-store" } });
  }

  try {
    const wav = await synthesize(validated.text, request.signal);
    return new Response(wav, {
      headers: { "Content-Type": "audio/wav", "Cache-Control": "no-store" },
    });
  } catch {
    if (request.signal.aborted) return new Response(null, { status: 499 });
    return new Response(null, { status: 503 });
  } finally {
    releaseGlobal?.();
    release?.();
  }
}
