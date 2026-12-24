import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  buildCandidateProfilePayload,
  buildPublicApplicationTimeline,
  canWithdrawApplication,
  computeProfileCompletion,
  getCompanyMonogram,
  getMonogramTone,
  normalizeApplicationHistoryItem,
  PROFILE_COMPLETION_FIELDS,
  resolveCandidatePublicStatus,
  validateCandidateProfile,
} from "../lib/candidate-workspace.js";

test("computeProfileCompletion returns 0% for empty account/candidate and lists all real fields", () => {
  const res = computeProfileCompletion({}, {});
  assert.equal(res.filled, 0);
  assert.equal(res.total, PROFILE_COMPLETION_FIELDS.length);
  assert.equal(res.percent, 0);
  assert.equal(res.missing.length, PROFILE_COMPLETION_FIELDS.length);
});

test("computeProfileCompletion calculates real percentage from populated persisted fields only", () => {
  const partial = computeProfileCompletion(
    { fullName: "Nguyễn Văn A", phone: "0912345678" },
    { desiredPosition: "Frontend Engineer", desiredLocation: "TP. HCM", bio: "Có kinh nghiệm React." }
  );
  assert.equal(partial.filled, 5);
  assert.equal(partial.percent, Math.round((5 / PROFILE_COMPLETION_FIELDS.length) * 100));
  assert.equal(partial.missing.some((m) => m.key === "university"), true);

  const full = computeProfileCompletion(
    { fullName: "Nguyễn Văn A", phone: "0912345678" },
    {
      desiredPosition: "Frontend Engineer",
      desiredLocation: "TP. HCM",
      desiredWorkType: "HYBRID",
      expectedSalaryMin: 15000000,
      expectedSalaryMax: 25000000,
      university: "ĐH Bách Khoa",
      major: "Khoa học máy tính",
      educationLevel: "BACHELOR",
      graduationYear: 2025,
      bio: "Giới thiệu bản thân.",
    }
  );
  assert.equal(full.filled, PROFILE_COMPLETION_FIELDS.length);
  assert.equal(full.percent, 100);
  assert.equal(full.missing.length, 0);
});

test("validateCandidateProfile enforces contract bounds and salary min <= max", () => {
  const invalid = validateCandidateProfile({
    university: "A".repeat(151),
    major: "B".repeat(121),
    desiredPosition: "C".repeat(151),
    desiredLocation: "D".repeat(101),
    bio: "E".repeat(5001),
    educationLevel: "INVALID_ENUM",
    desiredWorkType: "UNKNOWN_TYPE",
    graduationYear: 1980,
    expectedSalaryMin: 20000000,
    expectedSalaryMax: 10000000,
  });
  assert.ok(invalid.university);
  assert.ok(invalid.major);
  assert.ok(invalid.desiredPosition);
  assert.ok(invalid.desiredLocation);
  assert.ok(invalid.bio);
  assert.ok(invalid.educationLevel);
  assert.ok(invalid.desiredWorkType);
  assert.ok(invalid.graduationYear);
  assert.ok(invalid.expectedSalaryMax);

  const valid = validateCandidateProfile({
    university: "Đại học Khoa học Tự nhiên",
    major: "Công nghệ thông tin",
    educationLevel: "BACHELOR",
    graduationYear: 2026,
    desiredPosition: "Backend Developer",
    desiredLocation: "Hà Nội",
    desiredWorkType: "FULL_TIME",
    expectedSalaryMin: 12000000,
    expectedSalaryMax: 20000000,
    bio: "Sinh viên năm cuối định hướng Java & Spring Boot.",
  });
  assert.deepEqual(valid, {});
});

test("buildCandidateProfilePayload produces complete full-replacement PUT body", () => {
  const payload = buildCandidateProfilePayload({
    desiredPosition: "  Product Designer  ",
    graduationYear: "2026",
    expectedSalaryMin: "",
    expectedSalaryMax: "18000000",
  });
  assert.equal(payload.desiredPosition, "Product Designer");
  assert.equal(payload.graduationYear, 2026);
  assert.equal(payload.expectedSalaryMin, null);
  assert.equal(payload.expectedSalaryMax, 18000000);
  assert.equal(payload.university, null);
  assert.equal(payload.educationLevel, null);
  assert.equal(Object.keys(payload).length, 18);
});

test("canWithdrawApplication matches CANDIDATE_API_CONTRACT (PENDING and REVIEWED only)", () => {
  assert.equal(canWithdrawApplication("PENDING"), true);
  assert.equal(canWithdrawApplication("REVIEWED"), true);
  assert.equal(canWithdrawApplication("INTERVIEWING"), false);
  assert.equal(canWithdrawApplication("OFFERED"), false);
  assert.equal(canWithdrawApplication("REJECTED"), false);
  assert.equal(canWithdrawApplication("WITHDRAWN"), false);
});

test("normalizeApplicationHistoryItem strips recruiter-private fields", () => {
  const item = normalizeApplicationHistoryItem({
    id: 9001,
    fromStatus: "PENDING",
    toStatus: "REVIEWED",
    occurredAt: "2026-12-23T10:00:00Z",
    actor: "recruiter01@tvn.example.test",
    reason: "Private HR reason",
    internalNote: "Secret ATS note",
    recruitmentStage: "SHORTLISTED",
  });
  assert.deepEqual(item, {
    id: 9001,
    action: null,
    fromStatus: "PENDING",
    toStatus: "REVIEWED",
    publicStatus: null,
    publicStatusLabel: null,
    occurredAt: "2026-12-23T10:00:00Z",
  });
  assert.equal("actor" in item, false);
  assert.equal("reason" in item, false);
  assert.equal("internalNote" in item, false);
  assert.equal("recruitmentStage" in item, false);
});

test("resolveCandidatePublicStatus prefers publicStatus, falls back to legacy, and never infers HIRED", () => {
  const legacyOffer = resolveCandidatePublicStatus({ status: "OFFERED", appliedAt: "2026-12-23T08:00:00Z" });
  assert.equal(legacyOffer.source, "legacy");
  assert.equal(legacyOffer.code, "OFFERED");
  assert.equal(legacyOffer.code === "HIRED", false);

  const pubHired = resolveCandidatePublicStatus({
    status: "OFFERED",
    publicStatus: "HIRED",
    publicStatusLabel: "Đã xác nhận tuyển dụng",
    publicStatusUpdatedAt: "2026-12-23T11:00:00Z",
  });
  assert.equal(pubHired.source, "publicStatus");
  assert.equal(pubHired.code, "HIRED");
  assert.equal(pubHired.label, "Đã xác nhận tuyển dụng");
});

test("buildPublicApplicationTimeline relies strictly on real events (never marks unrecorded prior steps completed) and handles INTERVIEWING + WITHDRAWN offer", () => {
  const tl = buildPublicApplicationTimeline(
    {
      status: "OFFERED",
      publicStatus: "INTERVIEWING",
      publicStatusLabel: "Đang trong vòng phỏng vấn",
      publicOfferStatus: "WITHDRAWN",
      appliedAt: "2026-12-23T08:00:00Z",
    },
    [{ id: 1, action: "OFFER_WITHDRAWN", fromStatus: "OFFERED", toStatus: "INTERVIEWING", occurredAt: "2026-12-23T09:00:00Z" }]
  );
  assert.equal(tl.steps.length, 5);
  assert.equal(tl.steps[0].state, "completed"); // has appliedAt
  assert.equal(tl.steps[1].state, "skipped");   // SCREENING had NO event -> must NOT be marked completed!
  assert.equal(tl.steps[2].state, "current");   // INTERVIEWING is current
  assert.equal(tl.steps[3].state, "upcoming");  // Withdrawn offer is NOT active/completed
  assert.equal(tl.steps[4].state, "upcoming");
  assert.ok(tl.notice);
  assert.equal(tl.notice.tone, "warning");
  assert.doesNotMatch(tl.notice.detail, /recruiter|actor|nội bộ/i);
});

test("getCompanyMonogram and getMonogramTone are deterministic and safe for empty/Vietnamese names", () => {
  assert.equal(getCompanyMonogram("Công ty Công nghệ Sao Việt"), "CV");
  assert.equal(getCompanyMonogram("FPT"), "FP");
  assert.equal(getCompanyMonogram(""), "DN");
  assert.equal(getMonogramTone("Sao Việt"), getMonogramTone("Sao Việt"));
});

test("FE4.3 workspace components enforce overflow-wrap, PDF blob cleanup, and zero forged auth headers", () => {
  const files = [
    "components/Profile.jsx",
    "components/CandidateWorkspace.jsx",
    "components/SavedJobs.jsx",
    "components/JobApplication.jsx",
  ];
  for (const rel of files) {
    const src = fs.readFileSync(path.join(process.cwd(), rel), "utf8");
    assert.match(src, /\[overflow-wrap:anywhere\]/, `${rel} should protect long text with overflow-wrap:anywhere`);
    assert.doesNotMatch(src, /X-User-Id|X-User-Role/, `${rel} must never send forged identity headers`);
  }
  const workspaceSrc = fs.readFileSync(path.join(process.cwd(), "components/CandidateWorkspace.jsx"), "utf8");
  assert.match(workspaceSrc, /URL\.revokeObjectURL/, "CandidateWorkspace must clean up PDF blob URLs");
  assert.doesNotMatch(workspaceSrc, /window\.confirm/, "CandidateWorkspace should use custom modal instead of window.confirm");
});
