import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { afterEach, test } from "node:test";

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

test("updateJob persists recruiter edits via PUT /api/jobs/{id} and updates store", async () => {
  const store = await loadStore();
  store.setState({
    session: { id: 10, role: "RECRUITER", accessToken: "tok" },
    jobs: [{ id: 55, title: "Old Title", status: "DRAFT", version: 1 }],
  });
  globalThis.fetch = async (url, init) => {
    assert.equal(url, "/api/jobs/55");
    assert.equal(init.method, "PUT");
    const body = JSON.parse(init.body);
    assert.equal(body.title, "Backend Java Senior");
    return Response.json({
      success: true,
      data: { id: 55, title: "Backend Java Senior", status: "DRAFT", version: 2, location: "HCM" },
    });
  };
  const result = await store.updateJob(55, {
    title: "Backend Java Senior",
    level: "SENIOR",
    workType: "FULL_TIME",
    location: "HCM",
    description: "Desc",
    requirements: "Req",
    benefits: "",
    skills: [],
  });
  assert.equal(result.ok, true);
  assert.equal(store.getState().jobs[0].title, "Backend Java Senior");
  assert.equal(store.getState().jobs[0].version, 2);
});

test("updateJob keeps original job untouched when backend rejects with 403", async () => {
  const store = await loadStore();
  store.setState({
    session: { id: 10, role: "RECRUITER", accessToken: "tok" },
    jobs: [{ id: 55, title: "Original", status: "PUBLISHED", version: 1 }],
  });
  globalThis.fetch = async () => Response.json({ success: false, message: "Forbidden" }, { status: 403 });
  const result = await store.updateJob(55, { title: "Hacked", description: "D", requirements: "R", location: "HN" });
  assert.equal(result.ok, false);
  assert.equal(store.getState().jobs[0].title, "Original");
});

test("createPlan and updatePlan await backend persistence", async () => {
  const store = await loadStore();
  store.setState({
    session: { id: 1, role: "ADMIN", accessToken: "admin-tok" },
    plans: [],
  });
  globalThis.fetch = async (url, init) => {
    if (url === "/api/admin/plans" && init.method === "POST") {
      return Response.json({
        success: true,
        data: { id: 9, code: "PRO_B2B", name: "Pro Doanh nghiệp", targetRole: "RECRUITER", priceVnd: 990000, durationDays: 30, active: true },
      }, { status: 201 });
    }
    if (url === "/api/admin/plans/9/status?active=false" && init.method === "PATCH") {
      return Response.json({
        success: true,
        data: { id: 9, code: "PRO_B2B", name: "Pro Doanh nghiệp", targetRole: "RECRUITER", priceVnd: 990000, durationDays: 30, active: false },
      });
    }
    assert.fail(`Unexpected request ${init.method} ${url}`);
  };

  const created = await store.createPlan({ code: "PRO_B2B", name: "Pro Doanh nghiệp", targetRole: "RECRUITER", priceVnd: 990000, durationDays: 30 });
  assert.equal(created.ok, true);
  assert.equal(store.getState().plans.length, 1);
  assert.equal(store.getState().plans[0].isActive, true);

  const toggled = await store.updatePlan(9, { isActive: false });
  assert.equal(toggled.ok, true);
  assert.equal(store.getState().plans[0].isActive, false);
});

test("addSkill returns error without mutating store on failure", async () => {
  const store = await loadStore();
  store.setState({
    session: { id: 1, role: "ADMIN", accessToken: "admin-tok" },
    skills: [{ id: 1, name: "Java", category: "TECHNICAL", aliases: [] }],
  });
  globalThis.fetch = async () => Response.json({ success: false, message: "Kỹ năng đã tồn tại" }, { status: 409 });
  const result = await store.addSkill({ name: "Java", category: "TECHNICAL", aliases: [] });
  assert.equal(result.ok, false);
  assert.equal(result.error, "Kỹ năng đã tồn tại");
  assert.equal(store.getState().skills.length, 1);
});

test("reviewReport transitions report status to REVIEWING on backend confirmation", async () => {
  const store = await loadStore();
  store.setState({
    session: { id: 1, role: "ADMIN", accessToken: "admin-tok" },
    reports: [{ id: 3, jobId: 20, status: "OPEN" }],
  });
  globalThis.fetch = async (url, init) => {
    assert.equal(url, "/api/admin/reports/3");
    assert.equal(init.method, "PATCH");
    return Response.json({
      success: true,
      data: { id: 3, jobId: 20, reporterUserId: 5, reasonCode: "SCAM", details: "Suspect", status: "REVIEWED" },
    });
  };
  const result = await store.reviewReport(3);
  assert.equal(result.ok, true);
  assert.equal(store.getState().reports[0].status, "REVIEWING");
});

test("Employer dashboard V2 keeps OFFERED semantics and exposes the action center", async () => {
  const source = await readFile(new URL("app/recruiter/dashboard/page-client.jsx", new URL("../", import.meta.url)), "utf8");
  assert.match(source, /Việc cần xử lý/);
  assert.match(source, /Đã gửi Offer/);
  assert.doesNotMatch(source, /Phỏng vấn \/ Đã tuyển/);
  assert.match(source, /Đang ở vòng phỏng vấn/);
  assert.match(source, /Xuất CSV/);
  assert.match(source, /period/);
});

test("duplicateJob clones a job into DRAFT via POST /api/jobs/{id}/duplicate", async () => {
  const store = await loadStore();
  store.setState({
    session: { id: 10, role: "RECRUITER", accessToken: "tok" },
    jobs: [{ id: 55, title: "Backend Java", status: "PUBLISHED", version: 2 }],
  });
  globalThis.fetch = async (url, init) => {
    assert.equal(url, "/api/jobs/55/duplicate");
    assert.equal(init.method, "POST");
    return Response.json({
      success: true,
      data: { id: 99, title: "Backend Java (Bản sao)", status: "DRAFT", version: 1, industry: "CNTT", headcount: 2 },
    }, { status: 201 });
  };
  const result = await store.duplicateJob(55);
  assert.equal(result.ok, true);
  assert.equal(store.getState().jobs.length, 2);
  assert.equal(store.getState().jobs[0].id, 99);
  assert.equal(store.getState().jobs[0].status, "DRAFT");
});

test("reopenJob and extendJob call dedicated PATCH lifecycle endpoints", async () => {
  const store = await loadStore();
  store.setState({
    session: { id: 10, role: "RECRUITER", accessToken: "tok" },
    jobs: [{ id: 55, title: "Backend Java", status: "HIDDEN", rejectionReason: "Thiếu mô tả", expiresAt: "2026-01-01" }],
  });
  globalThis.fetch = async (url, init) => {
    if (url === "/api/jobs/55/reopen" && init.method === "PATCH") {
      const body = JSON.parse(init.body);
      assert.equal(body.expiresAt, "2027-06-30T23:59:59Z");
      return Response.json({
        success: true,
        data: { id: 55, title: "Backend Java", status: "PENDING_REVIEW", rejectionReason: null, expiresAt: "2027-06-30T23:59:59Z" },
      });
    }
    if (url === "/api/jobs/55/extend" && init.method === "PATCH") {
      const body = JSON.parse(init.body);
      assert.equal(body.expiresAt, "2027-08-15T23:59:59Z");
      return Response.json({
        success: true,
        data: { id: 55, title: "Backend Java", status: "PENDING_REVIEW", expiresAt: "2027-08-15T23:59:59Z" },
      });
    }
    assert.fail(`Unexpected request ${init.method} ${url}`);
  };
  const reopened = await store.reopenJob(55, "2027-06-30");
  assert.equal(reopened.ok, true);
  assert.equal(store.getState().jobs[0].status, "PENDING_REVIEW");
  assert.equal(store.getState().jobs[0].rejectionReason, "");

  const extended = await store.extendJob(55, "2027-08-15");
  assert.equal(extended.ok, true);
  assert.equal(store.getState().jobs[0].expiresAt, "2027-08-15");
});

test("Admin moderation sends rejectionReason when hiding a job", async () => {
  const store = await loadStore();
  store.setState({
    session: { id: 1, role: "ADMIN", accessToken: "admin-tok" },
    jobs: [{ id: 55, title: "Suspect Job", status: "PENDING_REVIEW", rejectionReason: "" }],
  });
  globalThis.fetch = async (url, init) => {
    assert.equal(url, "/api/admin/jobs/55/moderation");
    assert.equal(init.method, "PATCH");
    const body = JSON.parse(init.body);
    assert.equal(body.status, "HIDDEN");
    assert.equal(body.rejectionReason, "Thiếu thông tin lương rõ ràng");
    return Response.json({
      success: true,
      data: { id: 55, title: "Suspect Job", status: "HIDDEN", rejectionReason: "Thiếu thông tin lương rõ ràng" },
    });
  };
  const result = await store.setJobStatus(55, "HIDDEN", "Thiếu thông tin lương rõ ràng");
  assert.equal(result.ok, true);
  assert.equal(store.getState().jobs[0].rejectionReason, "Thiếu thông tin lương rõ ràng");
});

test("Recruiter job form exposes AI assistant input, result and interview question states", async () => {
  const source = await readFile(new URL("components/recruiter-job-form.jsx", new URL("../", import.meta.url)), "utf8");
  assert.match(source, /AI Recruitment Assistant/);
  assert.match(source, /api\/ai\/recruiter\/jd\/analyze/);
  assert.match(source, /api\/ai\/recruiter\/interview\/questions/);
  assert.match(source, /Đang phân tích/);
  assert.match(source, /Kỹ năng trích xuất/);
  assert.match(source, /Cảnh báo nội dung/);
});

test("company verification rejection sends the required reason to the API", async () => {
  const store = await loadStore();
  store.setState({
    session: { id: 1, role: "ADMIN", accessToken: "admin-tok" },
    companies: [{ id: 42, name: "Công ty thử nghiệm", verificationStatus: "PENDING" }],
  });
  globalThis.fetch = async (url, init) => {
    assert.equal(url, "/api/admin/companies/42/verification");
    assert.equal(init.method, "PATCH");
    assert.deepEqual(JSON.parse(init.body), {
      status: "REJECTED",
      rejectionReason: "Bổ sung giấy phép đăng ký doanh nghiệp.",
    });
    return Response.json({
      success: true,
      data: { id: 42, name: "Công ty thử nghiệm", verificationStatus: "REJECTED", verificationRejectionReason: "Bổ sung giấy phép đăng ký doanh nghiệp." },
    });
  };
  const result = await store.reviewCompany(42, false, "  Bổ sung giấy phép đăng ký doanh nghiệp.  ");
  assert.equal(result.ok, true);
  assert.equal(store.getState().companies[0].verificationRejectionReason, "Bổ sung giấy phép đăng ký doanh nghiệp.");
});

test("updateApplicationAts persists shortlist, rating, and internalNotes via PATCH /api/applications/{id}/ats", async () => {
  const store = await loadStore();
  store.setState({
    session: { id: 10, role: "RECRUITER", accessToken: "tok" },
    applications: [{ id: 77, jobId: 55, candidateId: 3, candidateName: "Nguyễn A", status: "REVIEWED", shortlisted: false, rating: null, internalNotes: "" }],
  });
  globalThis.fetch = async (url, init) => {
    assert.equal(url, "/api/applications/77/ats");
    assert.equal(init.method, "PATCH");
    const body = JSON.parse(init.body);
    assert.equal(body.shortlisted, true);
    assert.equal(body.rating, 5);
    assert.equal(body.internalNotes, "Kỹ năng Java vững");
    return Response.json({
      success: true,
      data: {
        id: 77, jobId: 55, candidateId: 3, cvId: 8, status: "REVIEWED",
        shortlisted: true, rating: 5, internalNotes: "Kỹ năng Java vững",
        statusHistory: [{ action: "ATS_UPDATED", note: "Đánh giá 5/5 sao", occurredAt: "2026-12-23T05:00:00Z" }],
      },
    });
  };
  const res = await store.updateApplicationAts(77, { shortlisted: true, rating: 5, internalNotes: "Kỹ năng Java vững" });
  assert.equal(res.ok, true);
  assert.equal(store.getState().applications[0].shortlisted, true);
  assert.equal(store.getState().applications[0].rating, 5);
  assert.equal(store.getState().applications[0].internalNotes, "Kỹ năng Java vững");
  assert.equal(store.getState().applications[0].statusHistory.length, 1);
});

test("bulkUpdateApplications updates valid items and reports skipped items without corrupting state", async () => {
  const store = await loadStore();
  store.setState({
    session: { id: 10, role: "RECRUITER", accessToken: "tok" },
    applications: [
      { id: 71, jobId: 55, candidateId: 1, candidateName: "UV 1", status: "PENDING", shortlisted: false },
      { id: 72, jobId: 55, candidateId: 2, candidateName: "UV 2", status: "OFFERED", shortlisted: false },
    ],
  });
  globalThis.fetch = async (url, init) => {
    assert.equal(url, "/api/recruiter/applications/bulk-status");
    assert.equal(init.method, "PATCH");
    return Response.json({
      success: true,
      data: {
        updated: [{ id: 71, jobId: 55, candidateId: 1, cvId: 4, status: "REVIEWED", shortlisted: false }],
        skipped: [{ applicationId: 72, reason: "Không thể chuyển từ OFFERED sang REVIEWED" }],
      },
    });
  };
  const res = await store.bulkUpdateApplications({ applicationIds: [71, 72], status: "REVIEWED" });
  assert.equal(res.ok, true);
  assert.equal(res.updated.length, 1);
  assert.equal(res.skipped.length, 1);
  assert.equal(store.getState().applications.find((a) => a.id === 71).status, "REVIEWED");
  assert.equal(store.getState().applications.find((a) => a.id === 72).status, "OFFERED");
});

test("loadApplicationDetail fetches authorized candidate profile and CV summary", async () => {
  const store = await loadStore();
  store.setState({
    session: { id: 10, role: "RECRUITER", accessToken: "tok" },
    applications: [{ id: 77, jobId: 55, candidateId: 3, candidateName: "Ứng viên #3", status: "REVIEWED" }],
  });
  globalThis.fetch = async (url) => {
    assert.equal(url, "/api/recruiter/applications/77/detail");
    return Response.json({
      success: true,
      data: {
        application: { id: 77, jobId: 55, candidateId: 3, cvId: 8, status: "REVIEWED", shortlisted: true, rating: 4 },
        candidate: { candidateId: 3, fullName: "Trần Minh", email: "minh@test.vn", phone: "0909123456", university: "UIT", major: "CNTT" },
        cvSummary: { cvId: 8, title: "CV Backend", skills: ["Java", "Spring Boot"], summary: "2 năm kinh nghiệm" },
        cvDownloadAvailable: true,
      },
    });
  };
  const res = await store.loadApplicationDetail(77);
  assert.equal(res.ok, true);
  assert.equal(res.detail.candidate.fullName, "Trần Minh");
  assert.equal(store.getState().applications[0].candidateName, "Trần Minh");
});
