import test from "node:test";
import assert from "node:assert/strict";
import { buildAdminQueryString } from "../lib/portal-helpers.js";
import {
  canDragAtsCard,
  resolveKanbanColumnKey,
  resolveRecruitmentStage,
  validateInterviewInput,
  validateOfferInput,
} from "../lib/ats-workflow.js";

test("FE4.8B behavioral: buildAdminQueryString strictly preserves page=0 and boolean false while omitting empty/ALL", () => {
  const qs = buildAdminQueryString({
    page: 0,
    size: 15,
    status: "ALL",
    keyword: "",
    expired: false,
    role: undefined,
    extra: null,
  });
  assert.equal(qs, "page=0&size=15&expired=false");
  assert.doesNotMatch(qs, /page=&/);

  const qsFiltered = buildAdminQueryString({ page: 3, size: 20, status: "ACTIVE", keyword: "nguyen" });
  assert.equal(qsFiltered, "page=3&size=20&status=ACTIVE&keyword=nguyen");
});

test("FE4.8B behavioral: interview date/time & meeting URL validation enforces future schedule, 15-480 min, and HTTPS", () => {
  const pastIso = new Date(Date.now() - 3600_000).toISOString();
  const futureIso = new Date(Date.now() + 86400_000).toISOString();

  const badPast = validateInterviewInput({
    roundName: "Vòng 1",
    scheduledAt: pastIso,
    durationMinutes: 10,
    meetingUrl: "http://insecure.example.test/meet",
    location: "",
  });
  assert.equal(badPast.valid, false);
  assert.ok(badPast.errors.scheduledAt);
  assert.ok(badPast.errors.durationMinutes);
  assert.ok(badPast.errors.meetingUrl);

  const ok = validateInterviewInput({
    roundName: "Phỏng vấn kỹ thuật",
    scheduledAt: futureIso,
    durationMinutes: 60,
    meetingUrl: "https://meet.google.com/abc-defg-hij",
    location: "",
  });
  assert.equal(ok.valid, true);
  assert.deepEqual(ok.errors, {});
});

test("FE4.8B behavioral: offer validation enforces positive salary, start date, and future expiration without auto-HIRED", () => {
  const pastIso = new Date(Date.now() - 3600_000).toISOString();
  const futureIso = new Date(Date.now() + 7 * 86400_000).toISOString();

  const invalid = validateOfferInput({ salaryAmount: 0, employmentStartDate: "", expiresAt: pastIso });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.salaryAmount);
  assert.ok(invalid.errors.employmentStartDate);
  assert.ok(invalid.errors.expiresAt);

  const valid = validateOfferInput({
    salaryAmount: 25000000,
    employmentStartDate: "2027-01-15",
    expiresAt: futureIso,
  });
  assert.equal(valid.valid, true);

  // OFFER_ACCEPTED is distinct from HIRED (never auto-HIRED)
  const acceptedApp = { id: 10, status: "OFFERED", recruitmentStage: "OFFER_ACCEPTED" };
  assert.equal(resolveRecruitmentStage(acceptedApp), "OFFER_ACCEPTED");
  assert.equal(resolveKanbanColumnKey(acceptedApp), "OFFERED");
  assert.equal(canDragAtsCard(acceptedApp), false);
});
