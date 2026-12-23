import { execFile } from "node:child_process";
import { requireCandidateSession } from "@/lib/server-auth";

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

function synthesize(text) {
  return new Promise((resolve, reject) => {
    const child = execFile("/opt/piper/bin/python", [
      "-m", "piper_tts", "-m", "/opt/voice/vi_VN-vais1000-medium.onnx",
      "--output-raw", "--sentence-silence", "0.22",
    ], {
      encoding: "buffer",
      timeout: 12000,
      maxBuffer: 8 * 1024 * 1024,
    }, (error, audio) => {
      if (error || !audio.length) {
        reject(error || new Error("Piper returned no audio"));
        return;
      }
      resolve(makeWav(audio));
    });
    child.stdin.on("error", reject);
    child.stdin.end(text, "utf8");
  });
}

export async function POST(request) {
  const auth = await requireCandidateSession(request);
  if (!auth.ok) {
    return new Response(null, { status: auth.status });
  }
  const text = (await request.json().catch(() => null))?.text;
  if (typeof text !== "string" || !text.trim() || text.length > 2000) {
    return new Response(null, { status: 400 });
  }
  try {
    return new Response(await synthesize(text), {
      headers: { "Content-Type": "audio/wav", "Cache-Control": "no-store" },
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}
