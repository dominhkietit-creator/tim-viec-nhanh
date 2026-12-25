import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { apiRequest } from "../lib/apiClient.js";
import { withdrawApplicationOffer } from "../lib/ats-workflow.js";
import nextConfig from "../next.config.mjs";

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
});

test("next.config.mjs explicitly rewrites /api/candidates/me/applications/:path* without exposing /internal", async () => {
  const rewrites = await nextConfig.rewrites();
  const hasHistoryRewrite = rewrites.some(
    (r) => r.source === "/api/candidates/me/applications/:path*" && r.destination.endsWith("/api/candidates/me/applications/:path*")
  );
  const hasPublicCompanies = rewrites.some((r) => r.source === "/api/companies/:path*");
  const exposesInternal = rewrites.some((r) => r.source.includes("/internal"));

  assert.equal(hasHistoryRewrite, true);
  assert.equal(hasPublicCompanies, true);
  assert.equal(exposesInternal, false);
});

test("Public companies directory & detail API calls hit exact V13 public routes without auth header", async () => {
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, auth: options?.headers?.Authorization });
    return Response.json({
      success: true,
      data: { content: [{ id: 12, name: "Nam Việt Software Studio", verified: true }], totalElements: 1, totalPages: 1 },
    });
  };

  const dir = await apiRequest("/api/companies/public?page=0&size=12&keyword=Tech");
  await apiRequest("/api/companies/public/12?page=0&size=12");

  assert.equal(calls.length, 2);
  assert.equal(calls[0].url, "/api/companies/public?page=0&size=12&keyword=Tech");
  assert.equal(calls[0].auth, undefined);
  assert.equal(calls[1].url, "/api/companies/public/12?page=0&size=12");
  assert.equal(dir.content[0].verified, true);
});

test("Candidate application history and pagination beyond 50 records pass Bearer JWT and page params", async () => {
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, auth: options?.headers?.Authorization });
    return Response.json({
      success: true,
      data: { content: [{ id: 99, toStatus: "REVIEWED" }], page: 3, size: 20, totalElements: 65, totalPages: 4 },
    });
  };
  const session = { accessToken: "cand-jwt-v13" };

  const appsPage3 = await apiRequest("/api/candidates/me/applications?page=3&size=20", { session });
  const history = await apiRequest("/api/candidates/me/applications/42/history?page=0&size=20", { session });

  assert.equal(calls[0].url, "/api/candidates/me/applications?page=3&size=20");
  assert.equal(calls[1].url, "/api/candidates/me/applications/42/history?page=0&size=20");
  assert.equal(calls[0].auth, "Bearer cand-jwt-v13");
  assert.equal(calls[1].auth, "Bearer cand-jwt-v13");
  assert.equal(appsPage3.totalElements, 65);
  assert.equal(history.content[0].toStatus, "REVIEWED");
});

test("Offer V13 withdrawal surfaces 409 state conflict cleanly without mutating state", async () => {
  globalThis.fetch = async () =>
    Response.json(
      { success: false, code: "JOB_409_STATE", message: "Offer đã được xử lý trước đó." },
      { status: 409 }
    );

  await assert.rejects(
    () => withdrawApplicationOffer({ accessToken: "rec-jwt" }, 28, 9, "Điều chỉnh kế hoạch"),
    (err) => err.status === 409 && err.code === "JOB_409_STATE"
  );
});
