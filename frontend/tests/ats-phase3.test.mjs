import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import {
  PHASE3_KANBAN_LANES,
  addApplicationNote,
  canDropIntoLane,
  confirmApplicationHire,
  createApplicationEvaluation,
  loadAdminDashboardSummary,
  loadAdminJobSummary,
  loadRecruiterInterviews,
  loadRecruiterOffers,
  loadRecruiterOffersSummary,
  rescheduleInterview,
  resolveRecruitmentStage,
  scheduleApplicationInterview,
  updateApplicationStage,
  validateInterviewInput,
  validateOfferInput,
  withdrawApplicationOffer,
} from "../lib/ats-workflow.js";
import { OFFER_STATUS } from "../lib/format.js";

const originalFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = originalFetch; });

test("resolveRecruitmentStage uses backend recruitmentStage and never guesses HIRED from legacy OFFERED", () => {
  assert.equal(resolveRecruitmentStage({ status: "OFFERED", recruitmentStage: "OFFER_ACCEPTED" }), "OFFER_ACCEPTED");
  assert.equal(resolveRecruitmentStage({ status: "OFFERED", recruitmentStage: "HIRED" }), "HIRED");
  assert.equal(resolveRecruitmentStage({ status: "OFFERED", recruitmentStage: null }), "OFFERED");
  assert.equal(resolveRecruitmentStage({ status: "REVIEWED", shortlisted: true }), "SHORTLISTED");
  assert.equal(resolveRecruitmentStage({ status: "REVIEWED", shortlisted: false }), "SCREENING");
});

test("canDropIntoLane enforces Offer/Hire workflow rules and blocks withdrawn/hired applications", () => {
  const offerLane = PHASE3_KANBAN_LANES.find((l) => l.key === "OFFER");
  const hiredLane = PHASE3_KANBAN_LANES.find((l) => l.key === "HIRED");
  const interviewLane = PHASE3_KANBAN_LANES.find((l) => l.key === "INTERVIEWING");

  assert.equal(canDropIntoLane("INTERVIEWING", offerLane), false);
  assert.equal(canDropIntoLane("OFFER_ACCEPTED", hiredLane), false);
  assert.equal(canDropIntoLane("WITHDRAWN", interviewLane), false);
  assert.equal(canDropIntoLane("HIRED", interviewLane), false);
  assert.equal(canDropIntoLane("SCREENING", interviewLane), true);
});

test("validateInterviewInput validates future datetime, 15-480 duration, and HTTPS url or location", () => {
  const future = new Date(Date.now() + 86400000).toISOString();
  const past = new Date(Date.now() - 86400000).toISOString();

  assert.equal(validateInterviewInput({
    roundName: "Vòng 1",
    scheduledAt: future,
    durationMinutes: 60,
    meetingUrl: "https://meet.example.test/room",
    location: "",
  }).valid, true);

  const bad = validateInterviewInput({
    roundName: "",
    scheduledAt: past,
    durationMinutes: 5,
    meetingUrl: "http://insecure.example.test",
    location: "",
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.roundName);
  assert.ok(bad.errors.scheduledAt);
  assert.ok(bad.errors.durationMinutes);
  assert.ok(bad.errors.meetingUrl);
});

test("validateOfferInput enforces positive salary, start date, and future expiration", () => {
  const future = new Date(Date.now() + 7 * 86400000).toISOString();
  assert.equal(validateOfferInput({
    salaryAmount: 25000000,
    employmentStartDate: "2030-05-01",
    expiresAt: future,
  }).valid, true);

  const bad = validateOfferInput({
    salaryAmount: 0,
    employmentStartDate: "",
    expiresAt: "2020-01-01T00:00:00Z",
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.salaryAmount);
  assert.ok(bad.errors.employmentStartDate);
  assert.ok(bad.errors.expiresAt);
});

test("Phase 3 ATS workflow API client hits exact V11 endpoints with Bearer JWT", async () => {
  const calls = [];
  globalThis.fetch = async (path, options) => {
    calls.push({ path, method: options.method, auth: options.headers.Authorization, body: options.body ? JSON.parse(options.body) : null });
    return Response.json({ success: true, data: { id: 1, totalJobs: 96, activePublishedJobs: 36 } });
  };
  const session = { accessToken: "phase3-jwt" };

  await updateApplicationStage(session, 28, "SCREENING", "Đạt tiêu chí");
  await addApplicationNote(session, 28, "Ghi chú nội bộ");
  await createApplicationEvaluation(session, 28, { rating: 5, recommendation: "STRONG_YES" });
  await scheduleApplicationInterview(session, 28, { roundName: "Tech", scheduledAt: "2030-04-15T02:00:00Z", durationMinutes: 60, meetingUrl: "https://meet.example.test/1" });
  await confirmApplicationHire(session, 28, 9, { employmentStartDate: "2030-05-01", confirmationSource: "EMAIL", confirmationNote: "Confirmed" });
  await loadAdminJobSummary(session);

  assert.equal(calls.length, 6);
  assert.equal(calls[0].path, "/api/recruiter/applications/28/stage");
  assert.equal(calls[0].method, "PATCH");
  assert.equal(calls[1].path, "/api/recruiter/applications/28/notes");
  assert.equal(calls[2].path, "/api/recruiter/applications/28/evaluations");
  assert.equal(calls[3].path, "/api/recruiter/applications/28/interviews");
  assert.equal(calls[4].path, "/api/recruiter/applications/28/offers/9/confirm-hire");
  assert.equal(calls[5].path, "/api/admin/jobs/summary");
  assert.ok(calls.every((c) => c.auth === "Bearer phase3-jwt"));
});

test("Phase 3.5 interview calendar, reschedule, offers list/summary/withdraw, and admin dashboard summary hit exact V12 contracts", async () => {
  const calls = [];
  globalThis.fetch = async (path, options) => {
    calls.push({ path, method: options.method, auth: options.headers.Authorization, body: options.body ? JSON.parse(options.body) : null });
    return Response.json({ success: true, data: { content: [], total: 0, countsByStatus: { WITHDRAWN: 0 }, status: "PARTIAL" } });
  };
  const session = { accessToken: "phase35-jwt" };

  await loadRecruiterInterviews(session, { status: "SCHEDULED", jobId: 12, page: 0, size: 20 });
  await rescheduleInterview(session, 55, {
    scheduledAt: "2030-05-01T03:00:00Z",
    timeZone: "Asia/Ho_Chi_Minh",
    durationMinutes: 45,
    meetingUrl: "https://meet.example.test/55",
    expectedUpdatedAt: "2026-12-23T09:00:00Z",
    reason: "Đổi lịch hội đồng",
  });
  await loadRecruiterOffers(session, { status: "SENT", keyword: "Java", sortBy: "expiresAt", direction: "DESC" });
  await loadRecruiterOffersSummary(session, { jobId: 12 });
  await withdrawApplicationOffer(session, 28, 9, "Điều chỉnh kế hoạch tuyển dụng");
  await loadAdminDashboardSummary(session);

  assert.equal(calls.length, 6);
  assert.equal(calls[0].path, "/api/recruiter/interviews?status=SCHEDULED&jobId=12&page=0&size=20");
  assert.equal(calls[1].path, "/api/recruiter/interviews/55/reschedule");
  assert.equal(calls[1].method, "PATCH");
  assert.equal(calls[1].body.reason, "Đổi lịch hội đồng");
  assert.equal(calls[2].path, "/api/recruiter/offers?status=SENT&keyword=Java&sortBy=expiresAt&direction=DESC");
  assert.equal(calls[3].path, "/api/recruiter/offers/summary?jobId=12");
  assert.equal(calls[4].path, "/api/recruiter/applications/28/offers/9/withdraw");
  assert.equal(calls[4].method, "PATCH");
  assert.equal(calls[4].body.reason, "Điều chỉnh kế hoạch tuyển dụng");
  assert.equal(calls[5].path, "/api/admin/dashboard/summary");
  assert.ok(calls.every((c) => c.auth === "Bearer phase35-jwt"));
  assert.ok(OFFER_STATUS.WITHDRAWN);
  assert.ok(OFFER_STATUS.FAILED);
});
