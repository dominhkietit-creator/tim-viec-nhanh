import test from "node:test";
import assert from "node:assert/strict";
import {
  ADMIN_RISK_FILTER_RUNTIME_READY,
  ADMIN_RISK_LEVEL_OPTIONS,
  buildAdminJobsQuery,
  buildAdminJobsUrl,
  isAdminRiskFilterEnabled,
  parseAdminJobsUrlState,
} from "../lib/admin-metrics.js";
import { buildAdminRiskBreakdown } from "../lib/risk.js";

test("FE5.4B: isAdminRiskFilterEnabled defaults to true and respects explicit legacy false override", () => {
  assert.equal(ADMIN_RISK_FILTER_RUNTIME_READY, true);
  assert.equal(isAdminRiskFilterEnabled(undefined), true);
  assert.equal(isAdminRiskFilterEnabled(""), true);
  assert.equal(isAdminRiskFilterEnabled("true"), true);
  assert.equal(isAdminRiskFilterEnabled("false"), false);
  assert.equal(isAdminRiskFilterEnabled("0"), false);
  assert.equal(isAdminRiskFilterEnabled("off"), false);
});

test("FE5.4B: ADMIN_RISK_LEVEL_OPTIONS uses clean Vietnamese labels without raw enum jargon", () => {
  const labels = ADMIN_RISK_LEVEL_OPTIONS.map((o) => o.label);
  assert.deepEqual(labels, [
    "Tất cả mức đánh giá",
    "Ít dấu hiệu cần lưu ý",
    "Cần xác minh thêm",
    "Cần đặc biệt thận trọng",
  ]);
  for (const label of labels) {
    assert.ok(!/WAITING_BACKEND|5\.1A|LOW|HIGH_CAUTION|NEEDS_VERIFICATION/.test(label));
  }
});

test("FE5.4B: parseAdminJobsUrlState and buildAdminJobsUrl round-trip combined filters cleanly", () => {
  const url = buildAdminJobsUrl({
    status: "PUBLISHED",
    riskLevel: "NEEDS_VERIFICATION",
    keyword: "  Java  ",
    page: 2,
    riskFilterEnabled: true,
  });
  assert.equal(url, "/admin/jobs?status=PUBLISHED&riskLevel=NEEDS_VERIFICATION&keyword=Java&page=2");

  const parsed = parseAdminJobsUrlState(new URLSearchParams(url.split("?")[1]));
  assert.deepEqual(parsed, {
    status: "PUBLISHED",
    riskLevel: "NEEDS_VERIFICATION",
    keyword: "Java",
    page: 2,
  });

  // Invalid params sanitize safely back to defaults
  const sanitized = parseAdminJobsUrlState(
    new URLSearchParams("status=BAD&riskLevel=INVALID&page=-3&keyword=   ")
  );
  assert.deepEqual(sanitized, { status: "ALL", riskLevel: "ALL", keyword: "", page: 0 });
});

test("FE5.4B: buildAdminJobsQuery preserves page=0, ignores invalid riskLevel, and supports combined filters", () => {
  const q = buildAdminJobsQuery({
    status: "PUBLISHED",
    keyword: "Backend",
    riskLevel: "LOW",
    page: 0,
    size: 15,
  });
  assert.deepEqual(q, {
    status: "PUBLISHED",
    keyword: "Backend",
    riskLevel: "LOW",
    page: 0,
    size: 15,
  });

  const invalid = buildAdminJobsQuery({
    status: "ALL",
    riskLevel: "INVALID_ENUM",
    page: 0,
    size: 15,
  });
  assert.equal(invalid.riskLevel, undefined);
  assert.equal(invalid.page, 0);
});

test("FE5.4B: buildAdminRiskBreakdown separates verification, content, and JD quality without inventing findings", () => {
  const breakdown = buildAdminRiskBreakdown({
    riskLevel: "HIGH_CAUTION",
    riskSignals: [
      "Doanh nghiệp chưa hoàn tất xác minh pháp nhân trên hệ thống.",
      "Tin tuyển dụng có nội dung liên quan đến yêu cầu đặt cọc hoặc đóng phí.",
      "Mô tả công việc quá ngắn và thiếu thông tin cụ thể.",
    ],
  });
  assert.equal(breakdown.level, "HIGH_CAUTION");
  assert.equal(breakdown.usesStructuredFindings, false);
  assert.equal(breakdown.companyVerificationSignals.length, 1);
  assert.equal(breakdown.contentRiskSignals.length, 1);
  assert.equal(breakdown.jobQualitySignals.length, 1);
  // Never accuses of scam
  assert.ok(!/lừa đảo/i.test(breakdown.meta.label));
  assert.ok(!/lừa đảo/i.test(breakdown.meta.tooltip));

  // Missing riskLevel NEVER defaults to LOW
  const missing = buildAdminRiskBreakdown({ riskLevel: null, riskSignals: [] });
  assert.equal(missing.level, null);
  assert.equal(missing.source, "UNAVAILABLE");
});
