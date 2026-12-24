import test from "node:test";
import assert from "node:assert/strict";
import {
  ADMIN_KEYWORD_MAX_LENGTH,
  ADMIN_USERS_MAX_PAGE_SIZE,
  ADMIN_JOB_SERVICE_MAX_PAGE_SIZE,
  sanitizeAdminKeyword,
  clampAdminPageSize,
  formatAiCostLabel,
  normalizeCompanyVerificationStats,
  formatUnavailableMetrics,
  formatInterviewSubtitle,
  formatRecommendationBadge,
  resolveOfferPreviewFields,
  resolveAtsCandidateName,
} from "../lib/admin-metrics.js";
import { buildAdminQueryString } from "../lib/portal-helpers.js";
import { duplicateCv } from "../lib/apiClient.js";

test("FE4.8D P0: ATS candidateName handles real name, null, whitespace and never confuses applicationId vs candidateId", () => {
  assert.equal(
    resolveAtsCandidateName({ id: 41, candidateId: 54, candidateName: "Nguyễn Minh Anh" }),
    "Nguyễn Minh Anh"
  );
  assert.equal(
    resolveAtsCandidateName({ id: 41, candidateId: 54, candidateName: null }),
    "Ứng viên #54"
  );
  assert.equal(
    resolveAtsCandidateName({ id: 41, candidateId: 54, candidateName: "   " }),
    "Ứng viên #54"
  );
  assert.equal(
    resolveAtsCandidateName({ id: 41, candidateId: 54, candidateName: null }, { fullName: "Lê Thu Hà" }),
    "Lê Thu Hà"
  );
});

test("FE4.8D P0: Admin keyword search trims, caps at 200 chars, keeps %/_ safely, clamps page sizes, and preserves page=0", () => {
  const longInput = `   ${"a".repeat(250)}   `;
  const clean = sanitizeAdminKeyword(longInput);
  assert.equal(clean.length, ADMIN_KEYWORD_MAX_LENGTH);

  assert.equal(sanitizeAdminKeyword("  100% _test_  "), "100% _test_");
  assert.equal(clampAdminPageSize(120, ADMIN_USERS_MAX_PAGE_SIZE), 100);
  assert.equal(clampAdminPageSize(80, ADMIN_JOB_SERVICE_MAX_PAGE_SIZE), 50);
  assert.equal(clampAdminPageSize(0, ADMIN_JOB_SERVICE_MAX_PAGE_SIZE), 15);

  const qs = buildAdminQueryString({
    status: "PUBLISHED",
    keyword: sanitizeAdminKeyword("  Java %_  "),
    page: 0,
    size: clampAdminPageSize(50, ADMIN_JOB_SERVICE_MAX_PAGE_SIZE),
  });
  assert.equal(qs, "status=PUBLISHED&keyword=Java+%25_&page=0&size=50");
});

test("FE4.8D P0: Company verification stats separate historical revoked events from current statuses (18 companies)", () => {
  const normalized = normalizeCompanyVerificationStats(
    { pending: 13, needsAdditionalDocuments: 0, approved: 2, rejected: 2, unverified: 1, revoked: 1 },
    { total: 18, pending: 13, needsAdditionalDocuments: 0, verified: 2, rejected: 2, unverified: 1 }
  );

  assert.equal(normalized.total, 18);
  assert.equal(
    normalized.pending +
      normalized.needsAdditionalDocuments +
      normalized.verified +
      normalized.rejected +
      normalized.unverified,
    18
  );
  assert.equal(normalized.unverified, 1);
  assert.equal(normalized.historicalRevokedEvents, 1);
});

test("FE4.8D P0: Admin Dashboard PARTIAL unavailableMetrics maps clearly without coercing missing metrics to 0", () => {
  const labels = formatUnavailableMetrics(["accountsByRole", "aiUsage", "revenue"]);
  assert.equal(labels.length, 3);
  assert.ok(labels[0].includes("Auth Service"));
  assert.ok(labels[1].includes("AI Service"));
  assert.ok(labels[2].includes("Subscription Service"));
});

test("FE4.8D P0: AI cost displays 'Chưa có dữ liệu chi phí' for 0/null/unavailable and never shows $0.000", () => {
  assert.equal(formatAiCostLabel(0, false), "Chưa có dữ liệu chi phí");
  assert.equal(formatAiCostLabel(null, false), "Chưa có dữ liệu chi phí");
  assert.equal(formatAiCostLabel(undefined, false), "Chưa có dữ liệu chi phí");
  assert.equal(formatAiCostLabel(1.25, true), "Chưa có dữ liệu chi phí");
  assert.equal(formatAiCostLabel(0.125, false), "$0.125");
});

test("FE4.8D P0: Interview subtitle never renders undefined and recommendation never leaks raw STRONG_HIRE enum", () => {
  assert.equal(
    formatInterviewSubtitle({ applicationId: 44, jobTitle: "Data Analyst" }),
    "Data Analyst · Hồ sơ #44"
  );
  assert.equal(
    formatInterviewSubtitle({ applicationId: 44, roundName: "Vòng kỹ thuật" }),
    "Vòng kỹ thuật · Hồ sơ #44"
  );
  assert.equal(formatInterviewSubtitle({ applicationId: 44 }), "Buổi phỏng vấn · Hồ sơ #44");

  assert.equal(formatRecommendationBadge("STRONG_YES").label, "Rất khuyến nghị");
  assert.equal(formatRecommendationBadge("MIXED").label, "Cần cân nhắc");
  assert.equal(formatRecommendationBadge("STRONG_HIRE").label, "Chưa phân loại");
  assert.equal(formatRecommendationBadge("UNKNOWN_CODE").label, "Chưa phân loại");
});

test("FE4.8D P0: Offer Preview resolves official contract fields including employmentStartDate and offerLetter", () => {
  const pv = resolveOfferPreviewFields({
    id: 601,
    jobId: 97,
    jobTitle: "Senior Frontend Engineer",
    salaryAmount: 48000000,
    currency: "VND",
    employmentType: "HYBRID",
    employmentStartDate: "2027-01-15",
    expiresAt: "2027-01-05T17:00:00Z",
    offerLetter: "Thư mời nhận việc chính thức.",
    benefits: "Bảo hiểm sức khỏe cao cấp.",
  });

  assert.equal(pv.title, "Senior Frontend Engineer");
  assert.equal(pv.employmentStartDate, "2027-01-15");
  assert.equal(pv.offerLetter, "Thư mời nhận việc chính thức.");
  assert.equal(pv.benefits, "Bảo hiểm sức khỏe cao cấp.");
});

test("FE4.8D P0: Official CV duplicate calls POST /api/cvs/{id}/duplicate?title=... without expectedVersion and keeps remapped portrait", async () => {
  const calls = [];
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), method: init?.method, headers: init?.headers });
    return new Response(
      JSON.stringify({
        success: true,
        data: {
          id: 99,
          version: 1,
          title: "CV Backend (Bản sao)",
          structuredContent: { personal: { avatarUrl: "/api/cvs/99/portrait/new-key.jpg" } },
        },
      }),
      { status: 200, headers: { "content-type": "application/json" } }
    );
  };

  try {
    const res = await duplicateCv(39, "CV Backend (Bản sao)", { accessToken: "tok_test_123" });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].method, "POST");
    assert.ok(calls[0].url.startsWith("/api/cvs/39/duplicate?title="));
    assert.ok(!calls[0].url.includes("expectedVersion"));
    assert.equal(res.id, 99);
    assert.equal(res.version, 1);
    assert.equal(res.structuredContent.personal.avatarUrl, "/api/cvs/99/portrait/new-key.jpg");
  } finally {
    globalThis.fetch = origFetch;
  }
});
