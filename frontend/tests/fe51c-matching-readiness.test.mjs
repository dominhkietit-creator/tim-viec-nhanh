import test from "node:test";
import assert from "node:assert/strict";
import {
  assessMatchCompleteness,
  buildAiStudioUrl,
  classifyAiError,
  describeMatchScore,
  filterJobsForPicker,
  resolveAiStudioRouteState,
  resolveSmartNextAction,
} from "../lib/ai-studio-helpers.js";
import { adaptRiskFindings, resolveJobRisk } from "../lib/risk.js";

test("FE5.1C: describeMatchScore covers 0%, 25%, 50%, 75%, 100% and null distinctly without recomputing weights", () => {
  const s0 = describeMatchScore(0);
  assert.equal(s0.hasScore, true);
  assert.equal(s0.percent, 0);
  assert.match(s0.summary, /khác nhau|từ khóa/i);

  const s25 = describeMatchScore(25);
  assert.equal(s25.percent, 25);
  assert.equal(s25.tone, "amber");

  const s50 = describeMatchScore(50);
  assert.equal(s50.percent, 50);
  assert.equal(s50.tone, "sky");

  const s75 = describeMatchScore(75);
  assert.equal(s75.percent, 75);
  assert.equal(s75.tone, "emerald");

  const s100 = describeMatchScore(100);
  assert.equal(s100.percent, 100);
  assert.equal(s100.tone, "emerald");

  const sNull = describeMatchScore(null);
  assert.equal(sNull.hasScore, false);
  assert.equal(sNull.percent, null);
  assert.match(sNull.summary, /Thiếu dữ liệu khác với điểm thấp/i);
});

test("FE5.1C: assessMatchCompleteness handles fresh graduate, JD without skills, different industry, and insufficient data", () => {
  // Fresh graduate / CV without experience
  const freshGrad = assessMatchCompleteness({
    overallScore: 72,
    skillScore: 72,
    experienceScore: null,
  });
  assert.equal(freshGrad.status, "PARTIAL");
  assert.equal(freshGrad.hasSkillScore, true);
  assert.equal(freshGrad.hasExperienceScore, false);

  // JD without required skills
  const noSkillJd = assessMatchCompleteness({
    overallScore: 100,
    skillScore: null,
    experienceScore: 100,
  });
  assert.equal(noSkillJd.status, "PARTIAL");
  assert.equal(noSkillJd.hasSkillScore, false);
  assert.equal(noSkillJd.hasExperienceScore, true);

  // CV & Job in completely different industries (0% overlap, complete data)
  const diffIndustry = assessMatchCompleteness({
    overallScore: 0,
    skillScore: 0,
    experienceScore: 0,
  });
  assert.equal(diffIndustry.status, "COMPLETE");
  assert.equal(diffIndustry.hasOverallScore, true);

  // Both skill and experience missing -> overallScore null
  const insufficient = assessMatchCompleteness({
    overallScore: null,
    skillScore: null,
    experienceScore: null,
  });
  assert.equal(insufficient.status, "INSUFFICIENT");
  assert.equal(insufficient.hasOverallScore, false);
});

test("FE5.1C: buildAiStudioUrl round-trips with resolveAiStudioRouteState for refresh & back/forward stability", () => {
  const url1 = buildAiStudioUrl({ tab: "match", cvId: "12", jobId: "91" });
  assert.equal(url1, "/ai-studio?tool=match&cvId=12&jobId=91");
  const parsed1 = resolveAiStudioRouteState(new URLSearchParams(url1.split("?")[1]));
  assert.deepEqual(parsed1, { initialTab: "match", selectedCv: "12", selectedJob: "91" });

  const url2 = buildAiStudioUrl({ tab: "interview", cvId: "12", jobId: "91" });
  const parsed2 = resolveAiStudioRouteState(new URLSearchParams(url2.split("?")[1]));
  assert.deepEqual(parsed2, { initialTab: "interview", selectedCv: "12", selectedJob: "91" });

  const overviewUrl = buildAiStudioUrl({ tab: "overview", cvId: "", jobId: "" });
  assert.equal(overviewUrl, "/ai-studio");
});

test("FE5.1C: Job Safety Regression preserves HIGH_CAUTION when unverified company combines with fee or OTP/credential request", () => {
  // Unverified company alone -> NEEDS_VERIFICATION preserved, categorized cleanly
  const unverifiedOnly = resolveJobRisk({
    riskLevel: "NEEDS_VERIFICATION",
    riskSignals: ["Doanh nghiệp chưa hoàn tất xác minh pháp nhân trên hệ thống."],
  });
  assert.equal(unverifiedOnly.level, "NEEDS_VERIFICATION");
  assert.equal(unverifiedOnly.onlyUnverifiedCompany, true);

  // Unverified company + Fee/Deposit + OTP/Credential request -> HIGH_CAUTION MUST remain intact
  const highCaution = resolveJobRisk({
    riskLevel: "HIGH_CAUTION",
    riskSignals: [
      "UNVERIFIED_COMPANY",
      "FEE_OR_DEPOSIT",
      "CREDENTIAL_REQUEST",
    ],
  });
  assert.equal(highCaution.level, "HIGH_CAUTION");
  assert.equal(highCaution.onlyUnverifiedCompany, false);
  assert.equal(highCaution.verificationSignals.length, 1);
  assert.equal(highCaution.contentSignals.length, 2);
});

test("FE5.1C: API error matrix (timeout, 401, 403, 429, 503) produces safe non-leaking responses", () => {
  for (const [status, expectedKind] of [
    [401, "auth"],
    [403, "forbidden"],
    [429, "quota"],
    [503, "unavailable"],
    [504, "timeout"],
  ]) {
    const res = classifyAiError({ status, message: `Internal error at http://ai-service:8084` });
    assert.equal(res.kind, expectedKind);
    assert.doesNotMatch(res.message, /8084/);
  }
});

test("FE5.1C: resolveSmartNextAction prioritizes quota, no-CV, post-match, and ready-match from real state", () => {
  assert.equal(
    resolveSmartNextAction({ hasCvs: true, currentCv: { id: 1 }, currentJob: { id: 2, title: "Dev" }, hasMatches: false, requestsRemaining: 0 }).kind,
    "quota"
  );
  assert.equal(
    resolveSmartNextAction({ hasCvs: false, currentCv: null, currentJob: null, hasMatches: false, requestsRemaining: 10 }).kind,
    "no-cv"
  );
  assert.equal(
    resolveSmartNextAction({ hasCvs: true, currentCv: { id: 1 }, currentJob: { id: 2, title: "Dev" }, hasMatches: false, requestsRemaining: 10 }).kind,
    "ready-match"
  );
  assert.equal(
    resolveSmartNextAction({ hasCvs: true, currentCv: { id: 1 }, currentJob: { id: 2, title: "Dev" }, hasMatches: true, requestsRemaining: 9 }).kind,
    "post-match"
  );
});

test("FE5.1C: filterJobsForPicker filters by keyword and savedJobIds without network calls", () => {
  const jobs = [
    { id: 1, title: "Frontend React", companyName: "Alpha Tech", location: "Hà Nội" },
    { id: 2, title: "Backend Java", companyName: "Beta Soft", location: "TP.HCM" },
    { id: 3, title: "Data Analyst", companyName: "Alpha Tech", location: "Đà Nẵng" },
  ];
  assert.equal(filterJobsForPicker(jobs, { query: "alpha" }).length, 2);
  assert.equal(filterJobsForPicker(jobs, { onlySaved: true, savedJobIds: [2] }).length, 1);
  assert.equal(filterJobsForPicker(jobs, { query: "java", onlySaved: true, savedJobIds: [1] }).length, 0);
});

test("FE5.1C: adaptRiskFindings is backward-compatible with riskSignals and handles LOW & UNAVAILABLE", () => {
  // Missing riskFindings -> hasStructuredFindings: false, never fabricates
  const legacy = adaptRiskFindings({ riskLevel: "LOW", riskSignals: [] });
  assert.equal(legacy.hasStructuredFindings, false);

  const unavailable = resolveJobRisk({});
  assert.equal(unavailable.level, null);
  assert.equal(unavailable.source, "UNAVAILABLE");

  // Structured riskFindings (future Backend 5.1A.1) -> grouped cleanly
  const structured = adaptRiskFindings({
    riskFindings: [
      { signalCode: "UNVERIFIED_COMPANY", category: "COMPANY_VERIFICATION", severity: "MEDIUM", title: "Chưa xác minh", explanation: "Doanh nghiệp chưa xác minh pháp nhân.", recommendation: "Kiểm tra mã số thuế trước khi ứng tuyển." },
      { signalCode: "FEE_OR_DEPOSIT", category: "CONTENT_RISK", severity: "HIGH", title: "Yêu cầu đặt cọc", explanation: "Có đề cập đóng phí.", recommendation: "Không chuyển tiền đặt cọc." },
      { signalCode: "SPARSE_JD", category: "JOB_QUALITY", severity: "LOW", title: "Mô tả ngắn", explanation: "Thiếu chi tiết công việc." },
    ],
  });
  assert.equal(structured.hasStructuredFindings, true);
  assert.equal(structured.groups.COMPANY_VERIFICATION.length, 1);
  assert.equal(structured.groups.CONTENT_RISK.length, 1);
  assert.equal(structured.groups.JOB_QUALITY.length, 1);
  assert.equal(structured.recommendations.length, 2);
});
