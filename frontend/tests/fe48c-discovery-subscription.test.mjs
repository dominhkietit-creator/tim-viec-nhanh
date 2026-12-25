import test from "node:test";
import assert from "node:assert/strict";
import {
  resolveRecruiterQuotaSummary,
  INVITATION_MAX_LENGTH,
  INVITATION_TEMPLATES,
  validateInvitationDraft,
} from "../lib/recruiter-quota.js";

test("FE4.8C quota summary: FREE plan with maxDiscoveryViews=0 returns NOT_INCLUDED and clear label (no 0/0)", () => {
  const summary = resolveRecruiterQuotaSummary({
    sub: {
      planName: "Gói Miễn Phí",
      status: "ACTIVE",
      maxActiveJobs: 3,
      maxCandidateDiscoveryViews: 0,
    },
    activeJobsUsed: 2,
    discoveryViewsUsed: 0,
  });

  assert.equal(summary.planName, "Gói Miễn Phí");
  assert.equal(summary.isActive, true);
  assert.equal(summary.discoveryState, "NOT_INCLUDED");
  assert.equal(summary.discoveryLabel, "Không gồm trong gói");
  assert.equal(summary.jobsLabel, "2 / 3");
  assert.equal(summary.activeJobsRemaining, 1);
  assert.equal(summary.discoveryViewsRemaining, 0);
});

test("FE4.8C quota summary: missing backend limits (null) returns UNKNOWN instead of misleading 0", () => {
  const summary = resolveRecruiterQuotaSummary({
    sub: { planName: "Gói Doanh Nghiệp", status: "ACTIVE" },
    activeJobsUsed: 1,
    discoveryViewsUsed: 0,
  });

  assert.equal(summary.discoveryState, "UNKNOWN");
  assert.equal(summary.discoveryLabel, "Chưa xác định");
  assert.equal(summary.jobsLabel, "Chưa xác định");
  assert.equal(summary.maxDiscoveryViews, null);
  assert.equal(summary.discoveryViewsRemaining, null);
});

test("FE4.8C quota summary: distinguishes AVAILABLE, LOW (<=3), EXHAUSTED, and NO_SUBSCRIPTION", () => {
  const available = resolveRecruiterQuotaSummary({
    sub: { status: "ACTIVE", maxActiveJobs: 20, maxCandidateDiscoveryViews: 50 },
    activeJobsUsed: 4,
    discoveryViewsUsed: 12,
  });
  assert.equal(available.discoveryState, "AVAILABLE");
  assert.equal(available.discoveryViewsRemaining, 38);
  assert.equal(available.discoveryLabel, "12 / 50");

  const low = resolveRecruiterQuotaSummary({
    sub: { status: "ACTIVE", maxActiveJobs: 10, maxCandidateDiscoveryViews: 10 },
    activeJobsUsed: 3,
    discoveryViewsUsed: 8,
  });
  assert.equal(low.discoveryState, "LOW");
  assert.equal(low.discoveryViewsRemaining, 2);

  const exhausted = resolveRecruiterQuotaSummary({
    sub: { status: "ACTIVE", maxActiveJobs: 10, maxCandidateDiscoveryViews: 10 },
    activeJobsUsed: 10,
    discoveryViewsUsed: 10,
  });
  assert.equal(exhausted.discoveryState, "EXHAUSTED");
  assert.equal(exhausted.discoveryViewsRemaining, 0);
  assert.equal(exhausted.activeJobsRemaining, 0);

  const inactive = resolveRecruiterQuotaSummary({
    sub: { status: "EXPIRED", maxActiveJobs: 10, maxCandidateDiscoveryViews: 10 },
    activeJobsUsed: 0,
    discoveryViewsUsed: 0,
  });
  assert.equal(inactive.isActive, false);
  assert.equal(inactive.discoveryState, "NO_SUBSCRIPTION");
});

test("FE4.8C invitation templates generate non-empty Vietnamese copy with jobTitle & companyName", () => {
  assert.equal(INVITATION_TEMPLATES.length, 3);
  for (const tpl of INVITATION_TEMPLATES) {
    const text = tpl.build({ jobTitle: "Senior Backend Engineer", companyName: "Công ty ABC" });
    assert.ok(text.includes("Senior Backend Engineer"), `template ${tpl.key} missing jobTitle`);
    assert.ok(text.length <= INVITATION_MAX_LENGTH);
  }
});

test("FE4.8C validateInvitationDraft blocks unverified company, closed job, duplicate invite, and oversize message", () => {
  const blocked = validateInvitationDraft({
    jobId: 12,
    message: "x".repeat(INVITATION_MAX_LENGTH + 5),
    alreadyInvited: true,
    companyVerified: false,
    jobPublished: false,
  });
  assert.equal(blocked.valid, false);
  assert.ok(blocked.errors.company);
  assert.ok(blocked.errors.jobId);
  assert.ok(blocked.errors.duplicate);
  assert.ok(blocked.errors.message);

  const missingJob = validateInvitationDraft({
    jobId: "",
    message: "Xin chào bạn",
    alreadyInvited: false,
    companyVerified: true,
    jobPublished: true,
  });
  assert.equal(missingJob.valid, false);
  assert.ok(missingJob.errors.jobId);

  const valid = validateInvitationDraft({
    jobId: 42,
    message: "Mời bạn ứng tuyển vị trí Frontend Engineer.",
    alreadyInvited: false,
    companyVerified: true,
    jobPublished: true,
  });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, {});
});
