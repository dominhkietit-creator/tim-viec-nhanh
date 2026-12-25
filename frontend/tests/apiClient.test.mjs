import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { apiRequest } from "../lib/apiClient.js";

const originalFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = originalFetch; });

test("unwraps the service envelope and sends Bearer JWT without legacy identity headers", async () => {
  globalThis.fetch = async (path, options) => {
    assert.equal(path, "/api/jobs/7/apply");
    assert.equal(options.headers.Authorization, "Bearer jwt-access-token");
    assert.equal(options.headers["X-User-Id"], undefined);
    assert.equal(options.headers["X-User-Role"], undefined);
    assert.deepEqual(JSON.parse(options.body), { cvId: 5 });
    return Response.json({ success: true, data: { id: 9 } });
  };
  assert.deepEqual(await apiRequest("/api/jobs/7/apply", {
    method: "POST",
    body: { cvId: 5 },
    session: { id: 42, role: "CANDIDATE", accessToken: "jwt-access-token" },
  }), { id: 9 });
});

test("supports raw auth responses and empty responses", async () => {
  globalThis.fetch = async () => Response.json([{ candidateId: 5 }]);
  assert.deepEqual(await apiRequest("/internal/candidates/discoverable"), [{ candidateId: 5 }]);
  globalThis.fetch = async () => new Response(null, { status: 204 });
  assert.equal(await apiRequest("/api/skills/7", { method: "DELETE" }), null);
});

test("retains backend error details and rejects non-JSON failures", async () => {
  globalThis.fetch = async () => Response.json({ success: false, code: "DUPLICATE", message: "Already applied" }, { status: 409 });
  await assert.rejects(apiRequest("/api/jobs/7/apply"), (error) => {
    assert.equal(error.status, 409);
    assert.equal(error.code, "DUPLICATE");
    assert.equal(error.message, "Already applied");
    return true;
  });
  globalThis.fetch = async () => new Response("Unavailable", { status: 502 });
  await assert.rejects(apiRequest("/api/jobs"), { status: 502, code: "HTTP_502" });
});

test("delivers Vietnamese feedback before the final interview event arrives", async () => {
  let stream;
  globalThis.fetch = async (_path, options) => {
    assert.equal(options.headers.Accept, "application/x-ndjson");
    return new Response(new ReadableStream({ start(controller) { stream = controller; } }), {
      headers: { "Content-Type": "application/x-ndjson" },
    });
  };
  let receiveFeedback;
  const feedback = new Promise((resolve) => { receiveFeedback = resolve; });
  const result = apiRequest("/api/ai/interviews/7/answers/stream", { onFeedback: receiveFeedback });
  const bytes = new TextEncoder().encode('{"type":"feedback","text":"Bạn đã nêu ví dụ cụ thể."}\n');
  const split = bytes.indexOf(0xe1) + 1;
  stream.enqueue(bytes.slice(0, split));
  stream.enqueue(bytes.slice(split));
  assert.equal(await feedback, "Bạn đã nêu ví dụ cụ thể.");
  stream.enqueue(new TextEncoder().encode('{"type":"result","data":{"id":7}}\n'));
  stream.close();
  assert.deepEqual(await result, { id: 7 });
});
