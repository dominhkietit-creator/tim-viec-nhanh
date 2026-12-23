import { execFile } from "node:child_process";
import { requireCandidateSession } from "@/lib/server-auth";

const maxBytes = 2 * 1024 * 1024;
let transcribing = false;
let preparedWorker = null;

function startWorker() {
  let child;
  const controller = new AbortController();
  const result = new Promise((resolve) => {
    child = execFile("/opt/piper/bin/python", ["/opt/whisper/transcribe-interview.py"], {
      encoding: "utf8", maxBuffer: 64 * 1024, signal: controller.signal,
    }, (error, text) => resolve({ error, text }));
    child.stdin.on("error", () => {});
  });
  return { child, controller, result };
}

function prepareWorker() {
  if (transcribing || preparedWorker) return;
  const worker = startWorker();
  preparedWorker = worker;
  worker.expiry = setTimeout(() => worker.controller.abort(), 100000);
  worker.expiry.unref();
  void worker.result.then(() => {
    clearTimeout(worker.expiry);
    if (preparedWorker === worker) preparedWorker = null;
  });
}

export async function PUT(request) {
  const auth = await requireCandidateSession(request);
  if (!auth.ok) return new Response(null, { status: auth.status });
  prepareWorker();
  return new Response(null, { status: 204 });
}

function readTerms(header) {
  try {
    return [...new Set(decodeURIComponent(header || "").slice(0, 400).split(",")
      .map((term) => term.trim()).filter((term) => /^(?=.{1,40}$)\.?[\p{L}\p{N}][\p{L}\p{N} .+#/_-]*$/u.test(term)))]
      .slice(0, 16);
  } catch {
    return [];
  }
}

function normalizeTerms(text, terms) {
  return [...terms].sort((a, b) => b.length - a.length).reduce((transcript, term) => {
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
  const timeout = setTimeout(cancel, 60000);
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
  const auth = await requireCandidateSession(request);
  if (!auth.ok) {
    return new Response(null, { status: auth.status });
  }
  const type = request.headers.get("content-type")?.split(";")[0];
  if (!["audio/webm", "audio/ogg", "audio/mp4", "audio/wav"].includes(type)) {
    return new Response(null, { status: 415 });
  }
  if (transcribing) return new Response(null, { status: 429 });
  transcribing = true;
  try {
    const audio = await readRecording(request);
    if (!audio) return new Response(null, { status: 413 });
    if (!audio.length) return new Response(null, { status: 400 });
    const terms = readTerms(request.headers.get("x-interview-terms"));
    const text = await transcribe(audio, terms, request.signal);
    return Response.json({ text: normalizeTerms(text, terms) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return new Response(null, { status: error.code === 2 ? 422 : 503 });
  } finally {
    transcribing = false;
  }
}
