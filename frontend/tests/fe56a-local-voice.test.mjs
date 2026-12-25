import test from "node:test";
import assert from "node:assert/strict";
import {
  LOCAL_VOICE_LIMITS,
  createVoiceResourceGuard,
  isLocalVoiceEnabled,
  sanitizeTtsText,
  validateAudioSignature,
} from "../lib/local-voice-server.js";
import {
  LOCAL_VOICE_STATES,
  classifyLocalVoiceError,
  createInitialVoiceState,
  detectBrowserAudioSupport,
  localVoiceReducer,
} from "../lib/local-voice-client.js";

test("FE5.6A: AI_LOCAL_VOICE_ENABLED defaults to false (fail-closed)", () => {
  assert.equal(isLocalVoiceEnabled({}), false);
  assert.equal(isLocalVoiceEnabled({ AI_LOCAL_VOICE_ENABLED: "false" }), false);
  assert.equal(isLocalVoiceEnabled({ AI_LOCAL_VOICE_ENABLED: "1" }), false);
  assert.equal(isLocalVoiceEnabled({ AI_LOCAL_VOICE_ENABLED: "true" }), true);
});

test("FE5.6A: validateAudioSignature verifies magic bytes and rejects spoofed MIME headers", () => {
  const wavBuf = Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WAVE"), Buffer.alloc(16)]);
  const webmBuf = Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(16)]);
  const oggBuf = Buffer.concat([Buffer.from("OggS"), Buffer.alloc(16)]);
  const mp4Buf = Buffer.concat([Buffer.alloc(4), Buffer.from("ftyp"), Buffer.alloc(16)]);
  const spoofedText = Buffer.from("<html>not audio at all</html>");

  assert.equal(validateAudioSignature(wavBuf, "audio/wav").ok, true);
  assert.equal(validateAudioSignature(webmBuf, "audio/webm;codecs=opus").ok, true);
  assert.equal(validateAudioSignature(oggBuf, "audio/ogg").ok, true);
  assert.equal(validateAudioSignature(mp4Buf, "audio/mp4").ok, true);

  // Spoofed Content-Type must be rejected
  assert.equal(validateAudioSignature(spoofedText, "audio/wav").ok, false);
  assert.equal(validateAudioSignature(wavBuf, "audio/webm").ok, false);
  assert.equal(validateAudioSignature(Buffer.alloc(4), "audio/wav").ok, false);
  assert.equal(validateAudioSignature(wavBuf, "application/octet-stream").ok, false);
});

test("FE5.6A: sanitizeTtsText normalizes Unicode, strips control chars, and enforces limits", () => {
  assert.equal(sanitizeTtsText("").ok, false);
  assert.equal(sanitizeTtsText("   \t\n  ").ok, false);
  assert.equal(sanitizeTtsText("### @@@ !!!").ok, false);
  assert.equal(sanitizeTtsText("a".repeat(LOCAL_VOICE_LIMITS.ttsMaxChars + 1)).ok, false);

  const clean = sanitizeTtsText("Xin chào\u0000  bạn\u0007, hãy giới thiệu   Spring Boot!");
  assert.equal(clean.ok, true);
  assert.equal(clean.text, "Xin chào bạn , hãy giới thiệu Spring Boot!".replace(" ,", ","));
});

test("FE5.6A: createVoiceResourceGuard enforces concurrency, bounded queue, abort, and per-user rate limit", async () => {
  let now = 1_000_000;
  const guard = createVoiceResourceGuard({
    maxConcurrent: 1,
    maxQueue: 1,
    queueTimeoutMs: 500,
    rateLimitPerWindow: 2,
    windowMs: 60_000,
    nowFn: () => now,
  });

  // Per-user rate limit
  assert.equal(guard.checkRateLimit("user-1").ok, true);
  assert.equal(guard.checkRateLimit("user-1").ok, true);
  const limited = guard.checkRateLimit("user-1");
  assert.equal(limited.ok, false);
  assert.ok(limited.retryAfterSec >= 1);
  // Separate user unaffected
  assert.equal(guard.checkRateLimit("user-2").ok, true);

  // Concurrency + bounded queue
  const rel1 = await guard.acquire();
  const ac2 = new AbortController();
  const p2 = guard.acquire(ac2.signal);
  // Queue is now full (maxQueue=1), 3rd request fails fast
  await assert.rejects(() => guard.acquire(), (err) => err.code === "QUEUE_FULL");
  // Abort queued request cleanly
  ac2.abort();
  await assert.rejects(() => p2, (err) => err.code === "ABORTED");
  rel1();
  assert.equal(guard.getStats().active, 0);
  assert.equal(guard.getStats().queued, 0);
});

test("FE5.6A: localVoiceReducer enforces turn-based lifecycle, transcript review, duplicate & stale guards", () => {
  let st = createInitialVoiceState("sess-1", 0);
  assert.equal(st.status, LOCAL_VOICE_STATES.IDLE);

  // Permission & ready
  st = localVoiceReducer(st, { type: "REQUEST_PERMISSION" });
  assert.equal(st.status, LOCAL_VOICE_STATES.REQUESTING_PERMISSION);
  st = localVoiceReducer(st, { type: "PERMISSION_GRANTED" });
  assert.equal(st.status, LOCAL_VOICE_STATES.READY);

  // Cannot record while TTS is playing (strictly turn-based)
  st = localVoiceReducer(st, { type: "BEGIN_TTS" });
  st = localVoiceReducer(st, { type: "TTS_PLAYING", turnToken: st.turnToken });
  assert.equal(st.status, LOCAL_VOICE_STATES.PLAYING_AUDIO);
  const blockedRec = localVoiceReducer(st, { type: "START_RECORDING" });
  assert.equal(blockedRec.status, LOCAL_VOICE_STATES.PLAYING_AUDIO);

  // TTS finishes -> READY -> RECORDING -> TRANSCRIBING -> REVIEW_TRANSCRIPT (never auto-submits!)
  st = localVoiceReducer(st, { type: "TTS_ENDED", turnToken: st.turnToken });
  st = localVoiceReducer(st, { type: "START_RECORDING" });
  const recToken = st.turnToken;
  st = localVoiceReducer(st, { type: "STOP_RECORDING_AND_TRANSCRIBE" });
  assert.equal(st.status, LOCAL_VOICE_STATES.TRANSCRIBING);

  // Stale transcript with wrong turnToken is ignored
  const stale = localVoiceReducer(st, { type: "TRANSCRIPT_RECEIVED", turnToken: recToken - 1, text: "old" });
  assert.equal(stale.status, LOCAL_VOICE_STATES.TRANSCRIBING);

  st = localVoiceReducer(st, { type: "TRANSCRIPT_RECEIVED", turnToken: recToken, text: "Tôi dùng Java" });
  assert.equal(st.status, LOCAL_VOICE_STATES.REVIEW_TRANSCRIPT);
  assert.equal(st.transcriptDraft, "Tôi dùng Java");

  // Candidate edits transcript before submitting
  st = localVoiceReducer(st, { type: "EDIT_TRANSCRIPT", text: "Tôi dùng Java và Spring Boot" });
  assert.equal(st.transcriptDraft, "Tôi dùng Java và Spring Boot");

  // Submit answer + duplicate submission guard
  st = localVoiceReducer(st, { type: "BEGIN_SUBMIT_ANSWER" });
  const submitToken = st.turnToken;
  const dup = localVoiceReducer(st, { type: "BEGIN_SUBMIT_ANSWER" });
  assert.equal(dup.turnToken, submitToken);

  st = localVoiceReducer(st, { type: "ANSWER_SUBMITTED", turnToken: submitToken, nextQuestionIndex: 1 });
  assert.equal(st.status, LOCAL_VOICE_STATES.READY);
  assert.equal(st.questionIndex, 1);

  // Error preserves session & draft and suggests Text Interview fallback
  st = localVoiceReducer(st, { type: "EDIT_TRANSCRIPT", text: "Nháp chưa gửi" });
  st = localVoiceReducer(st, { type: "VOICE_ERROR", code: "TIMEOUT", message: "Hết thời gian chờ" });
  assert.equal(st.status, LOCAL_VOICE_STATES.ERROR);
  assert.equal(st.sessionId, "sess-1");
  assert.equal(st.transcriptDraft, "Nháp chưa gửi");
  assert.equal(st.fallbackToText, true);
});

test("FE5.6A: detectBrowserAudioSupport and classifyLocalVoiceError handle edge cases cleanly", () => {
  assert.equal(detectBrowserAudioSupport(null).supported, false);
  assert.equal(detectBrowserAudioSupport({ isSecureContext: false }).reason, "INSECURE_CONTEXT");
  const supported = detectBrowserAudioSupport({
    isSecureContext: true,
    navigator: { mediaDevices: { getUserMedia: () => {} } },
    MediaRecorder: { isTypeSupported: (t) => t === "audio/webm;codecs=opus" },
  });
  assert.equal(supported.supported, true);
  assert.equal(supported.mimeType, "audio/webm;codecs=opus");

  assert.equal(classifyLocalVoiceError(429).code, "BUSY");
  assert.equal(classifyLocalVoiceError(503).code, "UNAVAILABLE");
  assert.equal(classifyLocalVoiceError(413).code, "TOO_LARGE");
  assert.equal(classifyLocalVoiceError({ name: "AbortError" }).code, "ABORTED");
});
