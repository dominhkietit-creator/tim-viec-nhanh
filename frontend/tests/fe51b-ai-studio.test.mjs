import test from "node:test";
import assert from "node:assert/strict";
import {
  classifyAiError,
  describeMatchScore,
  formatAllowanceReset,
  getEngineDisclosure,
  mapInterviewEnums,
  MAX_CV_PDF_BYTES,
  resolveAiStudioRouteState,
  validateCvPdfFile,
} from "../lib/ai-studio-helpers.js";
import { categorizeRiskSignals, resolveJobRisk } from "../lib/risk.js";

test("FE5.1B: resolveAiStudioRouteState supports ?jobId=, ?cvId=, legacy ?job=/?cv= and defaults to overview", () => {
  const empty = resolveAiStudioRouteState(new URLSearchParams(""));
  assert.deepEqual(empty, { initialTab: "overview", selectedJob: "", selectedCv: "" });

  // Clicking "So khớp AI" from Job Detail (?jobId=91) lands directly on match tab
  const fromJobDetail = resolveAiStudioRouteState(new URLSearchParams("jobId=91"));
  assert.deepEqual(fromJobDetail, { initialTab: "match", selectedJob: "91", selectedCv: "" });

  // Legacy ?tool=analysis&cv=12 maps to cv tab
  const legacyAnalysis = resolveAiStudioRouteState(new URLSearchParams("tool=analysis&cv=12"));
  assert.deepEqual(legacyAnalysis, { initialTab: "cv", selectedJob: "", selectedCv: "12" });

  // ?tool=interview&job=91&cvId=15
  const interview = resolveAiStudioRouteState(new URLSearchParams("tool=interview&job=91&cvId=15"));
  assert.deepEqual(interview, { initialTab: "interview", selectedJob: "91", selectedCv: "15" });
});

test("FE5.1B: getEngineDisclosure honestly distinguishes RULES vs GEMINI without mislabeling", () => {
  const rules = getEngineDisclosure("RULES-v1");
  assert.equal(rules.kind, "rules");
  assert.match(rules.label, /quy tắc/i);
  assert.doesNotMatch(rules.label, /gemini/i);

  const gemini = getEngineDisclosure("GEMINI-2.5-FLASH");
  assert.equal(gemini.kind, "gemini");
  assert.match(gemini.label, /Gemini/i);

  const fallback = getEngineDisclosure(null, "weighted-skill-match");
  assert.equal(fallback.kind, "rules");
});

test("FE5.1B: describeMatchScore handles high, medium, low, and null scores honestly (never 0% for null)", () => {
  const noData = describeMatchScore(null);
  assert.equal(noData.hasScore, false);
  assert.equal(noData.percent, null);
  assert.match(noData.label, /Chưa đủ dữ liệu/i);

  const undefData = describeMatchScore(undefined);
  assert.equal(undefData.hasScore, false);
  assert.equal(undefData.percent, null);

  const high = describeMatchScore(84.6);
  assert.equal(high.hasScore, true);
  assert.equal(high.percent, 85);
  assert.equal(high.tone, "emerald");

  const mid = describeMatchScore(62);
  assert.equal(mid.hasScore, true);
  assert.equal(mid.tone, "sky");

  const low = describeMatchScore(28);
  assert.equal(low.hasScore, true);
  assert.equal(low.tone, "amber");
  assert.doesNotMatch(low.summary, /kém|thất bại|loại/i);
});

test("FE5.1B: classifyAiError covers 401, consent 403, 429 quota, 503 Gemini unavailable, timeout, abort, PDF errors and redacts secrets", () => {
  const auth = classifyAiError({ status: 401, message: "Unauthorized" });
  assert.equal(auth.kind, "auth");
  assert.equal(auth.retryable, false);

  const consent = classifyAiError({ status: 403, code: "AI_CONSENT_REQUIRED", message: "Chưa cho phép phân tích CV" });
  assert.equal(consent.kind, "consent");
  assert.equal(consent.retryable, false);

  const quota = classifyAiError({ status: 429, message: "Hết lượt AI trong ngày" });
  assert.equal(quota.kind, "quota");
  assert.equal(quota.retryable, false);

  const unavail = classifyAiError({ status: 503, message: "Gemini API key AIzaSySecret123456789 not configured at http://localhost:8084" });
  assert.equal(unavail.kind, "unavailable");
  assert.doesNotMatch(unavail.message, /AIzaSySecret/);
  assert.doesNotMatch(unavail.message, /localhost:8084/);

  const timeout = classifyAiError({ status: 504, message: "Request timeout" });
  assert.equal(timeout.kind, "timeout");
  assert.equal(timeout.retryable, true);

  const aborted = classifyAiError({ name: "AbortError", message: "The user aborted a request." });
  assert.equal(aborted.kind, "aborted");
  assert.equal(aborted.retryable, false);

  const pdfScan = classifyAiError({ status: 422, message: "PDF is encrypted or image-only scan" });
  assert.equal(pdfScan.kind, "pdf_unreadable");

  const tooLarge = classifyAiError({ status: 413, message: "File too large" });
  assert.equal(tooLarge.kind, "file_too_large");
});

test("FE5.1B: validateCvPdfFile enforces PDF format, non-empty and 10MB limit", () => {
  assert.equal(validateCvPdfFile(null).valid, false);
  assert.equal(validateCvPdfFile({ name: "cv.docx", type: "application/msword", size: 1024 }).valid, false);
  assert.equal(validateCvPdfFile({ name: "empty.pdf", type: "application/pdf", size: 0 }).valid, false);
  assert.equal(validateCvPdfFile({ name: "huge.pdf", type: "application/pdf", size: MAX_CV_PDF_BYTES + 1 }).valid, false);
  assert.equal(validateCvPdfFile({ name: "resume.pdf", type: "application/pdf", size: 250_000 }).valid, true);
});

test("FE5.1B: mapInterviewEnums and formatAllowanceReset produce valid backend enums and safe dates", () => {
  assert.deepEqual(mapInterviewEnums("Kỹ thuật", "Mới tốt nghiệp"), {
    interviewType: "TECHNICAL",
    difficulty: "FRESHER",
  });
  assert.deepEqual(mapInterviewEnums("Hành vi", "Junior"), {
    interviewType: "BEHAVIORAL",
    difficulty: "JUNIOR",
  });
  assert.match(formatAllowanceReset("2026-12-25T17:00:00Z"), /UTC\+7/);
  assert.match(formatAllowanceReset("not-a-date"), /Chưa rõ/);
});

test("FE5.1B: Job risk categorization distinguishes unverified company without altering backend riskLevel", () => {
  const unverifiedOnly = resolveJobRisk({
    riskLevel: "NEEDS_VERIFICATION",
    riskSignals: ["Doanh nghiệp chưa hoàn tất xác minh pháp nhân trên hệ thống."],
  });
  // Backend riskLevel MUST remain NEEDS_VERIFICATION
  assert.equal(unverifiedOnly.level, "NEEDS_VERIFICATION");
  assert.equal(unverifiedOnly.onlyUnverifiedCompany, true);
  assert.equal(unverifiedOnly.verificationSignals.length, 1);
  assert.equal(unverifiedOnly.contentSignals.length, 0);

  const mixedSignals = categorizeRiskSignals([
    "Doanh nghiệp chưa hoàn tất xác minh pháp nhân trên hệ thống.",
    "FEE_OR_DEPOSIT",
  ]);
  assert.equal(mixedSignals.onlyUnverifiedCompany, false);
  assert.equal(mixedSignals.verificationSignals.length, 1);
  assert.equal(mixedSignals.contentSignals.length, 1);
});
