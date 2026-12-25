import fs from "node:fs";

export const LOCAL_VOICE_LIMITS = Object.freeze({
  globalMaxConcurrent: 2, // combined STT + TTS process-local ceiling (allows STT c1 + TTS c1, queues extra TTS)
  globalMaxQueue: 4,
  globalQueueTimeoutMs: 10_000,
  sttMaxBytes: 2 * 1024 * 1024, // 2 MB
  sttMaxDurationSec: 92, // enforced in transcribe-interview.py (92 * 16000 samples)
  sttTimeoutMs: 60_000,
  sttMaxConcurrent: 1, // benchmarked: 2 parallel Whisper processes hit ~1.03 GiB RAM & >200% CPU on 2 vCPU
  sttMaxQueue: 0,
  sttUserRateLimitPerMin: 12,
  ttsMaxChars: 1200,
  ttsTimeoutMs: 12_000,
  ttsMaxConcurrent: 2,
  ttsMaxQueue: 4,
  ttsQueueTimeoutMs: 8_000,
  ttsUserRateLimitPerMin: 24,
});

export const ALLOWED_STT_MIMES = new Set([
  "audio/webm",
  "audio/ogg",
  "audio/mp4",
  "audio/wav",
]);

const DEFAULT_ASSETS = {
  pythonBin: "/opt/piper/bin/python",
  whisperModel: "/opt/whisper/model.bin",
  whisperScript: "/opt/whisper/transcribe-interview.py",
  piperModel: "/opt/voice/vi_VN-vais1000-medium.onnx",
  piperConfig: "/opt/voice/vi_VN-vais1000-medium.onnx.json",
};

/**
 * Feature flag for Local Voice (default OFF / fail-closed).
 */
export function isLocalVoiceEnabled(env = process.env) {
  return String(env?.AI_LOCAL_VOICE_ENABLED ?? "false").trim().toLowerCase() === "true";
}

/**
 * Lightweight filesystem readiness check without loading models or spawning Python.
 * Never returns internal paths to callers.
 */
export function checkLocalVoiceRuntimeReadiness(assets = DEFAULT_ASSETS) {
  const existsNonEmpty = (p) => {
    try {
      const st = fs.statSync(p);
      return st.isFile() && st.size > 0;
    } catch {
      return false;
    }
  };
  const pythonReady = existsNonEmpty(assets.pythonBin);
  const sttReady = pythonReady && existsNonEmpty(assets.whisperModel) && existsNonEmpty(assets.whisperScript);
  const ttsReady = pythonReady && existsNonEmpty(assets.piperModel) && existsNonEmpty(assets.piperConfig);
  return {
    sttReady,
    ttsReady,
    ready: sttReady && ttsReady,
  };
}

/**
 * Validates binary file signature (magic bytes) so browser-supplied Content-Type is never trusted blindly.
 */
export function validateAudioSignature(buffer, contentType) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return { ok: false, reason: "EMPTY_OR_TOO_SHORT" };
  }
  const mime = String(contentType || "").split(";")[0].trim().toLowerCase();
  if (!ALLOWED_STT_MIMES.has(mime)) {
    return { ok: false, reason: "UNSUPPORTED_MIME" };
  }

  // WebM / Matroska EBML header: 1A 45 DF A3
  const isWebm =
    buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3;
  // Ogg container: "OggS"
  const isOgg =
    buffer[0] === 0x4f && buffer[1] === 0x67 && buffer[2] === 0x67 && buffer[3] === 0x53;
  // WAV / RIFF: "RIFF" .... "WAVE"
  const isWav =
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x41 &&
    buffer[10] === 0x56 &&
    buffer[11] === 0x45;
  // MP4 / ISO BMFF: "ftyp" at offset 4
  const isMp4 =
    buffer[4] === 0x66 && buffer[5] === 0x74 && buffer[6] === 0x79 && buffer[7] === 0x70;

  const matched =
    (mime === "audio/webm" && isWebm) ||
    (mime === "audio/ogg" && isOgg) ||
    (mime === "audio/wav" && isWav) ||
    (mime === "audio/mp4" && isMp4);

  return matched ? { ok: true, mime } : { ok: false, reason: "SIGNATURE_MISMATCH" };
}

/**
 * Normalizes and validates text input for Piper TTS.
 * Strips control characters, normalizes Unicode NFC, enforces maxChars.
 */
export function sanitizeTtsText(rawText, maxChars = LOCAL_VOICE_LIMITS.ttsMaxChars) {
  if (typeof rawText !== "string") {
    return { ok: false, reason: "INVALID_TYPE", text: "" };
  }
  const normalized = rawText
    .normalize("NFC")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!normalized) {
    return { ok: false, reason: "EMPTY_TEXT", text: "" };
  }
  if (normalized.length > maxChars) {
    return { ok: false, reason: "TEXT_TOO_LONG", text: "" };
  }
  // Ensure at least one letter or digit exists so symbol-only payloads don't waste Piper CPU
  if (!/[\p{L}\p{N}]/u.test(normalized)) {
    return { ok: false, reason: "NO_SPEAKABLE_CONTENT", text: "" };
  }
  return { ok: true, reason: null, text: normalized };
}

/**
 * Process-local concurrency guard with bounded queue + sliding-window per-user rate limiter.
 * NOTE: Scope is single Node.js process; does not coordinate across multiple horizontal replicas.
 */
export function createVoiceResourceGuard({
  maxConcurrent = 1,
  maxQueue = 0,
  queueTimeoutMs = 5_000,
  rateLimitPerWindow = 12,
  windowMs = 60_000,
  nowFn = () => Date.now(),
} = {}) {
  let active = 0;
  const queue = [];
  const userHits = new Map();

  function checkRateLimit(userKey) {
    const key = String(userKey ?? "anonymous");
    const now = nowFn();
    const cutoff = now - windowMs;
    const timestamps = (userHits.get(key) || []).filter((ts) => ts > cutoff);
    if (timestamps.length >= rateLimitPerWindow) {
      userHits.set(key, timestamps);
      const retryAfterSec = Math.max(1, Math.ceil((timestamps[0] + windowMs - now) / 1000));
      return { ok: false, retryAfterSec };
    }
    timestamps.push(now);
    userHits.set(key, timestamps);
    // Keep map bounded if many users hit over time
    if (userHits.size > 2000) {
      for (const [k, arr] of userHits.entries()) {
        if (!arr.some((ts) => ts > cutoff)) userHits.delete(k);
      }
    }
    return { ok: true, retryAfterSec: 0 };
  }

  function release() {
    active = Math.max(0, active - 1);
    while (queue.length > 0 && active < maxConcurrent) {
      const next = queue.shift();
      if (next.cancelled) continue;
      clearTimeout(next.timer);
      if (next.signal && next.onAbort) {
        next.signal.removeEventListener("abort", next.onAbort);
      }
      active += 1;
      next.resolve(release);
      return;
    }
  }

  function acquire(signal) {
    if (signal?.aborted) {
      return Promise.reject(Object.assign(new Error("Request aborted"), { code: "ABORTED" }));
    }
    if (active < maxConcurrent) {
      active += 1;
      return Promise.resolve(release);
    }
    if (queue.length >= maxQueue) {
      return Promise.reject(Object.assign(new Error("Voice worker queue full"), { code: "QUEUE_FULL" }));
    }
    return new Promise((resolve, reject) => {
      const entry = { cancelled: false, resolve, reject, timer: null, signal, onAbort: null };
      entry.timer = setTimeout(() => {
        entry.cancelled = true;
        if (signal && entry.onAbort) signal.removeEventListener("abort", entry.onAbort);
        reject(Object.assign(new Error("Voice worker queue timeout"), { code: "QUEUE_TIMEOUT" }));
      }, queueTimeoutMs);
      entry.timer.unref?.();
      if (signal) {
        entry.onAbort = () => {
          entry.cancelled = true;
          clearTimeout(entry.timer);
          reject(Object.assign(new Error("Request aborted"), { code: "ABORTED" }));
        };
        signal.addEventListener("abort", entry.onAbort, { once: true });
      }
      queue.push(entry);
    });
  }

  function getStats() {
    return { active, queued: queue.filter((q) => !q.cancelled).length, maxConcurrent, maxQueue };
  }

  return { checkRateLimit, acquire, getStats };
}

/**
 * Shared process-local global inference budget across STT + TTS routes.
 * Prevents simultaneous STT(1) + TTS(2) CPU/RAM spikes on a single VPS container.
 */
export const globalVoiceInferenceGuard = createVoiceResourceGuard({
  maxConcurrent: LOCAL_VOICE_LIMITS.globalMaxConcurrent,
  maxQueue: LOCAL_VOICE_LIMITS.globalMaxQueue,
  queueTimeoutMs: LOCAL_VOICE_LIMITS.globalQueueTimeoutMs,
  rateLimitPerWindow: 1000,
  windowMs: 60_000,
});
