import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createVoiceResourceGuard, LOCAL_VOICE_LIMITS } from "../lib/local-voice-server.js";
import { summarizeInterviewSession } from "../lib/interview-room-helpers.js";

test("FE5.6B: Combined global inference budget allows STT(1)+TTS(1) and queues 3rd concurrent request", async () => {
  const globalGuard = createVoiceResourceGuard({
    maxConcurrent: LOCAL_VOICE_LIMITS.globalMaxConcurrent, // 2
    maxQueue: LOCAL_VOICE_LIMITS.globalMaxQueue,
    queueTimeoutMs: 2000,
    rateLimitPerWindow: 100,
  });

  const relStt = await globalGuard.acquire();
  const relTts1 = await globalGuard.acquire();
  assert.equal(globalGuard.getStats().active, 2);

  let tts2Acquired = false;
  const pTts2 = globalGuard.acquire().then((rel) => {
    tts2Acquired = true;
    return rel;
  });
  await new Promise((r) => setTimeout(r, 15));
  assert.equal(tts2Acquired, false, "3rd concurrent inference must queue under global budget=2");
  assert.equal(globalGuard.getStats().queued, 1);

  relTts1();
  const relTts2 = await pTts2;
  assert.equal(tts2Acquired, true);
  relStt();
  relTts2();
  assert.equal(globalGuard.getStats().active, 0);
  assert.equal(globalGuard.getStats().queued, 0);
});

test("FE5.6B: AiInterviewRoom wires 3 modes, capabilities check, lazy LocalVoiceControls, and keeps InterviewVoice unmounted", () => {
  const roomSrc = fs.readFileSync(path.resolve("components/AiInterviewRoom.jsx"), "utf8");
  assert.match(roomSrc, /\/api\/local-voice\/capabilities/);
  assert.match(roomSrc, /dynamic\(\(\) => import\("\.\/LocalVoiceControls"\)/);
  assert.match(roomSrc, /mode-btn-text/);
  assert.match(roomSrc, /mode-btn-local-voice/);
  assert.match(roomSrc, /mode-btn-gemini-live/);
  assert.ok(!roomSrc.includes("InterviewVoice"), "Legacy InterviewVoice.jsx must remain unmounted");
});

test("FE5.6B: LocalVoiceControls enforces mandatory transcript review, 10 self-test sentences, and zero localStorage audio", () => {
  const lvSrc = fs.readFileSync(path.resolve("components/LocalVoiceControls.jsx"), "utf8");
  assert.match(lvSrc, /localVoiceReducer/);
  assert.match(lvSrc, /lv-transcript-editor/);
  assert.match(lvSrc, /lv-confirm-submit/);
  assert.match(lvSrc, /lv-switch-text/);
  assert.match(lvSrc, /HUMAN_SPEECH_TEST_SENTENCES/);
  assert.ok(!lvSrc.includes("localStorage"), "Raw audio must never be stored in localStorage");
});

test("FE5.6B: summarizeInterviewSession never converts null overallScore to 0", () => {
  const summary = summarizeInterviewSession(
    {
      status: "COMPLETED",
      engine: "RULES",
      questionCount: 3,
      answeredCount: 3,
      overallScore: null,
      messages: [
        { turnOrder: 1, aiQuestion: "Q1", candidateAnswer: "A1", score: null },
        { turnOrder: 2, aiQuestion: "Q2", candidateAnswer: "A2", score: 80 },
        { turnOrder: 3, aiQuestion: "Q3", candidateAnswer: "A3", score: 85 },
      ],
    },
    185
  );
  assert.equal(summary.hasScore, false);
  assert.equal(summary.overallScore, null);
  assert.equal(summary.answeredCount, 3);
  assert.equal(summary.questionCount, 3);
});
