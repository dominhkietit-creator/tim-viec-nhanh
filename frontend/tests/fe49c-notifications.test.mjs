import test from "node:test";
import assert from "node:assert/strict";
import {
  applyMarkReadLocally,
  buildNotificationQuery,
  computeUnreadAfterMarkRead,
  fetchNotifications,
  fetchUnreadCount,
  formatRelativeTimeVi,
  formatUnreadBadge,
  getNotificationTypeMeta,
  groupNotificationsByTime,
  isNotificationRoleSupported,
  markAllNotificationsRead,
  markNotificationRead,
  resolveNotificationRoute,
} from "../lib/notification-helpers.js";

function makeJwt(payload) {
  const enc = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  return `${enc({ alg: "HS256", typ: "JWT" })}.${enc(payload)}.sig`;
}

test("FE4.9C P0: Notification type mapping, unknown type fallback, role guard, and unread badge 0 / 99+", () => {
  assert.equal(getNotificationTypeMeta("INTERVIEW_SCHEDULED").group, "interview");
  assert.equal(getNotificationTypeMeta("OFFER_SENT").group, "offer");
  assert.equal(getNotificationTypeMeta("APPLICATION_NEW").group, "application");
  assert.equal(getNotificationTypeMeta("UNKNOWN_FUTURE_EVENT").label, "Thông báo hệ thống");

  assert.equal(isNotificationRoleSupported("CANDIDATE"), true);
  assert.equal(isNotificationRoleSupported("RECRUITER"), true);
  assert.equal(isNotificationRoleSupported("ADMIN"), false);
  assert.equal(isNotificationRoleSupported(null), false);

  assert.equal(formatUnreadBadge(0), "");
  assert.equal(formatUnreadBadge(-5), "");
  assert.equal(formatUnreadBadge(1), "1");
  assert.equal(formatUnreadBadge(99), "99");
  assert.equal(formatUnreadBadge(100), "99+");
  assert.equal(formatUnreadBadge(250), "99+");
});

test("FE4.9C P0: Deep-link resolver maps exact resourceType/resourceId per role and rejects unsafe/external inputs", () => {
  // Candidate routes
  assert.equal(
    resolveNotificationRoute({ resourceType: "INTERVIEW", resourceId: 501 }, "CANDIDATE"),
    "/my-jobs/interviews?id=501"
  );
  assert.equal(
    resolveNotificationRoute({ resourceType: "OFFER", resourceId: 701 }, "CANDIDATE"),
    "/my-jobs/offers?id=701"
  );
  assert.equal(
    resolveNotificationRoute({ resourceType: "INVITATION", resourceId: 12 }, "CANDIDATE"),
    "/notifications?tab=invitations&invitationId=12"
  );
  assert.equal(
    resolveNotificationRoute({ resourceType: "APPLICATION", resourceId: 41 }, "CANDIDATE"),
    "/my-jobs?app=41"
  );

  // Recruiter routes
  assert.equal(
    resolveNotificationRoute({ resourceType: "APPLICATION", resourceId: 41 }, "RECRUITER"),
    "/recruiter/applications?app=41"
  );
  assert.equal(
    resolveNotificationRoute({ resourceType: "INTERVIEW", resourceId: 501 }, "RECRUITER"),
    "/recruiter/interviews?id=501"
  );
  assert.equal(
    resolveNotificationRoute({ resourceType: "OFFER", resourceId: 701 }, "RECRUITER"),
    "/recruiter/offers?id=701"
  );
  assert.equal(
    resolveNotificationRoute({ resourceType: "INVITATION", resourceId: 12 }, "RECRUITER"),
    "/recruiter/invitations?id=12"
  );

  // Security: never trust external URLs in message or injected resourceId
  assert.equal(
    resolveNotificationRoute(
      { resourceType: "OFFER", resourceId: "../admin", message: "https://evil.example.com/phish" },
      "CANDIDATE"
    ),
    "/my-jobs/offers"
  );
  assert.equal(
    resolveNotificationRoute({ resourceType: "UNKNOWN_TYPE", resourceId: 99 }, "RECRUITER"),
    "/recruiter/notifications"
  );
});

test("FE4.9C P0: Mark-read idempotency, non-negative unread count, pagination query, and time grouping", () => {
  assert.equal(computeUnreadAfterMarkRead(3, true), 2);
  assert.equal(computeUnreadAfterMarkRead(3, false), 3);
  assert.equal(computeUnreadAfterMarkRead(0, true), 0);

  const existingReadAt = "2030-05-01T10:00:00Z";
  const items = [
    { id: 1, readAt: null },
    { id: 2, readAt: existingReadAt },
  ];
  const next = applyMarkReadLocally(items, 1, "2030-05-02T10:00:00Z");
  assert.equal(next[0].readAt, "2030-05-02T10:00:00Z");
  const idempotent = applyMarkReadLocally(next, 2, "2030-05-03T10:00:00Z");
  assert.equal(idempotent[1].readAt, existingReadAt);

  assert.equal(buildNotificationQuery({ read: false, type: "OFFER_SENT", page: 0, size: 20 }), "?read=false&type=OFFER_SENT&page=0&size=20");
  assert.equal(buildNotificationQuery({ read: undefined, type: "ALL", page: 2, size: 20 }), "?page=2&size=20");

  const nowMs = Date.parse("2030-05-15T05:00:00Z"); // 12:00 UTC+7
  const grouped = groupNotificationsByTime(
    [
      { id: 10, createdAt: "2030-05-15T04:30:00Z" }, // today
      { id: 9, createdAt: "2030-05-14T04:30:00Z" }, // yesterday
      { id: 8, createdAt: "2030-05-11T04:30:00Z" }, // this week
      { id: 7, createdAt: "2030-04-20T04:30:00Z" }, // earlier
    ],
    nowMs
  );
  assert.deepEqual(
    grouped.map((g) => g.id),
    ["today", "yesterday", "week", "earlier"]
  );
  assert.equal(formatRelativeTimeVi("2030-05-15T04:59:30Z", nowMs), "Vừa xong");
  assert.equal(formatRelativeTimeVi("2030-05-15T04:40:00Z", nowMs), "20 phút trước");
});

test("FE4.9C P0: Notification API client sends Bearer JWT, supports abort, and hits exact Backend 4.8A endpoints", async () => {
  const originalFetch = global.fetch;
  const calls = [];
  const token = makeJwt({ sub: "54", role: "CANDIDATE", type: "access", exp: Math.floor(Date.now() / 1000) + 3600 });
  const session = { id: 54, role: "CANDIDATE", accessToken: token };

  global.fetch = async (url, init = {}) => {
    if (init.signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }
    calls.push({ url: String(url), method: init.method || "GET", headers: init.headers || {} });
    const u = String(url);
    if (u.endsWith("/unread-count")) {
      return new Response(JSON.stringify({ success: true, data: 4 }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    if (u.endsWith("/101/read")) {
      return new Response(JSON.stringify({ success: true, data: { id: 101, readAt: "2030-05-15T05:00:00Z" } }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    if (u.endsWith("/read-all")) {
      return new Response(JSON.stringify({ success: true, data: 4 }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    return new Response(
      JSON.stringify({ success: true, data: { content: [], totalElements: 0, totalPages: 1, page: 0, size: 20 } }),
      { status: 200, headers: { "content-type": "application/json" } }
    );
  };

  try {
    const count = await fetchUnreadCount(session);
    assert.equal(count, 4);
    assert.equal(calls[0].headers.Authorization, `Bearer ${token}`);
    assert.equal(calls[0].headers["X-User-Id"], undefined);

    await fetchNotifications({ read: false, page: 0, size: 8 }, session);
    assert.match(calls[1].url, /\/api\/notifications\/me\?read=false&page=0&size=8$/);

    const readRes = await markNotificationRead(101, session);
    assert.equal(calls[2].method, "PATCH");
    assert.equal(readRes.id, 101);

    const allRes = await markAllNotificationsRead(session);
    assert.equal(calls[3].method, "PATCH");
    assert.equal(allRes, 4);

    // Abort cancellation check (e.g. account switch / logout)
    const ac = new AbortController();
    ac.abort();
    await assert.rejects(() => fetchUnreadCount(session, ac.signal));
  } finally {
    global.fetch = originalFetch;
  }
});
