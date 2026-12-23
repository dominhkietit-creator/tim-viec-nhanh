import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { afterEach, test } from "node:test";

// Resolve the application's Next.js aliases without adding a test dependency.
async function loadStore() {
  const root = new URL("../", import.meta.url);
  let source = await readFile(new URL("lib/store.js", root), "utf8");
  source = source.replace(/from "react"/g, `from ${JSON.stringify(import.meta.resolve("react"))}`);
  source = source.replace(/from "@\/(.*?)";/g, (_, path) => {
    const url = new URL(path.endsWith(".json") ? path : `${path}.js`, root);
    return `from ${JSON.stringify(url.href)}${path.endsWith(".json") ? ' with { type: "json" }' : ""};`;
  });
  return import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}#${Math.random()}`);
}

const originalFetch = globalThis.fetch;
const originalMode = process.env.NEXT_PUBLIC_API_MODE;
afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalMode === undefined) delete process.env.NEXT_PUBLIC_API_MODE;
  else process.env.NEXT_PUBLIC_API_MODE = originalMode;
});

test("an application remains pending until the backend confirms it", async () => {
  process.env.NEXT_PUBLIC_API_MODE = "real";
  const store = await loadStore();
  store.setState({ session: { id: 42, role: "CANDIDATE" }, applications: [] });
  let respond;
  globalThis.fetch = () => new Promise((resolve) => { respond = resolve; });
  let finished = false;
  const pending = store.applyJob(42, 7, 5, "Hello").then((result) => { finished = true; return result; });
  await Promise.resolve();
  assert.equal(finished, false);
  assert.equal(store.getState().applications.length, 0);
  respond(Response.json({ success: true, data: { id: 9, candidateId: 42, jobId: 7, cvId: 5, status: "PENDING" } }));
  assert.deepEqual(await pending, { ok: true });
  assert.equal(store.getState().applications[0].id, 9);
});

test("a rejected application returns an error without creating a local success", async () => {
  process.env.NEXT_PUBLIC_API_MODE = "real";
  const store = await loadStore();
  store.setState({ session: { id: 42, role: "CANDIDATE" }, applications: [] });
  globalThis.fetch = async () => Response.json({ success: false, message: "Job closed" }, { status: 409 });
  assert.deepEqual(await store.applyJob(42, 7, 5, "Hello"), { ok: false, error: "Job closed" });
  assert.equal(store.getState().applications.length, 0);
  assert.equal(store.getState().toasts.length, 0);
});

test("duplicate applications are rejected before making a network request", async () => {
  process.env.NEXT_PUBLIC_API_MODE = "real";
  const store = await loadStore();
  store.setState({ session: { id: 42, role: "CANDIDATE" }, applications: [{ candidateId: 42, jobId: 7, status: "PENDING" }] });
  globalThis.fetch = async () => { assert.fail("Duplicate request sent"); };
  assert.equal((await store.applyJob(42, 7, 5, "Hello")).ok, false);
});

test("company saving waits for persistence before allowing verification", async () => {
  process.env.NEXT_PUBLIC_API_MODE = "real";
  const store = await loadStore();
  store.setState({ session: { id: 42, role: "RECRUITER" }, companies: [] });
  let respond;
  globalThis.fetch = () => new Promise((resolve) => { respond = resolve; });
  const saving = store.saveCompany(7, { name: "Example" });
  assert.equal(store.getState().companies.length, 0);
  respond(Response.json({ success: true, data: { id: 7, name: "Example", ownerUserId: 42 } }));
  assert.equal(await saving, true);
  assert.equal(store.getState().companies[0].name, "Example");
  assert.equal(store.getState().session.companyId, 7);
});

test("company saving exposes failure so verification can be cancelled", async () => {
  process.env.NEXT_PUBLIC_API_MODE = "real";
  const store = await loadStore();
  store.setState({ session: { id: 42, role: "RECRUITER" }, companies: [] });
  globalThis.fetch = async () => Response.json({ success: false, message: "Invalid tax code" }, { status: 400 });
  assert.equal(await store.saveCompany(7, { name: "Example" }), false);
  assert.equal(store.getState().companies.length, 0);
});

test("candidate summary waits for the backend and records the opened profile", async () => {
  process.env.NEXT_PUBLIC_API_MODE = "real";
  const store = await loadStore();
  store.setState({
    session: { id: 42, role: "RECRUITER" },
    candidates: [{ id: 7, primaryCvId: 9, summary: "Old summary" }],
    subscriptions: { 42: { planCode: "BUSINESS", status: "ACTIVE", discoveryViewsUsed: 0 } },
    plans: [{ code: "BUSINESS", maxCandidateDiscoveryViews: 10 }],
    viewedCandidates: {},
  });
  globalThis.fetch = async (url) => {
    assert.equal(url, "/api/recruiter/discovery/candidates/7/cv/9");
    return Response.json({ success: true, data: { summary: "Verified summary" } });
  };
  const result = await store.viewCandidate(42, 7);
  assert.equal(result.ok, true);
  assert.equal(result.candidate.summary, "Verified summary");
  assert.deepEqual(store.getState().viewedCandidates[42], [7]);
});

test("candidate summary never substitutes a made-up CV id", async () => {
  process.env.NEXT_PUBLIC_API_MODE = "real";
  const store = await loadStore();
  store.setState({
    session: { id: 42, role: "RECRUITER" },
    candidates: [{ id: 7, primaryCvId: null }],
    subscriptions: { 42: { planCode: "BUSINESS", status: "ACTIVE", discoveryViewsUsed: 0 } },
    plans: [{ code: "BUSINESS", maxCandidateDiscoveryViews: 10 }],
  });
  globalThis.fetch = async () => { assert.fail("No CV request should be sent without a verified primary CV id"); };
  const result = await store.viewCandidate(42, 7);
  assert.equal(result.ok, false);
  assert.match(result.error, /chưa có CV chính/);
  assert.deepEqual(store.getState().viewedCandidates, {});
});

test("application status waits for backend confirmation and does not invent success", async () => {
  process.env.NEXT_PUBLIC_API_MODE = "real";
  const store = await loadStore();
  store.setState({
    session: { id: 42, role: "RECRUITER" },
    applications: [{ id: 9, jobId: 3, candidateId: 7, status: "PENDING" }],
  });
  let respond;
  globalThis.fetch = () => new Promise((resolve) => { respond = resolve; });
  const updating = store.updateApplicationStatus(9, "REVIEWED");
  await Promise.resolve();
  assert.equal(store.getState().applications[0].status, "PENDING");
  respond(Response.json({ success: true, data: { id: 9, status: "REVIEWED" } }));
  assert.deepEqual(await updating, { ok: true, status: "REVIEWED" });
  assert.equal(store.getState().applications[0].status, "REVIEWED");
});

test("verification submission waits for backend confirmation", async () => {
  process.env.NEXT_PUBLIC_API_MODE = "real";
  const store = await loadStore();
  store.setState({ session: { id: 42, role: "RECRUITER" }, companies: [{ id: 7, verificationStatus: "UNVERIFIED" }] });
  let respond;
  globalThis.fetch = () => new Promise((resolve) => { respond = resolve; });
  let finished = false;
  const submitting = store.submitVerification(7).then((result) => { finished = true; return result; });
  await Promise.resolve();
  assert.equal(finished, false);
  assert.equal(store.getState().companies[0].verificationStatus, "UNVERIFIED");
  respond(Response.json({ success: true, data: { id: 7, verificationStatus: "PENDING" } }));
  assert.equal(await submitting, true);
  assert.equal(store.getState().companies[0].verificationStatus, "PENDING");
});

test("failed invitation keeps the caller in a retryable failure state", async () => {
  process.env.NEXT_PUBLIC_API_MODE = "real";
  const store = await loadStore();
  store.setState({ session: { id: 42, role: "RECRUITER" }, invitations: [] });
  globalThis.fetch = async () => Response.json({ success: false, message: "Job is closed" }, { status: 409 });
  assert.deepEqual(await store.sendInvitation({ jobId: 3, recruiterId: 42, candidateId: 7, message: "Hello" }), { ok: false, error: "Job is closed" });
  assert.deepEqual(store.getState().invitations, []);
});

test("job creation resolves only after the backend confirms persistence", async () => {
  process.env.NEXT_PUBLIC_API_MODE = "real";
  const store = await loadStore();
  store.setState({ session: { id: 42, role: "RECRUITER" }, jobs: [] });
  let respond;
  let requestBody;
  globalThis.fetch = (_url, options) => {
    requestBody = JSON.parse(options.body);
    return new Promise((resolve) => { respond = resolve; });
  };
  const creating = store.createJob({
    title: "Backend developer", description: "Build APIs",
    salaryTiers: [{ level: "JUNIOR", education: "BACHELOR", minExperienceMonths: 12, salaryMin: 16000000, salaryMax: 24000000 }],
  }, false);
  await Promise.resolve();
  assert.equal(store.getState().jobs.length, 0);
  respond(Response.json({ success: true, data: { id: 12, title: "Backend developer", status: "DRAFT" } }));
  assert.equal((await creating).ok, true);
  assert.equal(store.getState().jobs[0].id, 12);
  assert.equal(requestBody.salaryTiers[0].salaryMin, 16000000);
});

test("admin job loading exposes an API failure instead of a false empty state", async () => {
  process.env.NEXT_PUBLIC_API_MODE = "real";
  const store = await loadStore();
  const session = { id: 1, role: "ADMIN", accessToken: "token" };
  store.setState({ session, dataStatus: {} });
  globalThis.fetch = async (url) => {
    if (url.includes("/api/admin/jobs")) {
      return Response.json({ success: false, message: "Service unavailable" }, { status: 503 });
    }
    if (url.includes("/api/jobs?size=50")) return Response.json({ success: true, data: { content: [], totalPages: 1 } });
    if (url.includes("/api/admin/reports") || url.includes("/api/admin/access-logs")) {
      return Response.json({ success: true, data: { content: [], totalPages: 1 } });
    }
    return Response.json({ success: true, data: [] });
  };
  await store.syncFromBackend(session);
  assert.equal(store.getState().dataStatus.jobs.error, "Service unavailable");
  assert.equal(store.getState().dataStatus.jobs.loading, false);
});
