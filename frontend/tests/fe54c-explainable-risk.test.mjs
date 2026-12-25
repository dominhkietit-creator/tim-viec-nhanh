import test from "node:test";
import assert from "node:assert/strict";
import { adaptRiskFindings, buildAdminRiskBreakdown, sanitizeRiskEvidence } from "../lib/risk.js";

test("FE5.4C: sanitizeRiskEvidence strips HTML tags, masks sensitive digit runs, and caps length at 120 chars", () => {
  const dirty = "<script>alert(1)</script> Yêu cầu gửi mã OTP 849201 và số thẻ 4111222233334444 " + "x".repeat(200);
  const clean = sanitizeRiskEvidence(dirty);
  assert.ok(!clean.includes("<script>"));
  assert.ok(!clean.includes("849201"));
  assert.ok(!clean.includes("4111222233334444"));
  assert.ok(clean.includes("[***]"));
  assert.ok(clean.length <= 120);
});

test("FE5.4C: adaptRiskFindings maps structured backend findings & evaluatorVersion without fabricating missing fields", () => {
  const structured = adaptRiskFindings({
    evaluatorVersion: "job-risk-rules-v2",
    riskFindings: [
      {
        signalCode: "FINANCIAL_REQUEST",
        category: "CONTENT_RISK",
        severity: "HIGH",
        title: "Yêu cầu tài chính",
        explanation: "Đề cập đặt cọc đồng phục trước khi nhận việc.",
        evidence: "Đặt cọc 500000 đồng",
        recommendation: "Không chuyển tiền trước khi xác minh.",
      },
    ],
  });
  assert.equal(structured.hasStructuredFindings, true);
  assert.equal(structured.evaluatorVersion, "job-risk-rules-v2");
  assert.equal(structured.groups.CONTENT_RISK.length, 1);
  assert.equal(structured.groups.CONTENT_RISK[0].evidence, "Đặt cọc [***] đồng");

  const fallback = buildAdminRiskBreakdown({
    riskLevel: "NEEDS_VERIFICATION",
    riskSignals: ["Doanh nghiệp chưa hoàn tất xác minh pháp nhân trên hệ thống."],
  });
  assert.equal(fallback.usesStructuredFindings, false);
  assert.equal(fallback.evaluatorVersion, null);
  assert.equal(fallback.companyVerificationSignals.length, 1);
  assert.equal(fallback.contentRiskSignals.length, 0);
});

test("FE5.4C: missing risk metadata never defaults to LOW and stays UNAVAILABLE", () => {
  const res = buildAdminRiskBreakdown({ id: 999, title: "Job without risk metadata" });
  assert.equal(res.level, null);
  assert.equal(res.meta, null);
  assert.equal(res.source, "UNAVAILABLE");
});
