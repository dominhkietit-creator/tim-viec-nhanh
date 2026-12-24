import test from "node:test";
import assert from "node:assert/strict";
import nextConfig from "../next.config.mjs";
import {
  acceptCandidateOffer,
  buildInterviewIcs,
  canRespondToInterview,
  canRespondToOffer,
  classifyRecruitmentError,
  confirmCandidateInterview,
  declineCandidateInterview,
  declineCandidateOffer,
  fetchCandidateInterviews,
  fetchCandidateOffers,
  formatInterviewSchedule,
  formatOfferSalary,
  INVITATION_STATUS_META,
  isCandidateOfferVisible,
} from "../lib/candidate-recruitment.js";

function makeJwt(payload) {
  const encode = (obj) => Buffer.from(JSON.stringify(obj)).toString("base64url");
  return `${encode({ alg: "HS256", typ: "JWT" })}.${encode(payload)}.sig`;
}

test("FE4.9B P0: Next.js rewrites route all 8 Candidate Interview/Offer + summary APIs to Job Service while preserving Auth Profile V2", async () => {
  const rules = await nextConfig.rewrites();
  const findRule = (source) => rules.find((r) => r.source === source);

  const jobRoutes = [
    "/api/candidates/me/interviews",
    "/api/candidates/me/interviews/:path*",
    "/api/candidates/me/offers",
    "/api/candidates/me/offers/:path*",
    "/api/candidates/me/recruitment-summary",
    "/api/candidates/me/applications",
    "/api/candidates/me/applications/:path*",
    "/api/candidates/me/invitations",
    "/api/notifications/:path*",
  ];
  for (const src of jobRoutes) {
    const rule = findRule(src);
    assert.ok(rule, `Missing rewrite rule for ${src}`);
    assert.match(rule.destination, /:8083\//, `${src} must route to job-recruitment-service`);
  }

  const authRoutes = [
    "/api/candidates/me",
    "/api/candidates/me/consents",
    "/api/candidates/me/profile-v2",
    "/api/candidates/me/profile-v2/:path*",
  ];
  for (const src of authRoutes) {
    const rule = findRule(src);
    assert.ok(rule, `Missing auth rewrite rule for ${src}`);
    assert.match(rule.destination, /:8081\//, `${src} must remain routed to auth-user-service`);
  }

  assert.equal(
    rules.some((r) => r.source.includes("/internal")),
    false,
    "/api/internal must never be proxied"
  );
});

test("FE4.9B P0: Interview status vs candidateResponse rules, timezone formatting, and .ics export", () => {
  const futureStart = "2030-06-15T02:00:00Z"; // 09:00 UTC+7
  const futureEnd = "2030-06-15T03:00:00Z"; // 10:00 UTC+7
  const fixedNow = Date.parse("2030-06-01T00:00:00Z");

  const schedule = formatInterviewSchedule(futureStart, futureEnd, "Asia/Ho_Chi_Minh");
  assert.match(schedule.timeRange, /09:00.*10:00/, "Must convert UTC to VN time exactly once (no double +7h)");
  assert.match(schedule.dateText, /15\/06\/2030/);

  assert.equal(
    canRespondToInterview(
      { interviewStatus: "SCHEDULED", candidateResponse: "PENDING", scheduledStart: futureStart, scheduledEnd: futureEnd },
      fixedNow
    ).allowed,
    true
  );
  assert.equal(
    canRespondToInterview(
      { interviewStatus: "CANCELLED", candidateResponse: "PENDING", scheduledStart: futureStart, scheduledEnd: futureEnd },
      fixedNow
    ).allowed,
    false
  );
  assert.equal(
    canRespondToInterview(
      { interviewStatus: "COMPLETED", candidateResponse: "CONFIRMED", scheduledStart: futureStart, scheduledEnd: futureEnd },
      fixedNow
    ).allowed,
    false
  );
  assert.equal(
    canRespondToInterview(
      {
        interviewStatus: "SCHEDULED",
        candidateResponse: "PENDING",
        applicationStatus: "WITHDRAWN",
        scheduledStart: futureStart,
        scheduledEnd: futureEnd,
      },
      fixedNow
    ).allowed,
    false
  );
  assert.equal(
    canRespondToInterview(
      { interviewStatus: "SCHEDULED", candidateResponse: "PENDING", scheduledStart: "2020-01-01T02:00:00Z", scheduledEnd: "2020-01-01T03:00:00Z" },
      fixedNow
    ).allowed,
    false
  );

  const ics = buildInterviewIcs({
    interviewId: 88,
    jobTitle: "Backend Engineer",
    companyName: "VietCloud",
    roundName: "Vòng kỹ thuật",
    scheduledStart: futureStart,
    scheduledEnd: futureEnd,
    meetingUrl: "https://meet.example.test/room/88",
  });
  assert.match(ics, /BEGIN:VCALENDAR/);
  assert.match(ics, /DTSTART:20300615T020000Z/);
  assert.match(ics, /DTEND:20300615T030000Z/);
  assert.match(ics, /SUMMARY:Phỏng vấn: Backend Engineer - VietCloud/);
});

test("FE4.9B P0: Offer visibility excludes DRAFT/SENDING and enforces deadline & terminal states", () => {
  const fixedNow = Date.parse("2030-06-10T00:00:00Z");
  assert.equal(isCandidateOfferVisible({ publicOfferStatus: "DRAFT" }), false);
  assert.equal(isCandidateOfferVisible({ publicOfferStatus: "SENDING" }), false);
  assert.equal(isCandidateOfferVisible({ publicOfferStatus: "SENT" }), true);

  assert.equal(
    canRespondToOffer({ publicOfferStatus: "SENT", responseDeadline: "2030-06-20T16:59:59Z" }, fixedNow).allowed,
    true
  );
  assert.equal(
    canRespondToOffer({ publicOfferStatus: "SENT", responseDeadline: "2030-06-01T16:59:59Z" }, fixedNow).allowed,
    false
  );
  assert.equal(canRespondToOffer({ publicOfferStatus: "EXPIRED" }, fixedNow).allowed, false);
  assert.equal(canRespondToOffer({ publicOfferStatus: "WITHDRAWN" }, fixedNow).allowed, false);
  assert.equal(canRespondToOffer({ publicOfferStatus: "ACCEPTED" }, fixedNow).allowed, false);
  assert.equal(canRespondToOffer({ publicOfferStatus: "DECLINED" }, fixedNow).allowed, false);

  assert.equal(formatOfferSalary(35000000, "VND"), "35.000.000 ₫");
  assert.equal(formatOfferSalary(null, "VND"), "Theo thỏa thuận");
  assert.equal(INVITATION_STATUS_META.CANCELLED.label, "Nhà tuyển dụng đã thu hồi");
});

test("FE4.9B P0: Interview & Offer API calls send canonical Bearer JWT, PATCH body, and never auto-retry 409 conflicts", async () => {
  const originalFetch = global.fetch;
  const calls = [];
  const token = makeJwt({ sub: "54", role: "CANDIDATE", type: "access", exp: Math.floor(Date.now() / 1000) + 3600 });
  const session = { id: 54, role: "CANDIDATE", accessToken: token };

  global.fetch = async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method || "GET", headers: init.headers || {}, body: init.body });
    const u = String(url);
    if (u.endsWith("/interviews/10/confirm")) {
      return new Response(
        JSON.stringify({ success: true, data: { interviewId: 10, interviewStatus: "SCHEDULED", candidateResponse: "CONFIRMED" } }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    if (u.endsWith("/interviews/10/decline")) {
      return new Response(
        JSON.stringify({ success: true, data: { interviewId: 10, interviewStatus: "SCHEDULED", candidateResponse: "DECLINED" } }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    if (u.endsWith("/offers/20/accept")) {
      return new Response(
        JSON.stringify({ success: true, data: { offerId: 20, publicOfferStatus: "ACCEPTED" } }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    if (u.endsWith("/offers/21/decline")) {
      return new Response(
        JSON.stringify({ success: false, code: "JOB_409_STATE", message: "Offer was withdrawn by recruiter" }),
        { status: 409, headers: { "content-type": "application/json" } }
      );
    }
    return new Response(JSON.stringify({ success: true, data: { content: [], totalElements: 0, totalPages: 1 } }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };

  try {
    await fetchCandidateInterviews({ page: 0, size: 20, applicationId: 41 }, session);
    assert.match(calls[0].url, /\/api\/candidates\/me\/interviews\?page=0&size=20&applicationId=41$/);
    assert.equal(calls[0].headers.Authorization, `Bearer ${token}`);
    assert.equal(calls[0].headers["X-User-Id"], undefined);
    assert.equal(calls[0].headers["X-User-Role"], undefined);

    const confirmed = await confirmCandidateInterview(10, "Tôi sẽ tham gia đúng giờ", session);
    assert.equal(confirmed.candidateResponse, "CONFIRMED");
    assert.equal(calls[1].method, "PATCH");
    assert.deepEqual(JSON.parse(calls[1].body), { reason: "Tôi sẽ tham gia đúng giờ" });

    const declined = await declineCandidateInterview(10, "Trùng lịch thi", session);
    assert.equal(declined.candidateResponse, "DECLINED");

    const accepted = await acceptCandidateOffer(20, "Đồng ý đề nghị", session);
    assert.equal(accepted.publicOfferStatus, "ACCEPTED");

    const beforeConflictCalls = calls.length;
    await assert.rejects(
      () => declineCandidateOffer(21, "Từ chối", session),
      (err) => {
        const c = classifyRecruitmentError(err, "offer");
        assert.equal(c.kind, "WITHDRAWN");
        assert.equal(c.shouldRefetch, true);
        return true;
      }
    );
    assert.equal(calls.length, beforeConflictCalls + 1, "Must NEVER auto-retry PATCH on 409 conflict");

    await fetchCandidateOffers({ page: 0, size: 10 }, session);
    assert.match(calls[calls.length - 1].url, /\/api\/candidates\/me\/offers\?page=0&size=10$/);
  } finally {
    global.fetch = originalFetch;
  }
});
