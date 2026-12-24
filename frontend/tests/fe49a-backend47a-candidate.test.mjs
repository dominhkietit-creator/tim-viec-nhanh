import test from "node:test";
import assert from "node:assert/strict";
import { buildDiscoveryQuery, DISCOVERY_KEYWORD_MAX } from "../lib/recruiter-quota.js";
import {
  formatInterviewSubtitle,
  formatRecommendationBadge,
  resolveOfferPreviewFields,
} from "../lib/admin-metrics.js";
import { EVALUATION_RECOMMENDATION, INVITE_STATUS } from "../lib/format.js";
import {
  parseJobSearchParams,
  serializeJobSearchParams,
  buildPublicJobsApiQuery,
  resolveJobApplyCtaState,
  toggleSavedJobIds,
  saveRecentSearch,
  readRecentSearches,
  removeRecentSearch,
  clearRecentSearches,
} from "../lib/candidate-search.js";

test("FE4.9A P0: Discovery pagination query trims/caps at 200, keeps page=0, and omits skillId until Backend 4.7B", () => {
  const qs = buildDiscoveryQuery({
    keyword: `  ${"x".repeat(250)}  `,
    location: "  TP. Hồ Chí Minh ",
    workType: "REMOTE",
    education: "BACHELOR",
    openToWork: true,
    skillId: 7, // must be omitted until 4.7B
    sort: "name",
    page: 0,
    size: 20,
  });
  const sp = new URLSearchParams(qs);
  assert.equal(sp.get("keyword").length, DISCOVERY_KEYWORD_MAX);
  assert.equal(sp.get("location"), "TP. Hồ Chí Minh");
  assert.equal(sp.get("workType"), "REMOTE");
  assert.equal(sp.get("education"), "BACHELOR");
  assert.equal(sp.get("openToWork"), "true");
  assert.equal(sp.get("sort"), "name");
  assert.equal(sp.get("page"), "0");
  assert.equal(sp.get("size"), "20");
  assert.equal(sp.get("skillId"), null);
});

test("FE4.9A P0: Invitation cancellation enum CANCELLED is mapped to Vietnamese 'Đã thu hồi'", () => {
  assert.equal(INVITE_STATUS.CANCELLED.label, "Đã thu hồi");
  assert.equal(INVITE_STATUS.SENT.label, "Đã gửi");
});

test("FE4.9A P0: Interview uses official recommendation enum (STRONG_YES, YES, MIXED, NO, STRONG_NO) & nullable candidateName/positionTitle", () => {
  assert.deepEqual(Object.keys(EVALUATION_RECOMMENDATION), [
    "STRONG_YES",
    "YES",
    "MIXED",
    "NO",
    "STRONG_NO",
  ]);
  assert.equal(formatRecommendationBadge("MIXED").label, "Cần cân nhắc");
  assert.equal(formatRecommendationBadge("STRONG_YES").label, "Rất khuyến nghị");
  assert.equal(
    formatInterviewSubtitle({
      applicationId: 44,
      positionTitle: "Backend Java Engineer",
      candidateName: "Nguyễn Thanh Vy",
    }),
    "Backend Java Engineer · Nguyễn Thanh Vy · Hồ sơ #44"
  );
  assert.equal(
    formatInterviewSubtitle({ applicationId: 44, positionTitle: null, candidateName: null }),
    "Buổi phỏng vấn · Hồ sơ #44"
  );
});

test("FE4.9A P0: Offer prefers official employmentStartDate & terms, falling back to compatibility fields", () => {
  const official = resolveOfferPreviewFields({
    id: 1,
    jobId: 97,
    positionTitle: "Senior Frontend Engineer",
    candidateName: "Võ Minh Anh",
    salaryAmount: 45000000,
    currency: "VND",
    employmentStartDate: "2027-02-01",
    proposedStartDate: "2027-01-15",
    terms: "Thử việc 2 tháng hưởng 100% lương.",
    offerLetter: "Legacy letter",
  });
  assert.equal(official.title, "Senior Frontend Engineer");
  assert.equal(official.candidateName, "Võ Minh Anh");
  assert.equal(official.employmentStartDate, "2027-02-01");
  assert.equal(official.offerLetter, "Thử việc 2 tháng hưởng 100% lương.");

  const compat = resolveOfferPreviewFields({
    id: 2,
    jobId: 98,
    jobTitle: "QA Engineer",
    proposedStartDate: "2027-03-01",
    letterContent: "Nội dung thư mời tương thích.",
  });
  assert.equal(compat.employmentStartDate, "2027-03-01");
  assert.equal(compat.offerLetter, "Nội dung thư mời tương thích.");
});

test("FE4.9A P1: Job search URL state round-trip and public /api/jobs query serialization", () => {
  const parsed = parseJobSearchParams(
    new URLSearchParams("q=React&loc=Hà+Nội&workType=REMOTE&level=JUNIOR&salaryMin=15000000&postedWithinDays=7&sort=salaryDesc&page=2")
  );
  assert.equal(parsed.q, "React");
  assert.equal(parsed.loc, "Hà Nội");
  assert.equal(parsed.salaryMin, 15000000);
  assert.equal(parsed.postedWithinDays, 7);
  assert.equal(parsed.page, 2);

  const urlQs = serializeJobSearchParams(parsed);
  assert.ok(urlQs.includes("q=React"));
  assert.ok(urlQs.includes("salaryMin=15000000"));
  assert.ok(urlQs.includes("postedWithinDays=7"));
  assert.ok(urlQs.includes("page=2"));

  const apiQs = buildPublicJobsApiQuery(parsed, 12);
  const sp = new URLSearchParams(apiQs);
  assert.equal(sp.get("keyword"), "React");
  assert.equal(sp.get("location"), "Hà Nội");
  assert.equal(sp.get("salaryMin"), "15000000");
  assert.equal(sp.get("postedWithinDays"), "7");
  assert.equal(sp.get("sortBy"), "salaryDesc");
  assert.equal(sp.get("page"), "2");
  assert.equal(sp.get("size"), "12");
});

test("FE4.9A P1: Job Apply CTA handles Guest, Candidate, Applied, Recruiter/Admin, Closed, and Expired states", () => {
  const activeJob = { id: 10, slug: "frontend-dev", status: "PUBLISHED", expiresAt: "2099-01-01T00:00:00Z" };
  const guest = resolveJobApplyCtaState({ job: activeJob, session: null });
  assert.equal(guest.kind, "GUEST");
  assert.equal(guest.href, "/login?next=%2Fjobs%2Ffrontend-dev");

  const cand = resolveJobApplyCtaState({ job: activeJob, session: { id: 5, role: "CANDIDATE" } });
  assert.equal(cand.kind, "CAN_APPLY");
  assert.equal(cand.href, "/jobs/frontend-dev/apply");

  const applied = resolveJobApplyCtaState({ job: activeJob, session: { id: 5, role: "CANDIDATE" }, hasApplied: true });
  assert.equal(applied.kind, "APPLIED");
  assert.equal(applied.href, "/my-jobs");

  const rec = resolveJobApplyCtaState({ job: activeJob, session: { id: 2, role: "RECRUITER" } });
  assert.equal(rec.kind, "WRONG_ROLE");
  assert.equal(rec.disabled, true);

  const closed = resolveJobApplyCtaState({ job: { ...activeJob, status: "CLOSED" }, session: { id: 5, role: "CANDIDATE" } });
  assert.equal(closed.kind, "CLOSED");
  assert.equal(closed.disabled, true);

  const expired = resolveJobApplyCtaState({ job: { ...activeJob, expiresAt: "2020-01-01T00:00:00Z" }, session: { id: 5, role: "CANDIDATE" } });
  assert.equal(expired.kind, "EXPIRED");
  assert.equal(expired.disabled, true);
});

test("FE4.9A P1: Saved job toggle & recent search history storage helpers", () => {
  assert.deepEqual(toggleSavedJobIds([1, 2], 3), [3, 1, 2]);
  assert.deepEqual(toggleSavedJobIds([3, 1, 2], 1), [3, 2]);

  const mem = new Map();
  const fakeStorage = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => mem.set(k, v),
    removeItem: (k) => mem.delete(k),
  };
  saveRecentSearch("React", fakeStorage);
  saveRecentSearch("Java Backend", fakeStorage);
  saveRecentSearch("react", fakeStorage); // deduplicates case-insensitively
  assert.deepEqual(readRecentSearches(fakeStorage), ["react", "Java Backend"]);
  removeRecentSearch("react", fakeStorage);
  assert.deepEqual(readRecentSearches(fakeStorage), ["Java Backend"]);
  clearRecentSearches(fakeStorage);
  assert.deepEqual(readRecentSearches(fakeStorage), []);
});
