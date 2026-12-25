import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  classifyMicError,
  formatElapsedSeconds,
  getVoiceStateMeta,
  summarizeInterviewSession,
} from "../lib/interview-room-helpers.js";

test("FE5.3A: classifyMicError handles permission denied, no device, busy mic, unsupported browser, quota, 401 and 503", () => {
  assert.equal(classifyMicError({ name: "NotAllowedError" }).kind, "permission_denied");
  assert.equal(classifyMicError({ name: "NotFoundError" }).kind, "no_device");
  assert.equal(classifyMicError({ name: "NotReadableError" }).kind, "device_busy");
  assert.equal(classifyMicError({ name: "NotSupportedError" }).kind, "unsupported");
  assert.equal(classifyMicError({ status: 429, message: "Hết lượt" }).kind, "quota");
  assert.equal(classifyMicError({ status: 401, message: "Unauthorized" }).kind, "auth");
  assert.equal(classifyMicError({ status: 503, message: "Gemini unavailable" }).kind, "unavailable");
});

test("FE5.3A: getVoiceStateMeta maps real LiveInterview state machine values honestly", () => {
  assert.equal(getVoiceStateMeta("idle", false).code, "idle");
  assert.equal(getVoiceStateMeta("connecting", false).code, "connecting");
  assert.equal(getVoiceStateMeta("live", false).code, "listening");
  assert.equal(getVoiceStateMeta("live", true).code, "speaking");
});

test("FE5.3A: formatElapsedSeconds formats MM:SS cleanly and clamps negative inputs", () => {
  assert.equal(formatElapsedSeconds(0), "00:00");
  assert.equal(formatElapsedSeconds(65), "01:05");
  assert.equal(formatElapsedSeconds(300), "05:00");
  assert.equal(formatElapsedSeconds(-5), "00:00");
});

test("FE5.3A: summarizeInterviewSession preserves missing score as null (never 0/100) and computes real duration", () => {
  const withScore = summarizeInterviewSession({
    status: "COMPLETED",
    questionCount: 3,
    answeredCount: 3,
    overallScore: 81.6,
    summaryFeedback: "Trả lời mạch lạc.",
    engine: "RULES-v1",
    startedAt: "2026-12-24T08:00:00Z",
    completedAt: "2026-12-24T08:04:15Z",
    messages: [{ turnOrder: 1, aiQuestion: "Q1", candidateAnswer: "A1", score: 82 }],
  });
  assert.equal(withScore.hasScore, true);
  assert.equal(withScore.overallScore, 82);
  assert.equal(withScore.durationFormatted, "04:15");
  assert.equal(withScore.answeredTurns.length, 1);

  // Missing score MUST NOT become 0/100
  const noScore = summarizeInterviewSession(
    {
      status: "ABANDONED",
      questionCount: 3,
      answeredCount: 0,
      overallScore: null,
      summaryFeedback: "",
      messages: [{ turnOrder: 1, aiQuestion: "Q1", candidateAnswer: null }],
    },
    42
  );
  assert.equal(noScore.hasScore, false);
  assert.equal(noScore.overallScore, null);
  assert.equal(noScore.answeredTurns.length, 0);
  assert.equal(noScore.durationFormatted, "00:42");
});

test("FE5.3A: Admin Jobs UI removes technical 5.1A.1 deploy text while preserving gated server-side filter", () => {
  const adminPage = fs.readFileSync(
    path.resolve(import.meta.dirname, "../app/admin/jobs/page-client.jsx"),
    "utf8"
  );
  assert.doesNotMatch(adminPage, /Chờ deploy lọc rủi ro/);
  assert.match(adminPage, /ADMIN_RISK_FILTER_RUNTIME_READY/);
});
