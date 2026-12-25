import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { isJobClosedOrExpired, resolveSafeReturnPath } from "../lib/auth-return-path.js";

test("FE5.3B: resolveSafeReturnPath preserves Candidate/CV Builder/Interview/Offer/Job/AI deep-links and blocks open redirects", () => {
  assert.equal(
    resolveSafeReturnPath("/cv-templates/builder?template=executive-navy"),
    "/cv-templates/builder?template=executive-navy"
  );
  assert.equal(
    resolveSafeReturnPath("/my-jobs/interviews?id=12"),
    "/my-jobs/interviews?id=12"
  );
  assert.equal(
    resolveSafeReturnPath("/my-jobs/offers?id=8"),
    "/my-jobs/offers?id=8"
  );
  assert.equal(
    resolveSafeReturnPath("/my-jobs/overview"),
    "/my-jobs/overview"
  );
  assert.equal(
    resolveSafeReturnPath("/jobs/fresher-dev-91/apply"),
    "/jobs/fresher-dev-91/apply"
  );
  assert.equal(
    resolveSafeReturnPath("/ai-studio?tool=match&jobId=91"),
    "/ai-studio?tool=match&jobId=91"
  );
  assert.equal(
    resolveSafeReturnPath("/companies/18"),
    "/companies/18"
  );

  // Security: reject open redirects & unsafe schemes
  assert.equal(resolveSafeReturnPath("//evil.com/phish"), "");
  assert.equal(resolveSafeReturnPath("https://evil.com/login"), "");
  assert.equal(resolveSafeReturnPath("javascript:alert(1)"), "");
  assert.equal(resolveSafeReturnPath("/\\evil.com"), "");
  assert.equal(resolveSafeReturnPath("/unknown-path"), "");
});

test("FE5.3B: isJobClosedOrExpired guards CLOSED, HIDDEN, and past expiresAt jobs cleanly", () => {
  const now = Date.parse("2026-12-24T12:00:00Z");
  assert.equal(isJobClosedOrExpired({ status: "CLOSED" }, now), true);
  assert.equal(isJobClosedOrExpired({ status: "HIDDEN" }, now), true);
  assert.equal(
    isJobClosedOrExpired({ status: "PUBLISHED", expiresAt: "2026-12-20T00:00:00Z" }, now),
    true
  );
  assert.equal(
    isJobClosedOrExpired({ status: "PUBLISHED", expiresAt: "2027-01-15T00:00:00Z" }, now),
    false
  );
  assert.equal(isJobClosedOrExpired({ status: "PUBLISHED" }, now), false);
});

test("FE5.3B: Local Voice InterviewVoice.jsx remains unmounted (read-only audit compliance)", () => {
  const studio = fs.readFileSync(
    path.resolve(import.meta.dirname, "../components/BackendAiStudio.jsx"),
    "utf8"
  );
  const room = fs.readFileSync(
    path.resolve(import.meta.dirname, "../components/AiInterviewRoom.jsx"),
    "utf8"
  );
  assert.doesNotMatch(studio, /InterviewVoice/);
  assert.doesNotMatch(room, /InterviewVoice/);
});
