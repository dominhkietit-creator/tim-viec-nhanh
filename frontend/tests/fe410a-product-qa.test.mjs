import test from "node:test";
import assert from "node:assert/strict";
import { createRelationalFixtures } from "./fixtures/relational-scenarios.mjs";
import { canRespondToInterview, canRespondToOffer, formatTimeRemainingVi } from "../lib/candidate-recruitment.js";
import { resolveNotificationRoute } from "../lib/notification-helpers.js";

test("FE4.10A P0: Unified relational fixture suite covers all 13 scenarios A-M with consistent IDs and relative clock", () => {
  const fixedClock = Date.parse("2026-12-24T04:00:00Z");
  const fx = createRelationalFixtures(fixedClock);

  const keys = Object.keys(fx.scenarios);
  assert.equal(keys.length, 13, "Must define all 13 scenarios A-M");

  // Cross-entity relational integrity in Scenario D (Interview pending)
  const d = fx.scenarios.D_INTERVIEW_PENDING;
  assert.equal(d.summary.interviewsAwaitingResponse, d.interviews.filter((i) => i.candidateResponse === "PENDING").length);
  assert.equal(d.summary.unreadNotifications, d.notifications.filter((n) => !n.readAt).length);
  assert.equal(d.interviews[0].applicationId, d.applications[0].id);
  assert.equal(d.notifications[0].resourceId, d.interviews[0].interviewId);
  assert.equal(
    resolveNotificationRoute(d.notifications[0], "CANDIDATE"),
    `/my-jobs/interviews?id=${fx.ids.interviewId}`
  );
  assert.equal(canRespondToInterview(d.interviews[0], fixedClock).allowed, true);

  // Relative clock check: dates are in 2026/2027, never arbitrary 2030
  assert.ok(!d.interviews[0].scheduledStart.startsWith("2030"), "Fixture dates must be relative to test clock");

  // Scenario F & G: Offer received -> Offer accepted (never auto-HIRED)
  const f = fx.scenarios.F_OFFER_RECEIVED;
  const g = fx.scenarios.G_OFFER_ACCEPTED;
  assert.equal(canRespondToOffer(f.offers[0], fixedClock).allowed, true);
  assert.equal(canRespondToOffer(g.offers[0], fixedClock).allowed, false);
  assert.equal(g.applications[0].publicStatus, "OFFER_ACCEPTED");
  assert.notEqual(g.applications[0].publicStatus, "HIRED");
});

test("FE4.10A P1: formatTimeRemainingVi returns accurate Vietnamese countdown for future targets and hides past targets", () => {
  const now = Date.parse("2026-12-24T04:00:00Z");
  assert.equal(formatTimeRemainingVi("2026-12-24T04:45:00Z", now), "Còn khoảng 45 phút");
  assert.equal(formatTimeRemainingVi("2026-12-24T07:30:00Z", now), "Còn 3 giờ 30 phút");
  assert.equal(formatTimeRemainingVi("2026-12-26T08:00:00Z", now), "Còn 2 ngày 4 giờ");
  assert.equal(formatTimeRemainingVi("2026-12-24T03:59:00Z", now), "");
  assert.equal(formatTimeRemainingVi(null, now), "");
});
