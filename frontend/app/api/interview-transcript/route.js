import { execFile } from "node:child_process";
import { requireCandidateSession } from "@/lib/server-auth";
import {
  ALLOWED_STT_MIMES,
  LOCAL_VOICE_LIMITS,
  createVoiceResourceGuard,
  globalVoiceInferenceGuard,
  isLocalVoiceEnabled,
  validateAudioSignature,
} from "@/lib/local-voice-server";

const maxBytes = LOCAL_VOICE_LIMITS.sttMaxBytes;
const sttGuard = createVoiceResourceGuard({
  maxConcurrent: LOCAL_VOICE_LIMITS.sttMaxConcurrent,
  maxQueue: LOCAL_VOICE_LIMITS.sttMaxQueue,
  rateLimitPerWindow: LOCAL_VOICE_LIMITS.sttUserRateLimitPerMin,
  windowMs: 60_000,
});
let preparedWorker = null;

function startWorker() {
  let child;
  const controller = new AbortController();
  const result = new Promise((resolve) => {
    child = execFile(
      "/opt/piper/bin/python",
      ["/opt/whisper/transcribe-interview.py"],
      {
        encoding: "utf8",
        maxBuffer: 64 * 1024,
        signal: controller.signal,
      },
      (error, text) => resolve({ error, text })
    );
    child.stdin.on("error", () => {});
  });
  return { child, controller, result };
}

function prepareWorker() {
  if (sttGuard.getStats().active > 0 || preparedWorker) return;
  const worker = startWorker();
  preparedWorker = worker;
  worker.expiry = setTimeout(() => worker.controller.abort(), 100_000);
  worker.expiry.unref();
  void worker.result.then(() => {
    clearTimeout(worker.expiry);
    if (preparedWorker === worker) preparedWorker = null;
  });
}

export async function PUT(request) {
  if (!isLocalVoiceEnabled()) {
    return Response.json(
      { message: "Chế độ phỏng vấn giọng nói cục bộ hiện chưa được bật." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
  const auth = await requireCandidateSession(request);
  if (!auth.ok) return new Response(null, { status: auth.status });
  prepareWorker();
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}

function readTerms(header) {
  try {
    return [
      ...new Set(
        decodeURIComponent(header || "")
          .slice(0, 400)
          .split(",")
          .map((term) => term.trim())
          .filter((term) => /^(?=.{1,40}$)\.?[\p{L}\p{N}][\p{L}\p{N} .+#/_-]*$/u.test(term))
      ),
    ].slice(0, 16);
  } catch {
    return [];
  }
}

function normalizeTerms(text, terms) {
  return [...terms]
    .sort((a, b) => b.length - a.length)
    .reduce((transcript, term) => {
      const parts = term.split(/ +/).map(RegExp.escape);
      const escaped = parts.join("[ -]+");
      const pattern = new RegExp(`(?<![\\p{L}\\p{N}+#])${escaped}(?![\\p{L}\\p{N}+#])`, "giu");
      return transcript.replace(pattern, () => term);
    }, text);
}

async function readRecording(request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks = [];
  let bytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks, bytes);
}

async function transcribe(audio, terms, signal) {
  signal.throwIfAborted();
  const worker = preparedWorker ?? startWorker();
  preparedWorker = null;
  clearTimeout(worker.expiry);
  const vocabulary = Buffer.from(terms.join(", "));
  const size = Buffer.alloc(2);
  size.writeUInt16BE(vocabulary.length);
  const cancel = () => worker.controller.abort();
  const timeout = setTimeout(cancel, LOCAL_VOICE_LIMITS.sttTimeoutMs);
  signal.addEventListener("abort", cancel, { once: true });
  try {
    worker.child.stdin.end(Buffer.concat([size, vocabulary, audio]));
    const { text, error } = await worker.result;
    if (error) throw error;
    return text.trim().slice(0, 8000);
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener("abort", cancel);
  }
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
  const type = request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  if (!ALLOWED_STT_MIMES.has(type)) {
    return new Response(null, { status: 415 });
  }
  const rate = sttGuard.checkRateLimit(auth.userId ?? auth.email);
  if (!rate.ok) {
    return new Response(null, {
      status: 429,
      headers: { "Retry-After": String(rate.retryAfterSec), "Cache-Control": "no-store" },
    });
  }

  let release;
  let releaseGlobal;
  try {
    release = await sttGuard.acquire(request.signal);
    releaseGlobal = await globalVoiceInferenceGuard.acquire(request.signal);
  } catch (err) {
    release?.();
    if (err?.code === "ABORTED") return new Response(null, { status: 499 });
    return new Response(null, { status: 429, headers: { "Retry-After": "3", "Cache-Control": "no-store" } });
  }

  try {
    const audio = await readRecording(request);
    if (!audio) return new Response(null, { status: 413 });
    if (!audio.length) return new Response(null, { status: 400 });
    const sig = validateAudioSignature(audio, type);
    if (!sig.ok) {
      return new Response(null, { status: sig.reason === "UNSUPPORTED_MIME" ? 415 : 422 });
    }
    const terms = readTerms(request.headers.get("x-interview-terms"));
    const text = await transcribe(audio, terms, request.signal);
    return Response.json({ text: normalizeTerms(text, terms) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (request.signal.aborted) return new Response(null, { status: 499 });
    return new Response(null, { status: error?.code === 2 ? 422 : 503 });
  } finally {
    releaseGlobal?.();
    release?.();
  }
}
