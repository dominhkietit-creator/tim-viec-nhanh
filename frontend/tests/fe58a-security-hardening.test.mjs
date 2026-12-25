import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { toSafeExternalUrl } from "../lib/safe-url.js";
import nextConfig from "../next.config.mjs";
import { POST as cvExtractPost } from "../app/api/cv-extract/route.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");

test("FE5.8A SEC-04: toSafeExternalUrl strictly permits http/https and blocks javascript:, data:, protocol-relative & control chars", () => {
  assert.equal(toSafeExternalUrl("https://meet.google.com/abc-defg-hij"), "https://meet.google.com/abc-defg-hij");
  assert.equal(toSafeExternalUrl("http://example.test/cv"), "http://example.test/cv");
  assert.equal(toSafeExternalUrl("javascript:alert(1)"), null);
  assert.equal(toSafeExternalUrl("JAVASCRIPT:alert(document.cookie)"), null);
  assert.equal(toSafeExternalUrl("data:text/html,<script>alert(1)</script>"), null);
  assert.equal(toSafeExternalUrl("vbscript:msgbox(1)"), null);
  assert.equal(toSafeExternalUrl("//evil.example.com/phish"), null);
  assert.equal(toSafeExternalUrl("https://ok.test/\u0000evil"), null);
  assert.equal(toSafeExternalUrl(""), null);
  assert.equal(toSafeExternalUrl(null), null);
});

test("FE5.8A SEC-02: next.config.mjs exposes baseline browser security headers without breaking mic/PDF iframe", async () => {
  assert.equal(typeof nextConfig.headers, "function");
  const rules = await nextConfig.headers();
  assert.ok(Array.isArray(rules) && rules.length >= 1);
  const map = Object.fromEntries(rules[0].headers.map((h) => [h.key.toLowerCase(), h.value]));
  assert.equal(map["x-content-type-options"], "nosniff");
  assert.equal(map["x-frame-options"], "SAMEORIGIN");
  assert.equal(map["referrer-policy"], "strict-origin-when-cross-origin");
  assert.ok(map["permissions-policy"].includes("microphone=(self)"));
  assert.ok(map["permissions-policy"].includes("camera=()"));
});

test("FE5.8A SEC-03: POST /api/cv-extract rejects spoofed PDF/DOCX magic bytes and sets Cache-Control: no-store", async () => {
  const fakePdfForm = new FormData();
  fakePdfForm.append("file", new File([Buffer.from("<html>not a pdf</html>")], "spoof.pdf", { type: "application/pdf" }));
  const pdfRes = await cvExtractPost(new Request("http://localhost:3000/api/cv-extract", { method: "POST", body: fakePdfForm }));
  assert.equal(pdfRes.status, 422);
  assert.equal(pdfRes.headers.get("cache-control"), "no-store");
  assert.equal(pdfRes.headers.get("x-content-type-options"), "nosniff");

  const fakeDocxForm = new FormData();
  fakeDocxForm.append("file", new File([Buffer.from("not-a-zip-header")], "spoof.docx", { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }));
  const docxRes = await cvExtractPost(new Request("http://localhost:3000/api/cv-extract", { method: "POST", body: fakeDocxForm }));
  assert.equal(docxRes.status, 422);
  assert.equal(docxRes.headers.get("cache-control"), "no-store");
});

test("FE5.8A SEC-01 & SEC-05: proxy.js guards encoded/traversal internal paths & backend YAMLs have no hardcoded internal secret fallback", () => {
  const proxySrc = fs.readFileSync(path.join(ROOT, "frontend/proxy.js"), "utf8");
  assert.ok(proxySrc.includes("decodeURIComponent"));
  assert.ok(proxySrc.includes('"/../"'));
  assert.ok(proxySrc.includes('"Cache-Control", "no-store"'));

  const jobYml = fs.readFileSync(path.join(ROOT, "backend/job-recruitment-service/src/main/resources/application.yml"), "utf8");
  const subYml = fs.readFileSync(path.join(ROOT, "backend/subscription-service/src/main/resources/application.yml"), "utf8");
  assert.equal(jobYml.includes("dev-internal-secret-change-me"), false);
  assert.equal(subYml.includes("dev-internal-secret-change-me"), false);
});


test("FE5.8A.1 SEC-03 behavioral: malformed DOCX zip archive with excessive entries is rejected cleanly without crashing", async () => {
  // Craft a synthetic ZIP header sequence with 205 empty local-file headers (PK\x03\x04)
  const entry = Buffer.alloc(31);
  entry.writeUInt32LE(0x04034b50, 0); // local file header sig
  entry.writeUInt16LE(0, 8);          // stored
  entry.writeUInt32LE(1, 18);         // compSize = 1
  entry.writeUInt16LE(0, 26);         // nameLen = 0
  entry.writeUInt16LE(0, 28);         // extraLen = 0
  const manyEntries = Buffer.concat(Array.from({ length: 205 }, () => entry));
  const form = new FormData();
  form.append("file", new File([manyEntries], "many-entries.docx", { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }));
  const res = await cvExtractPost(new Request("http://localhost:3000/api/cv-extract", { method: "POST", body: form }));
  assert.equal(res.status, 422);
  const body = await res.json();
  assert.equal(body.ok, false);
  assert.equal(res.headers.get("cache-control"), "no-store");
});


test("FE5.7D.1 SEC-03 behavioral: oversized Content-Length is rejected with 413 before buffering FormData", async () => {
  const req = new Request("http://localhost:3000/api/cv-extract", {
    method: "POST",
    headers: { "content-length": String(12 * 1024 * 1024) },
  });
  const res = await cvExtractPost(req);
  assert.equal(res.status, 413);
  assert.equal(res.headers.get("cache-control"), "no-store");
});


test("FE5.8B SEC-03 behavioral: chunked/streamed oversized body WITHOUT Content-Length is aborted and rejected with 413", async () => {
  const chunk = new Uint8Array(1024 * 1024); // 1 MB
  let sent = 0;
  const stream = new ReadableStream({
    pull(controller) {
      if (sent < 10) {
        sent += 1;
        controller.enqueue(chunk);
      } else {
        controller.close();
      }
    },
  });
  const req = new Request("http://localhost:3000/api/cv-extract", {
    method: "POST",
    headers: { "content-type": "multipart/form-data; boundary=----test" },
    body: stream,
    duplex: "half",
  });
  const res = await cvExtractPost(req);
  assert.equal(res.status, 413);
  assert.equal(res.headers.get("cache-control"), "no-store");
  assert.ok(sent <= 9, `Expected stream to abort early at <= 9MB, sent ${sent}MB`);
});

test("FE5.8B.1 SEC-03 behavioral: malformed multipart body returns 400 with Cache-Control: no-store", async () => {
  const req = new Request("http://localhost:3000/api/cv-extract", {
    method: "POST",
    headers: { "content-type": "multipart/form-data; boundary=----broken" },
    body: "not-a-valid-multipart-payload",
  });
  const res = await cvExtractPost(req);
  assert.equal(res.status, 400);
  assert.equal(res.headers.get("cache-control"), "no-store");
  assert.equal(res.headers.get("x-content-type-options"), "nosniff");
});

test("FE5.8B.1 SEC-03 behavioral: DOCX ZIP entry exceeding 10MB decompression limit is rejected with 422 and no-store", async () => {
  const nameBuf = Buffer.from("word/document.xml", "utf8");
  const payload = Buffer.from("<w:p>tiny</w:p>", "utf8");
  const header = Buffer.alloc(30);
  header.writeUInt32LE(0x04034b50, 0); // local file header signature
  header.writeUInt16LE(0, 8); // stored
  header.writeUInt32LE(payload.length, 18); // compressed size
  header.writeUInt32LE(15 * 1024 * 1024, 22); // declared uncompressed size = 15MB > 10MB limit
  header.writeUInt16LE(nameBuf.length, 26);
  header.writeUInt16LE(0, 28);
  const fakeDocx = Buffer.concat([header, nameBuf, payload]);

  const form = new FormData();
  form.append("file", new File([fakeDocx], "bomb.docx", { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }));
  const req = new Request("http://localhost:3000/api/cv-extract", { method: "POST", body: form });
  const res = await cvExtractPost(req);
  assert.equal(res.status, 422);
  assert.equal(res.headers.get("cache-control"), "no-store");
});

test("FE5.9A.1 SEC-03 behavioral: real DEFLATE ZIP bomb (spoofed small header, >10MB inflated) aborts mid-inflate with 422 and no-store", async () => {
  const { deflateRawSync } = await import("node:zlib");
  const compressed = deflateRawSync(Buffer.alloc(11 * 1024 * 1024, 0x41)); // ~11KB compressed -> 11MB uncompressed
  const nameBuf = Buffer.from("word/document.xml", "utf8");
  const header = Buffer.alloc(30);
  header.writeUInt32LE(0x04034b50, 0);
  header.writeUInt16LE(8, 8); // deflate
  header.writeUInt32LE(compressed.length, 18);
  header.writeUInt32LE(100, 22); // spoofed small uncompressed size to test real mid-inflate maxOutputLength guard!
  header.writeUInt16LE(nameBuf.length, 26);
  header.writeUInt16LE(0, 28);
  const realBombDocx = Buffer.concat([header, nameBuf, compressed]);

  const form = new FormData();
  form.append("file", new File([realBombDocx], "real-bomb.docx", { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }));
  const req = new Request("http://localhost:3000/api/cv-extract", { method: "POST", body: form });
  const res = await cvExtractPost(req);
  assert.equal(res.status, 422);
  assert.equal(res.headers.get("cache-control"), "no-store");
});
