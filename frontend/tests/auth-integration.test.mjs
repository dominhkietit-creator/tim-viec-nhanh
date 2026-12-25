import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { apiRequest, configureApiAuth } from "../lib/apiClient.js";
import {
  authenticateServerRequest,
  extractBearerToken,
  isRefreshJwt,
  requireCandidateSession,
} from "../lib/server-auth.js";

const originalFetch = globalThis.fetch;

function makeJwt(payload) {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${header}.${body}.sig`;
}

afterEach(() => {
  globalThis.fetch = originalFetch;
  configureApiAuth({ refreshSession: null });
});

test("apiRequest never sends X-User-Id or X-User-Role even when session has id/role without accessToken", async () => {
  globalThis.fetch = async (_path, options) => {
    assert.equal(options.headers.Authorization, undefined);
    assert.equal(options.headers["X-User-Id"], undefined);
    assert.equal(options.headers["X-User-Role"], undefined);
    return Response.json({ success: true, data: [] });
  };
  await apiRequest("/api/jobs", { session: { id: 99, role: "ADMIN" } });
});

test("single-flight 401 refresh: concurrent 401 GET requests trigger exactly one refresh and retry once", async () => {
  let refreshCalls = 0;
  let inFlight = null;

  configureApiAuth({
    refreshSession: async () => {
      if (inFlight) return inFlight;
      refreshCalls += 1;
      inFlight = new Promise((resolve) => setTimeout(() => resolve("fresh-token"), 20));
      const token = await inFlight;
      inFlight = null;
      return token;
    },
  });

  globalThis.fetch = async (path, options) => {
    if (options.headers.Authorization === "Bearer expired-token") {
      return Response.json({ success: false, message: "Expired" }, { status: 401 });
    }
    assert.equal(options.headers.Authorization, "Bearer fresh-token");
    return Response.json({ success: true, data: { path } });
  };

  const session = { accessToken: "expired-token" };
  const [a, b, c] = await Promise.all([
    apiRequest("/api/recruiter/dashboard", { session }),
    apiRequest("/api/recruiter/jobs", { session }),
    apiRequest("/api/companies/me/assets", { session }),
  ]);

  assert.equal(refreshCalls, 1);
  assert.equal(a.path, "/api/recruiter/dashboard");
  assert.equal(b.path, "/api/recruiter/jobs");
  assert.equal(c.path, "/api/companies/me/assets");
});

test("401 retry is capped at 1 attempt to prevent infinite loops", async () => {
  let fetchCount = 0;
  let refreshCount = 0;
  configureApiAuth({
    refreshSession: async () => {
      refreshCount += 1;
      return "still-invalid-token";
    },
  });
  globalThis.fetch = async () => {
    fetchCount += 1;
    return Response.json({ success: false, message: "Unauthorized" }, { status: 401 });
  };

  await assert.rejects(
    apiRequest("/api/recruiter/dashboard", { session: { accessToken: "old-token" } }),
    { status: 401 }
  );
  assert.equal(refreshCount, 1);
  assert.equal(fetchCount, 2);
});

test("403 Forbidden never triggers token refresh", async () => {
  let refreshCalled = false;
  configureApiAuth({
    refreshSession: async () => {
      refreshCalled = true;
      return "new-token";
    },
  });
  globalThis.fetch = async () => Response.json({ success: false, message: "Forbidden" }, { status: 403 });

  await assert.rejects(
    apiRequest("/api/admin/users", { session: { accessToken: "recruiter-token" } }),
    { status: 403 }
  );
  assert.equal(refreshCalled, false);
});

test("non-idempotent POST without Idempotency-Key and FormData uploads do not auto-replay on 401", async () => {
  let refreshCalls = 0;
  configureApiAuth({
    refreshSession: async () => {
      refreshCalls += 1;
      return "fresh-token";
    },
  });
  globalThis.fetch = async () => Response.json({ success: false, message: "Unauthorized" }, { status: 401 });

  await assert.rejects(
    apiRequest("/api/jobs", { method: "POST", body: { title: "Dev" }, session: { accessToken: "old" } }),
    { status: 401 }
  );
  const form = new FormData();
  form.set("file", new Blob(["pdf"]), "doc.pdf");
  await assert.rejects(
    apiRequest("/api/companies/me/assets", { method: "POST", body: form, session: { accessToken: "old" } }),
    { status: 401 }
  );
  assert.equal(refreshCalls, 0);
});

test("server-auth extracts Bearer token, detects refresh JWTs, and rejects spoofed X-User headers", async () => {
  const accessJwt = makeJwt({ sub: "7", role: "CANDIDATE", type: "access" });
  const refreshJwt = makeJwt({ sub: "7", role: "CANDIDATE", type: "refresh" });

  assert.equal(extractBearerToken(`Bearer ${accessJwt}`), accessJwt);
  assert.equal(extractBearerToken("Basic abc"), null);
  assert.equal(isRefreshJwt(accessJwt), false);
  assert.equal(isRefreshJwt(refreshJwt), true);

  // Spoofed headers without Bearer must be rejected with 401
  const spoofedReq = new Request("http://localhost:3000/api/ai-chat", {
    method: "POST",
    headers: { "x-user-id": "7", "x-user-role": "CANDIDATE" },
  });
  const spoofedRes = await requireCandidateSession(spoofedReq);
  assert.equal(spoofedRes.ok, false);
  assert.equal(spoofedRes.status, 401);

  // Refresh JWT sent as Bearer must be rejected with 401
  const refreshReq = new Request("http://localhost:3000/api/ai-chat", {
    method: "POST",
    headers: { Authorization: `Bearer ${refreshJwt}` },
  });
  const refreshRes = await authenticateServerRequest(refreshReq);
  assert.equal(refreshRes.ok, false);
  assert.equal(refreshRes.status, 401);

  // Non-candidate Bearer token rejected with 403
  const recruiterReq = new Request("http://localhost:3000/api/ai-chat", {
    method: "POST",
    headers: { Authorization: `Bearer ${accessJwt}` },
  });
  const recruiterRes = await requireCandidateSession(recruiterReq, {
    fetchImpl: async () => Response.json({ id: 2, role: "RECRUITER" }),
  });
  assert.equal(recruiterRes.ok, false);
  assert.equal(recruiterRes.status, 403);

  // Valid Candidate Bearer token succeeds and returns canonical Authorization header
  const candRes = await requireCandidateSession(recruiterReq, {
    fetchImpl: async (_url, opts) => {
      assert.equal(opts.headers.Authorization, `Bearer ${accessJwt}`);
      return Response.json({ id: 7, role: "CANDIDATE" });
    },
  });
  assert.equal(candRes.ok, true);
  assert.equal(candRes.user.id, 7);
  assert.equal(candRes.authorization, `Bearer ${accessJwt}`);
});
