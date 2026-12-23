import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { afterEach, test } from "node:test";
import { evaluateJobQuality, sanitizeCsvCell, buildJobsCsv } from "../lib/job-quality.js";
import { JOB_TEMPLATES } from "../lib/job-templates.js";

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
afterEach(() => {
  globalThis.fetch = originalFetch;
});

test("Job Quality Assistant evaluates 10 rule-based criteria and guides missing fields", () => {
  const empty = evaluateJobQuality({ title: "Dev" }, { skills: [], company: null, risk: { riskSignals: ["Thiếu nguồn"] } });
  assert.ok(empty.score < 30);
  assert.ok(empty.missing.length >= 8);

  const complete = evaluateJobQuality(
    {
      title: "Lập trình viên Backend Java Spring Boot",
      description: "Tham gia thiết kế và phát triển các microservice RESTful API cho nền tảng tuyển dụng quy mô lớn với MySQL và Docker.",
      requirements: "Tốt nghiệp chuyên ngành CNTT, có ít nhất 1 năm kinh nghiệm Java, Spring Boot, MySQL và viết unit test.",
      benefits: "Lương tháng 13, bảo hiểm đầy đủ, phụ cấp ăn trưa và ngân sách đào tạo hàng năm.",
      location: "TP. Hồ Chí Minh",
      salaryMin: 18000000,
      salaryMax: 28000000,
      expiresAt: "2099-12-31",
    },
    {
      skills: [{ skillId: 1 }, { skillId: 2 }],
      company: { verificationStatus: "VERIFIED" },
      risk: { riskSignals: [] },
    }
  );
  assert.equal(complete.score, 100);
  assert.equal(complete.missing.length, 0);
});

test("CSV export neutralizes formula injection and omits candidate PII", () => {
  assert.equal(sanitizeCsvCell("=SUM(A1:A2)"), `"'=SUM(A1:A2)"`);
  assert.equal(sanitizeCsvCell("+cmd|' /C calc'!A0"), `"'+cmd|' /C calc'!A0"`);
  assert.equal(sanitizeCsvCell("-1+1"), `"'-1+1"`);
  assert.equal(sanitizeCsvCell("@HYPERLINK"), `"'@HYPERLINK"`);

  const csv = buildJobsCsv(
    [{ id: 10, title: "=EVIL()", industry: "CNTT", status: "PUBLISHED", postedAt: "2026-12-01", publishedAt: "2026-12-02", expiresAt: "2027-01-01", headcount: 3 }],
    new Map([[10, { total: 5, interviewing: 2, offered: 1 }]])
  );
  assert.ok(csv.startsWith("\uFEFF"));
  assert.ok(csv.includes(`"'=EVIL()"`));
  assert.ok(csv.includes(`"5","2","1"`));
});

test("Job templates library provides 8 curated non-AI templates without fabricated salaries", () => {
  assert.equal(JOB_TEMPLATES.length, 8);
  for (const tpl of JOB_TEMPLATES) {
    assert.ok(tpl.title && tpl.description && tpl.requirements && tpl.benefits);
    assert.equal(tpl.salaryMin, undefined);
    assert.equal(tpl.salaryMax, undefined);
  }
});

test("loadRecruiterJobsPage passes backend status, expired, keyword, sort, and page params", async () => {
  const store = await loadStore();
  store.setState({ session: { id: 10, role: "RECRUITER", accessToken: "tok" } });
  globalThis.fetch = async (url) => {
    assert.equal(url, "/api/recruiter/jobs?status=PUBLISHED&expired=true&keyword=Java&sort=expiresSoon&page=1&size=10");
    return Response.json({
      success: true,
      data: { content: [{ id: 801, title: "Java Dev", status: "PUBLISHED" }], page: 1, size: 10, totalElements: 11, totalPages: 2 },
    });
  };
  const res = await store.loadRecruiterJobsPage({ status: "PUBLISHED", expired: true, keyword: "Java", sort: "expiresSoon", page: 1, size: 10 });
  assert.equal(res.ok, true);
  assert.equal(res.totalPages, 2);
  assert.equal(res.content[0].id, 801);
});

test("loadRecruiterJobDetail and bulkCloseJobs integrate cleanly with V2 backend endpoints", async () => {
  const store = await loadStore();
  store.setState({
    session: { id: 10, role: "RECRUITER", accessToken: "tok" },
    jobs: [{ id: 801, title: "Java Dev", status: "PUBLISHED", version: 2 }],
  });
  globalThis.fetch = async (url, init) => {
    if (url === "/api/recruiter/jobs/801/detail") {
      return Response.json({
        success: true,
        data: {
          job: { id: 801, title: "Java Dev", status: "PUBLISHED", version: 2, moderationAction: "APPROVED" },
          applicationStats: { total: 4, pending: 1, reviewed: 1, interviewing: 1, offered: 1, rejected: 0 },
          auditLogs: [{ id: 1, action: "JOB_APPROVED", actorRole: "ADMIN", actorUserId: 1 }],
          expired: false,
        },
      });
    }
    if (url === "/api/recruiter/jobs/bulk-close" && init.method === "PATCH") {
      return Response.json({
        success: true,
        data: {
          updated: [{ id: 801, title: "Java Dev", status: "CLOSED", version: 2 }],
          skipped: [{ jobId: 802, reason: "Không phải PUBLISHED" }],
        },
      });
    }
    assert.fail(`Unexpected request ${url}`);
  };

  const detail = await store.loadRecruiterJobDetail(801);
  assert.equal(detail.ok, true);
  assert.equal(detail.applicationStats.offered, 1);
  assert.equal(detail.auditLogs.length, 1);

  const bulk = await store.bulkCloseJobs([801, 802]);
  assert.equal(bulk.ok, true);
  assert.equal(bulk.updated.length, 1);
  assert.equal(bulk.skipped.length, 1);
  assert.equal(store.getState().jobs[0].status, "CLOSED");
});
