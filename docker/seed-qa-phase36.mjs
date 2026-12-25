import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";

const apply = process.argv.includes("--apply");
const isolated = process.argv.includes("--isolated");
if (!apply || !isolated) {
  throw new Error("Fixture setup mutates data; require both --apply and --isolated for a separate QA runtime.");
}

const envText = await readFile(new URL("../.env", import.meta.url), "utf8");
const env = Object.fromEntries(envText.split(/\r?\n/).filter((line) => /^[A-Z_]+=/.test(line)).map((line) => {
  const separator = line.indexOf("=");
  return [line.slice(0, separator), line.slice(separator + 1).trim().replace(/^(['"])(.*)\1$/, "$2")];
}));
const qaProject = process.env.QA_COMPOSE_PROJECT || "tvn-phase4-qa";
const qaJobDatabase = process.env.QA_JOB_DATABASE;
if (qaProject !== "tvn-phase4-qa" || !qaJobDatabase
    || !/^tvn_job_db(?:_[a-zA-Z0-9]+)*$/.test(qaJobDatabase)) {
  throw new Error("Set QA_COMPOSE_PROJECT=tvn-phase4-qa and an explicit QA_JOB_DATABASE.");
}
function composeContainer(service) {
  try {
    const ids = execFileSync("docker", [
      "ps", "-q",
      "--filter", `label=com.docker.compose.project=${qaProject}`,
      "--filter", `label=com.docker.compose.service=${service}`,
    ], { encoding: "utf8" }).trim();
    if (!ids) throw new Error("missing");
    return ids.split(/\r?\n/)[0];
  } catch {
    throw new Error(`QA Compose project ${qaProject} is missing ${service} container.`);
  }
}
const mysqlContainer = composeContainer("mysql");
composeContainer("frontend");
const jobContainer = composeContainer("job-recruitment-service");
let jobEnv;
try {
  jobEnv = execFileSync("docker", [
    "inspect", "-f", "{{range .Config.Env}}{{println .}}{{end}}", jobContainer,
  ], { encoding: "utf8" });
} catch {
  throw new Error("Cannot inspect QA Job Service database target.");
}
const dbUrl = jobEnv.split(/\r?\n/)
    .find((line) => line.startsWith("DB_URL="))?.slice("DB_URL=".length);
const database = dbUrl?.match(/jdbc:mysql:\/\/[^/]+\/([^?]+)/)?.[1];
if (database !== qaJobDatabase) {
  throw new Error("QA Job Service DB_URL does not match QA_JOB_DATABASE.");
}
if (!mysqlContainer) throw new Error("QA MySQL container is unavailable.");
const configuredPort = Number(env.FRONTEND_PORT || 3000);
const target = process.env.QA_FIXTURE_BASE_URL;
if (!Number.isInteger(configuredPort) || configuredPort < 1 || configuredPort > 65535) {
  throw new Error("Configured FRONTEND_PORT is invalid.");
}
if (process.env.QA_FIXTURE_CONFIRM_ISOLATION !== "YES" || !target) {
  throw new Error("Set QA_FIXTURE_CONFIRM_ISOLATION=YES and QA_FIXTURE_BASE_URL for an isolated local QA project.");
}
let targetUrl;
try {
  targetUrl = new URL(target);
} catch {
  throw new Error("QA_FIXTURE_BASE_URL must be a valid URL.");
}
if (targetUrl.protocol !== "http:"
    || targetUrl.username
    || targetUrl.password
    || !["localhost", "127.0.0.1", "[::1]"].includes(targetUrl.hostname)
    || !targetUrl.port
    || Number(targetUrl.port) === configuredPort
    || targetUrl.pathname !== "/"
    || targetUrl.search
    || targetUrl.hash) {
  throw new Error("QA_FIXTURE_BASE_URL must use a separate loopback port and contain no path/query.");
}
const base = targetUrl.origin;
const jobTarget = process.env.QA_JOB_SERVICE_BASE_URL;
if (!jobTarget) {
  throw new Error("Set QA_JOB_SERVICE_BASE_URL to the isolated Job Service listener used for Candidate history checks.");
}
let jobTargetUrl;
try {
  jobTargetUrl = new URL(jobTarget);
} catch {
  throw new Error("QA_JOB_SERVICE_BASE_URL must be a valid URL.");
}
if (jobTargetUrl.protocol !== "http:"
    || jobTargetUrl.username
    || jobTargetUrl.password
    || !["localhost", "127.0.0.1", "[::1]"].includes(jobTargetUrl.hostname)
    || !jobTargetUrl.port
    || Number(jobTargetUrl.port) === configuredPort
    || Number(jobTargetUrl.port) === Number(targetUrl.port)
    || jobTargetUrl.pathname !== "/"
    || jobTargetUrl.search
    || jobTargetUrl.hash) {
  throw new Error("QA_JOB_SERVICE_BASE_URL must be a separate loopback listener without path/query.");
}
const jobBase = jobTargetUrl.origin;
const prefix = "qa36-phase36";
const password = process.env.QA_FIXTURE_PASSWORD || env.QA_FIXTURE_PASSWORD || env.DEMO_SEED_PASSWORD;
if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD || !password || password.length < 8) {
  throw new Error("Set ADMIN_EMAIL, ADMIN_PASSWORD, and QA_FIXTURE_PASSWORD or DEMO_SEED_PASSWORD in local .env.");
}

const sessions = [];
const candidateEmails = Array.from({ length: 6 }, (_, index) =>
  `${prefix}-candidate-${String(index + 1).padStart(2, "0")}@tvn.example.test`);
const verificationCompanies = [
  { key: "unverified", target: "UNVERIFIED" },
  { key: "pending-approve", target: "PENDING" },
  { key: "pending-reject", target: "PENDING" },
  { key: "needs-documents", target: "NEEDS_ADDITIONAL_DOCUMENTS" },
  { key: "verified-revoke", target: "VERIFIED" },
  { key: "ats-verified", target: "VERIFIED" },
];

function unwrap(payload) {
  return payload && Object.hasOwn(payload, "data") ? payload.data : payload;
}

async function request(path, {
  token, method = "GET", body, form, expected = [200], baseUrl = base,
} = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: form || (body === undefined ? undefined : JSON.stringify(body)),
    signal: AbortSignal.timeout(30_000),
  });
  const text = response.status === 204 ? "" : await response.text();
  let payload = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }
  if (!expected.includes(response.status)) {
    const code = payload?.code || payload?.error || "no_error_code";
    throw new Error(`${method} ${path} returned HTTP ${response.status} (${code}).`);
  }
  return { status: response.status, payload };
}

async function api(path, options = {}) {
  const result = await request(path, options);
  return result.status === 204 ? null : unwrap(result.payload);
}

async function apiPages(path, token, baseUrl = base) {
  const items = [];
  for (let page = 0; page < 100; page++) {
    const separator = path.includes("?") ? "&" : "?";
    const result = await api(`${path}${separator}page=${page}&size=50`, { token, baseUrl });
    items.push(...(result.content || []));
    if (page + 1 >= (result.totalPages ?? 1) || result.content?.length === 0) return items;
  }
  throw new Error(`Pagination safety limit exceeded for ${path}.`);
}

async function signIn(email, user, loginPassword = password) {
  let result = await request("/api/auth/login", {
    method: "POST",
    body: { email, password: loginPassword },
    expected: [200, 401],
  });
  if (result.status === 401) {
    if (!user) throw new Error("Admin login failed; refusing to register with the Admin email.");
    result = await request("/api/auth/register", {
      method: "POST",
      body: { email, password: loginPassword, ...user },
      expected: [201],
    });
  }
  const session = unwrap(result.payload);
  if (!session?.accessToken || !session?.refreshToken) {
    throw new Error(`Authentication did not return a token pair for ${email}.`);
  }
  sessions.push(session.refreshToken);
  return session;
}

function syntheticVerificationPdf() {
  const content = "BT /F1 14 Tf 50 740 Td (SYNTHETIC QA DOCUMENT - NOT LEGAL EVIDENCE) Tj ET";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
  ];
  let document = "%PDF-1.4\n";
  const offsets = [0];
  for (const [index, object] of objects.entries()) {
    offsets.push(new TextEncoder().encode(document).length);
    document += `${index + 1} 0 obj\n${object}\nendobj\n`;
  }
  const xrefOffset = new TextEncoder().encode(document).length;
  document += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  document += offsets.slice(1).map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
  document += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return new TextEncoder().encode(document);
}

async function ensureCompany(admin, recruiter, spec, index) {
  const companyName = `QA-PHASE36 ${spec.key.toUpperCase()}`;
  const website = `https://${prefix}-${spec.key}.example.test`;
  const companyResult = await request("/api/companies/me", {
    token: recruiter.accessToken,
    expected: [200, 404],
  });
  let company = companyResult.status === 404 ? null : unwrap(companyResult.payload);
  if (!company) {
    company = await api("/api/companies", {
      token: recruiter.accessToken,
      method: "POST",
      expected: [201],
      body: {
        name: companyName,
        taxCode: `99861223000${String(index + 1).padStart(2, "0")}`,
        website,
        industry: "QA tuyển dụng",
        companySize: "1-10 nhân sự",
        address: "Địa chỉ kiểm thử, không phải địa chỉ thật",
        description: "Doanh nghiệp giả lập phục vụ kiểm thử Phase 3.6.",
      },
    });
  } else if (company.name !== companyName || company.website !== website) {
    throw new Error(`Refusing to alter non-QA company attached to ${spec.key}.`);
  }

  const fileName = `${prefix}-${spec.key}-synthetic.pdf`;
  const assets = await api("/api/companies/me/assets", { token: recruiter.accessToken });
  if (!assets.some((asset) => asset.fileName === fileName)) {
    const form = new FormData();
    form.append("file", new Blob([syntheticVerificationPdf()], { type: "application/pdf" }), fileName);
    await api("/api/companies/me/assets?kind=VERIFICATION_DOCUMENT", {
      token: recruiter.accessToken,
      method: "POST",
      form,
      expected: [200],
    });
  }

  if (company.verificationStatus === "UNVERIFIED" && spec.target !== "UNVERIFIED") {
    company = await api("/api/companies/me/verification", {
      token: recruiter.accessToken,
      method: "POST",
    });
  }
  if (spec.target === "NEEDS_ADDITIONAL_DOCUMENTS" && company.verificationStatus === "PENDING") {
    company = await api(`/api/admin/companies/${company.id}/request-documents`, {
      token: admin.accessToken,
      method: "POST",
      body: {
        reason: "QA-PHASE36: bổ sung tài liệu kiểm thử",
        note: "QA-PHASE36-ADMIN-ONLY-NOTE",
      },
    });
  }
  if (spec.target === "VERIFIED" && company.verificationStatus === "PENDING") {
    company = await api(`/api/admin/companies/${company.id}/approve`, {
      token: admin.accessToken,
      method: "POST",
    });
  }

  return { company, fileName };
}

async function completeVerificationQa(companies, admin) {
  for (const item of companies) {
    let history = await apiPages(
      `/api/admin/companies/${item.company.id}/verification-history`, admin.accessToken);
    const hasAction = (action) => history.some((entry) => entry.action === action);
    if (item.key === "pending-reject" && item.company.verificationStatus === "PENDING"
        && !hasAction("REJECTED")) {
      item.company = await api(`/api/admin/companies/${item.company.id}/reject`, {
        token: admin.accessToken,
        method: "POST",
        body: {
          reason: "QA-PHASE36: từ chối hồ sơ kiểm thử",
          note: "QA-PHASE36-REJECTION-ADMIN-ONLY",
        },
      });
    } else if (item.key === "needs-documents") {
      if (item.company.verificationStatus === "NEEDS_ADDITIONAL_DOCUMENTS"
          && !hasAction("RESUBMITTED")) {
        item.company = await api("/api/companies/me/verification/resubmit", {
          token: item.token,
          method: "POST",
        });
      }
      if (item.company.verificationStatus === "PENDING" && !hasAction("APPROVED")) {
        item.company = await api(`/api/admin/companies/${item.company.id}/approve`, {
          token: admin.accessToken,
          method: "POST",
        });
      }
    } else if (item.key === "verified-revoke" && item.company.verificationStatus === "VERIFIED"
        && !hasAction("REVOKED")) {
      item.company = await api(`/api/admin/companies/${item.company.id}/revoke`, {
        token: admin.accessToken,
        method: "POST",
        body: {
          reason: "QA-PHASE36: thu hồi xác minh kiểm thử",
          note: "QA-PHASE36-REVOCATION-ADMIN-ONLY",
        },
      });
    }

    history = await apiPages(
      `/api/admin/companies/${item.company.id}/verification-history`, admin.accessToken);
    const actions = new Set(history.map((entry) => entry.action));
    if (item.key === "pending-reject"
        && (item.company.verificationStatus !== "REJECTED" || !actions.has("REJECTED"))) {
      throw new Error("QA rejection workflow did not reach REJECTED and persist its history.");
    }
    if (item.key === "needs-documents"
        && (item.company.verificationStatus !== "VERIFIED"
        || !["ADDITIONAL_DOCUMENTS_REQUESTED", "RESUBMITTED", "APPROVED"].every((action) => actions.has(action)))) {
      throw new Error("QA additional-documents/resubmission/approval workflow is incomplete.");
    }
    if (item.key === "verified-revoke"
        && (item.company.verificationStatus !== "REJECTED" || !actions.has("REVOKED"))) {
      throw new Error("QA revocation workflow did not reach REJECTED and persist REVOKED history.");
    }
  }
}

async function ensureCandidate(email, index) {
  const candidate = await signIn(email, {
    fullName: `Ứng viên QA ${String(index + 1).padStart(2, "0")}`,
    role: "CANDIDATE",
  });
  const title = `${prefix} CV ${String(index + 1).padStart(2, "0")}`;
  const cvs = await apiPages("/api/cvs", candidate.accessToken);
  let cv = cvs.find((item) => item.title === title);
  if (!cv) {
    cv = await api("/api/cvs", {
      token: candidate.accessToken,
      method: "POST",
      expected: [201],
      body: {
        title,
        structuredContent: {
          fullName: `Ứng viên QA ${String(index + 1).padStart(2, "0")}`,
          email,
          summary: "Hồ sơ tổng hợp dùng riêng cho kiểm thử nghiệp vụ.",
          projects: [{ name: "Dự án kiểm thử", description: "Dữ liệu giả, không đại diện cho người thật." }],
        },
        skills: [],
        totalExperienceMonths: 12,
        projectCount: 1,
      },
    });
  }
  return { candidate, cv };
}

async function advanceToInterviewing(applicationId, recruiterToken) {
  const detail = await api(`/api/recruiter/applications/${applicationId}/detail`, { token: recruiterToken });
  let stage = detail.application?.recruitmentStage || "APPLIED";
  const path = ["SCREENING", "SHORTLISTED", "INTERVIEWING"];
  const currentIndex = path.indexOf(stage);
  if (stage === "APPLIED") {
    for (const target of path) {
      const updated = await api(`/api/recruiter/applications/${applicationId}/stage`, {
        token: recruiterToken,
        method: "PATCH",
        body: { stage: target, reason: `${prefix}: QA setup` },
      });
      stage = updated.recruitmentStage;
    }
  } else if (currentIndex >= 0 && stage !== "INTERVIEWING") {
    for (const target of path.slice(currentIndex + 1)) {
      const updated = await api(`/api/recruiter/applications/${applicationId}/stage`, {
        token: recruiterToken,
        method: "PATCH",
        body: { stage: target, reason: `${prefix}: QA setup` },
      });
      stage = updated.recruitmentStage;
    }
  }
  return stage;
}

async function ensureApplication(candidate, cv, job, recruiterToken) {
  const existing = await apiPages("/api/candidates/me/applications", candidate.accessToken);
  let application = existing.find((item) => item.jobId === job.id);
  if (!application) {
    application = await api(`/api/jobs/${job.id}/apply`, {
      token: candidate.accessToken,
      method: "POST",
      expected: [201],
      body: { cvId: cv.id, coverLetter: `${prefix}: hồ sơ tổng hợp dùng cho kiểm thử.` },
    });
  }
  const detail = await api(`/api/recruiter/applications/${application.id}/detail`, { token: recruiterToken });
  return { application: detail.application, candidate };
}

async function ensureOffer(applicationId, recruiterToken, sendAndHire, createIfMissing) {
  let offers = await apiPages(`/api/recruiter/applications/${applicationId}/offers`, recruiterToken);
  let offer = offers[0];
  if (!offer) {
    if (!createIfMissing) return null;
    offer = await api(`/api/recruiter/applications/${applicationId}/offers`, {
      token: recruiterToken,
      method: "POST",
      expected: [201],
      body: {
        salaryAmount: 28_000_000,
        currency: "VND",
        employmentType: "FULL_TIME",
        employmentStartDate: new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10),
        expiresAt: new Date(Date.now() + 14 * 86_400_000).toISOString(),
        terms: `${prefix}: điều khoản giả lập.`,
      },
    });
  }
  if (["WITHDRAWN", "DECLINED", "EXPIRED", "FAILED", "SENDING"].includes(offer.status)) return offer;
  if (!sendAndHire && offer.status === "DRAFT" && offer.terms !== `${prefix}: điều khoản đã cập nhật.`) {
    offer = await api(`/api/recruiter/applications/${applicationId}/offers/${offer.id}`, {
      token: recruiterToken,
      method: "PUT",
      body: {
        salaryAmount: 29_000_000,
        currency: "VND",
        employmentType: "FULL_TIME",
        employmentStartDate: new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10),
        expiresAt: new Date(Date.now() + 14 * 86_400_000).toISOString(),
        terms: `${prefix}: điều khoản đã cập nhật.`,
      },
    });
  }
  if (!sendAndHire) return offer;
  if (offer.status === "DRAFT") {
    offer = await api(`/api/recruiter/applications/${applicationId}/offers/${offer.id}/send`, {
      token: recruiterToken,
      method: "POST",
    });
  }
  if (offer.status === "SENT") {
    offer = await api(`/api/recruiter/applications/${applicationId}/offers/${offer.id}/response`, {
      token: recruiterToken,
      method: "POST",
      body: {
        response: "ACCEPTED",
        source: "EMAIL",
        evidenceReference: `${prefix}-email-${offer.id}`,
        confirmationNote: "Ứng viên QA xác nhận nhận việc qua thư giả lập.",
      },
    });
  }
  if (offer.status === "ACCEPTED" && !offer.hireConfirmedAt) {
    offer = await api(`/api/recruiter/applications/${applicationId}/offers/${offer.id}/confirm-hire`, {
      token: recruiterToken,
      method: "POST",
      body: {
        employmentStartDate: new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10),
        confirmationSource: "EMAIL",
        evidenceReference: `${prefix}-hire-${offer.id}`,
        confirmationNote: "Xác nhận QA giả lập, không phải giao dịch tuyển dụng thật.",
      },
    });
  }
  return offer;
}

async function createOffer(applicationId, recruiterToken, terms, salaryAmount) {
  return api(`/api/recruiter/applications/${applicationId}/offers`, {
    token: recruiterToken,
    method: "POST",
    expected: [201],
    body: {
      salaryAmount,
      currency: "VND",
      employmentType: "FULL_TIME",
      employmentStartDate: new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10),
      expiresAt: new Date(Date.now() + 30 * 86_400_000).toISOString(),
      terms,
    },
  });
}

async function ensureWithdrawalReplacementAndHire(
  applicationId, candidate, recruiter, otherRecruiterToken, jobId) {
  const reason = `${prefix}: approved QA withdrawal`;
  const initialTerms = `${prefix}: offer to withdraw`;
  const replacementTerms = `${prefix}: replacement offer`;
  const noteMarker = `${prefix}-withdrawal-preserve-note`;
  const evaluationMarker = `${prefix}-withdrawal-preserve-evaluation`;
  const recruiterToken = recruiter.token;

  let notes = await apiPages(`/api/recruiter/applications/${applicationId}/notes`, recruiterToken);
  if (!notes.some((item) => item.body === noteMarker)) {
    await api(`/api/recruiter/applications/${applicationId}/notes`, {
      token: recruiterToken,
      method: "POST",
      expected: [201],
      body: { body: noteMarker },
    });
  }
  let evaluations = await apiPages(
    `/api/recruiter/applications/${applicationId}/evaluations`, recruiterToken);
  if (!evaluations.some((item) => item.notes === evaluationMarker)) {
    await api(`/api/recruiter/applications/${applicationId}/evaluations`, {
      token: recruiterToken,
      method: "POST",
      expected: [201],
      body: {
        rating: 4,
        recommendation: "YES",
        strengths: "QA-only synthetic assessment",
        concerns: null,
        notes: evaluationMarker,
      },
    });
  }

  let detail = await api(`/api/recruiter/applications/${applicationId}/detail`, {
    token: recruiterToken,
  });
  if (detail.application?.recruitmentStage === "APPLIED") {
    await advanceToInterviewing(applicationId, recruiterToken);
    detail = await api(`/api/recruiter/applications/${applicationId}/detail`, {
      token: recruiterToken,
    });
  }
  let interviews = await apiPages(
    `/api/recruiter/applications/${applicationId}/interviews`, recruiterToken);
  const interviewCountBefore = interviews.length;
  let offers = await apiPages(`/api/recruiter/applications/${applicationId}/offers`, recruiterToken);
  let original = offers.find((item) => item.terms === initialTerms);
  let replacement = offers.find((item) => item.terms === replacementTerms);
  if (original?.status === "WITHDRAWN"
      && replacement?.status === "ACCEPTED"
      && replacement.hireConfirmedAt
      && detail.application?.recruitmentStage === "HIRED") {
    const acceptedWithdrawal = await request(
      `/api/recruiter/applications/${applicationId}/offers/${replacement.id}/withdraw`,
      {
        token: recruiterToken,
        method: "PATCH",
        body: { reason },
        expected: [409],
      });
    if (acceptedWithdrawal.payload?.code !== "JOB_409_STATE") {
      throw new Error("An accepted Offer on a HIRED application did not reject withdrawal with JOB_409_STATE.");
    }
    return { original, replacement, detail: detail.application, offers };
  }

  if (!original && !replacement && detail.application?.recruitmentStage === "INTERVIEWING") {
    original = await createOffer(applicationId, recruiterToken, initialTerms, 28_000_000);
  }
  if (!original) {
    throw new Error("QA withdrawal Offer was not found and the application is not in a resumable state.");
  }
  if (original.status === "DRAFT") {
    original = await api(
      `/api/recruiter/applications/${applicationId}/offers/${original.id}/send`,
      { token: recruiterToken, method: "POST" });
  }
  let withdrewNow = false;
  if (original.status === "SENT") {
    await request(
      `/api/recruiter/applications/${applicationId}/offers/${original.id}/withdraw`,
      {
        token: otherRecruiterToken,
        method: "PATCH",
        body: { reason: `${prefix}: unauthorized attempt` },
        expected: [403, 404],
      });

    const attempts = await Promise.all([
      request(`/api/recruiter/applications/${applicationId}/offers/${original.id}/withdraw`, {
        token: recruiterToken,
        method: "PATCH",
        body: { reason },
        expected: [200, 409],
      }),
      request(`/api/recruiter/applications/${applicationId}/offers/${original.id}/withdraw`, {
        token: recruiterToken,
        method: "PATCH",
        body: { reason },
        expected: [200, 409],
      }),
    ]);
    const successful = attempts.filter((item) => item.status === 200);
    const rejected = attempts.filter((item) => item.status === 409);
    if (successful.length !== 1 || rejected.length !== 1
        || rejected[0].payload?.code !== "JOB_409_STATE") {
      throw new Error(`Concurrent Offer withdrawal returned unexpected statuses/codes: ${attempts.map((item) =>
        `${item.status}:${item.payload?.code || "no-code"}`).join(",")}.`);
    }
    original = unwrap(successful[0].payload);
    withdrewNow = true;
  }
  if (original.status !== "WITHDRAWN" || original.withdrawalReason !== reason
      || original.withdrawnByUserId !== recruiter.userId || !original.withdrawnAt) {
    throw new Error("Withdrawn QA Offer is missing status or withdrawal audit metadata.");
  }

  detail = await api(`/api/recruiter/applications/${applicationId}/detail`, {
    token: recruiterToken,
  });
  if (detail.application?.status !== "OFFERED"
      || (withdrewNow && detail.application?.recruitmentStage !== "INTERVIEWING")) {
    throw new Error("Offer withdrawal did not restore INTERVIEWING while preserving legacy OFFERED.");
  }
  interviews = await apiPages(
    `/api/recruiter/applications/${applicationId}/interviews`, recruiterToken);
  if (interviews.length !== interviewCountBefore) {
    throw new Error("Offer withdrawal unexpectedly created or removed an interview.");
  }
  notes = await apiPages(`/api/recruiter/applications/${applicationId}/notes`, recruiterToken);
  evaluations = await apiPages(
    `/api/recruiter/applications/${applicationId}/evaluations`, recruiterToken);
  if (!notes.some((item) => item.body === noteMarker)
      || !evaluations.some((item) => item.notes === evaluationMarker)) {
    throw new Error("Offer withdrawal changed QA internal notes or evaluations.");
  }
  const recruiterHistory = await apiPages(
    `/api/recruiter/applications/${applicationId}/history`, recruiterToken);
  if (!recruiterHistory.some((item) => item.action === "OFFER_WITHDRAWN"
      && item.resourceId === original.id)) {
    throw new Error("Offer withdrawal was not retained in recruiter application history.");
  }
  const candidateHistory = await apiPages(
    `/api/candidates/me/applications/${applicationId}/history`, candidate.accessToken, jobBase);
  if (JSON.stringify(candidateHistory).includes("OFFER_WITHDRAWN")) {
    throw new Error("Candidate history exposed recruiter-only Offer withdrawal state.");
  }
  const candidateApplications = await apiPages("/api/candidates/me/applications", candidate.accessToken);
  if (candidateApplications.find((item) => item.id === applicationId)?.status !== "OFFERED") {
    throw new Error("Candidate legacy status changed after Offer withdrawal.");
  }

  offers = await apiPages(`/api/recruiter/applications/${applicationId}/offers`, recruiterToken);
  replacement = offers.find((item) => item.terms === replacementTerms);
  if (!replacement) {
    replacement = await createOffer(applicationId, recruiterToken, replacementTerms, 30_000_000);
  }
  if (replacement.status === "DRAFT") {
    replacement = await api(
      `/api/recruiter/applications/${applicationId}/offers/${replacement.id}/send`,
      { token: recruiterToken, method: "POST" });
  }
  if (replacement.status === "SENT") {
    replacement = await api(
      `/api/recruiter/applications/${applicationId}/offers/${replacement.id}/response`,
      {
        token: recruiterToken,
        method: "POST",
        body: {
          response: "ACCEPTED",
          source: "EMAIL",
          evidenceReference: `${prefix}-replacement-email-${replacement.id}`,
          confirmationNote: "QA-only synthetic acceptance evidence.",
        },
      });
  }
  if (replacement.status === "ACCEPTED" && !replacement.hireConfirmedAt) {
    replacement = await api(
      `/api/recruiter/applications/${applicationId}/offers/${replacement.id}/confirm-hire`,
      {
        token: recruiterToken,
        method: "POST",
        body: {
          employmentStartDate: new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10),
          confirmationSource: "EMAIL",
          evidenceReference: `${prefix}-replacement-hire-${replacement.id}`,
          confirmationNote: "QA-only synthetic hire confirmation.",
        },
      });
  }
  if (replacement.status !== "ACCEPTED" || !replacement.hireConfirmedAt) {
    throw new Error("Replacement Offer did not reach confirmed HIRED state.");
  }
  const acceptedWithdrawal = await request(
    `/api/recruiter/applications/${applicationId}/offers/${replacement.id}/withdraw`,
    {
      token: recruiterToken,
      method: "PATCH",
      body: { reason },
      expected: [409],
    });
  if (acceptedWithdrawal.payload?.code !== "JOB_409_STATE") {
    throw new Error("An accepted Offer on a HIRED application did not reject withdrawal with JOB_409_STATE.");
  }

  const finalDetail = await api(`/api/recruiter/applications/${applicationId}/detail`, {
    token: recruiterToken,
  });
  const finalCandidateApplications = await apiPages(
    "/api/candidates/me/applications", candidate.accessToken);
  offers = await apiPages(`/api/recruiter/applications/${applicationId}/offers`, recruiterToken);
  const withdrawalHistory = await apiPages(
    `/api/recruiter/applications/${applicationId}/history`, recruiterToken);
  if (finalDetail.application?.recruitmentStage !== "HIRED"
      || finalDetail.application?.status !== "OFFERED"
      || finalCandidateApplications.find((item) => item.id === applicationId)?.status !== "OFFERED"
      || !offers.some((item) => item.id === original.id && item.status === "WITHDRAWN")
      || !offers.some((item) => item.id === replacement.id && item.status === "ACCEPTED")
      || withdrawalHistory.filter((item) => item.action === "OFFER_WITHDRAWN").length !== 1) {
    throw new Error("Replacement Offer, legacy Candidate status, or retained Offer history is inconsistent.");
  }
  return { original, replacement, detail: finalDetail.application, offers };
}

try {
  const admin = await signIn(env.ADMIN_EMAIL, null, env.ADMIN_PASSWORD);
  const companies = [];
  for (const [index, spec] of verificationCompanies.entries()) {
    const email = `${prefix}-${spec.key}@tvn.example.test`;
    const recruiter = await signIn(email, {
      fullName: `Nhà tuyển dụng QA ${spec.key}`,
      role: "RECRUITER",
    });
    const fixture = await ensureCompany(admin, recruiter, spec, index);
    companies.push({
      ...spec,
      email,
      token: recruiter.accessToken,
      userId: recruiter.user.id,
      ...fixture,
    });
  }
  await completeVerificationQa(companies, admin);

  const atsCompany = companies.find((item) => item.key === "ats-verified");
  if (atsCompany.company.verificationStatus !== "VERIFIED") {
    throw new Error("ATS fixture requires the dedicated QA company to be VERIFIED.");
  }

  const jobTitle = `${prefix}: Backend Engineer`;
  const sourceUrl = `https://${prefix}.example.test/jobs/backend-engineer`;
  const jobs = await apiPages("/api/recruiter/jobs", atsCompany.token);
  let job = jobs.find((item) => item.sourceUrl === sourceUrl);
  if (!job) {
    job = await api("/api/jobs", {
      token: atsCompany.token,
      method: "POST",
      expected: [201],
      body: {
        title: jobTitle,
        description: `${prefix}: công việc giả lập chỉ dành cho kiểm thử tuyển dụng.`,
        requirements: "Dữ liệu QA; không mô tả một vị trí tuyển dụng thật.",
        benefits: "Không áp dụng; tin kiểm thử.",
        level: "JUNIOR",
        workType: "FULL_TIME",
        location: "Địa điểm QA",
        salaryMin: 20_000_000,
        salaryMax: 30_000_000,
        salaryNegotiable: false,
        minEducation: "COLLEGE",
        minExperienceMonths: 0,
        sourceUrl,
        expiresAt: new Date(Date.now() + 90 * 86_400_000).toISOString(),
        skills: [],
      },
    });
  }
  if (["CLOSED", "HIDDEN"].includes(job.status)) {
    job = await api(`/api/jobs/${job.id}/reopen`, { token: atsCompany.token, method: "PATCH" });
  }
  if (job.status === "DRAFT") {
    job = await api(`/api/jobs/${job.id}/submit`, { token: atsCompany.token, method: "PATCH" });
  }
  if (job.status === "PENDING_REVIEW") {
    job = await api(`/api/admin/jobs/${job.id}/moderation`, {
      token: admin.accessToken,
      method: "PATCH",
      body: { status: "PUBLISHED" },
    });
  }
  if (job.status !== "PUBLISHED") {
    throw new Error(`QA job is not published (${job.status}); refusing to reopen or overwrite it.`);
  }

  const publicSearch = await api(`/api/jobs?keyword=${encodeURIComponent(prefix)}&page=0&size=20`);
  const publicJob = await api(`/api/jobs/${job.slug}`);
  const publicCompanies = await api(
    `/api/companies/public?keyword=${encodeURIComponent(atsCompany.company.name)}&page=0&size=20`);
  const publicCompany = await api(
    `/api/companies/public/${atsCompany.company.id}?page=0&size=20`);
  if (!publicSearch.content?.some((item) => item.id === job.id)
      || publicJob.id !== job.id
      || !publicCompanies.content?.some((item) => item.id === atsCompany.company.id)
      || publicCompany.company?.id !== atsCompany.company.id
      || !publicCompany.jobs?.content?.some((item) => item.id === job.id)) {
    throw new Error("Candidate public job/company discovery did not return the QA-published records.");
  }

  const candidates = [];
  for (let index = 0; index < candidateEmails.length; index++) {
    const data = await ensureCandidate(candidateEmails[index], index);
    candidates.push(data);
  }
  const candidateProfile = await api("/api/candidates/me", {
    token: candidates[0].candidate.accessToken,
  });
  if (!candidateProfile.userId || candidateProfile.userId !== candidates[0].candidate.user.id) {
    throw new Error("Candidate profile endpoint did not return the authenticated Candidate profile.");
  }
  const initiallySaved = await api(`/api/saved-jobs/${job.id}`, {
    token: candidates[0].candidate.accessToken,
  });
  if (initiallySaved !== false) throw new Error("QA job unexpectedly starts in the Candidate's saved list.");
  await api(`/api/saved-jobs/${job.id}`, {
    token: candidates[0].candidate.accessToken,
    method: "PUT",
    expected: [204],
  });
  const savedJobs = await api("/api/saved-jobs?page=0&size=20", {
    token: candidates[0].candidate.accessToken,
  });
  if (!savedJobs.content?.some((item) => item.id === job.id)
      || !(await api(`/api/saved-jobs/${job.id}`, {
        token: candidates[0].candidate.accessToken,
      }))) {
    throw new Error("Candidate save-job flow did not persist its own saved relation.");
  }
  await api(`/api/saved-jobs/${job.id}`, {
    token: candidates[0].candidate.accessToken,
    method: "DELETE",
    expected: [204],
  });
  if (await api(`/api/saved-jobs/${job.id}`, {
    token: candidates[0].candidate.accessToken,
  })) {
    throw new Error("Candidate unsave flow did not remove the saved relation.");
  }

  const applications = [];
  for (const item of candidates.slice(0, 5)) {
    applications.push(await ensureApplication(item.candidate, item.cv, job, atsCompany.token));
  }
  const ownApplicationHistory = await apiPages(
    `/api/candidates/me/applications/${applications[0].application.id}/history`,
    candidates[0].candidate.accessToken,
    jobBase);
  if (!ownApplicationHistory.some((item) => item.toStatus === "PENDING")) {
    throw new Error("Candidate's own application status history is missing the APPLIED event.");
  }
  await request(
    `/api/candidates/me/applications/${applications[0].application.id}/history`,
    { token: candidates[1].candidate.accessToken, expected: [404], baseUrl: jobBase });
  await request(`/api/cvs/${candidates[0].cv.id}`, {
    token: candidates[1].candidate.accessToken,
    expected: [403, 404],
  });

  const noteMarker = `${prefix}-private-note`;
  const notes = await apiPages(`/api/recruiter/applications/${applications[0].application.id}/notes`, atsCompany.token);
  if (!notes.some((note) => note.body === noteMarker)) {
    await api(`/api/recruiter/applications/${applications[0].application.id}/notes`, {
      token: atsCompany.token,
      method: "POST",
      expected: [201],
      body: { body: noteMarker },
    });
  }
  const evaluations = await apiPages(
    `/api/recruiter/applications/${applications[0].application.id}/evaluations`, atsCompany.token);
  if (!evaluations.some((item) => item.notes === `${prefix}-evaluation`)) {
    await api(`/api/recruiter/applications/${applications[0].application.id}/evaluations`, {
      token: atsCompany.token,
      method: "POST",
      expected: [201],
      body: {
        rating: 4,
        recommendation: "YES",
        strengths: "QA fixture only",
        concerns: null,
        notes: `${prefix}-evaluation`,
      },
    });
  }

  const tenantCheck = await request(
    `/api/recruiter/applications/${applications[0].application.id}/detail`,
    { token: companies[0].token, expected: [403, 404] });
  const candidateApplications = await apiPages("/api/candidates/me/applications", candidates[0].candidate.accessToken);
  const candidatePayload = JSON.stringify(candidateApplications);
  if (candidatePayload.includes(noteMarker) || candidatePayload.includes(`${prefix}-evaluation`)) {
    throw new Error("Recruiter-private notes/evaluations were present in the Candidate response.");
  }
  const duplicateApply = await request(`/api/jobs/${job.id}/apply`, {
    token: candidates[0].candidate.accessToken,
    method: "POST",
    body: { cvId: candidates[0].cv.id, coverLetter: `${prefix}: duplicate request check.` },
    expected: [409],
  });
  const candidateSixApplications = await apiPages(
    "/api/candidates/me/applications", candidates[5].candidate.accessToken);
  let doubleSubmitOutcome = "ALREADY_VERIFIED";
  if (!candidateSixApplications.some((item) => item.jobId === job.id)) {
    const doubleSubmit = await Promise.all([
      request(`/api/jobs/${job.id}/apply`, {
        token: candidates[5].candidate.accessToken,
        method: "POST",
        body: { cvId: candidates[5].cv.id, coverLetter: `${prefix}: double submit A.` },
        expected: [201, 409],
      }),
      request(`/api/jobs/${job.id}/apply`, {
        token: candidates[5].candidate.accessToken,
        method: "POST",
        body: { cvId: candidates[5].cv.id, coverLetter: `${prefix}: double submit B.` },
        expected: [201, 409],
      }),
    ]);
    const successes = doubleSubmit.filter((item) => item.status === 201);
    const duplicates = doubleSubmit.filter((item) => item.status === 409);
    if (successes.length !== 1 || duplicates.length !== 1
        || duplicates[0].payload?.code !== "JOB_409_DUPLICATE_APPLY") {
      throw new Error(`Concurrent application returned unexpected statuses/codes: ${doubleSubmit.map((item) =>
        `${item.status}:${item.payload?.code || "no-code"}`).join(",")}.`);
    }
    doubleSubmitOutcome = "PASS";
  }

  const interviewApplication = applications[1].application;
  const interviewStage = await advanceToInterviewing(interviewApplication.id, atsCompany.token);
  let interviews = await apiPages(
    `/api/recruiter/applications/${interviewApplication.id}/interviews`, atsCompany.token);
  let interview = interviews[0];
  let rescheduleOutcome = "NOT_AVAILABLE";
  if (!interview && interviewStage === "INTERVIEWING") {
    interview = await api(`/api/recruiter/applications/${interviewApplication.id}/interviews`, {
      token: atsCompany.token,
      method: "POST",
      expected: [201],
      body: {
        roundName: "QA technical round",
        scheduledAt: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
        timeZone: "Asia/Ho_Chi_Minh",
        durationMinutes: 60,
        meetingUrl: "https://meet.example.test/qa-phase36",
        location: null,
        internalNotes: `${prefix}: internal interview note.`,
      },
    });
  }
  if (interview?.status === "SCHEDULED" && interview.updatedAt) {
    const appHistoryBefore = await apiPages(
      `/api/recruiter/applications/${interviewApplication.id}/history`, atsCompany.token);
    const rescheduleMarker = `${prefix}: concurrent reschedule check.`;
    const alreadyExercised = appHistoryBefore.some(
      (item) => item.action === "INTERVIEW_RESCHEDULED" && item.reason === rescheduleMarker);
    if (alreadyExercised) {
      rescheduleOutcome = "ALREADY_VERIFIED";
    } else {
    const now = Date.now();
    const rescheduleBody = (days, expectedUpdatedAt) => ({
      scheduledAt: new Date(now + days * 86_400_000).toISOString(),
      timeZone: "Asia/Ho_Chi_Minh",
      durationMinutes: 60,
      meetingUrl: "https://meet.example.test/qa-phase36-rescheduled",
      location: null,
      expectedUpdatedAt,
      reason: rescheduleMarker,
    });
    const race = (updatedAt) => Promise.all([
      request(`/api/recruiter/interviews/${interview.id}/reschedule`, {
        token: atsCompany.token,
        method: "PATCH",
        body: rescheduleBody(3, updatedAt),
        expected: [200, 409],
      }),
      request(`/api/recruiter/interviews/${interview.id}/reschedule`, {
        token: atsCompany.token,
        method: "PATCH",
        body: rescheduleBody(4, updatedAt),
        expected: [200, 409],
      }),
    ]);
    let attempts = await race(interview.updatedAt);
    if (attempts.filter((item) => item.status === 200).length !== 1
        || attempts.filter((item) => item.status === 409).length !== 1) {
      const currentInterviews = await apiPages(
        `/api/recruiter/applications/${interviewApplication.id}/interviews`, atsCompany.token);
      const current = currentInterviews.find((item) => item.id === interview.id);
      if (attempts.every((item) => item.status === 409)
          && current?.updatedAt && current.updatedAt !== interview.updatedAt) {
        attempts = await race(current.updatedAt);
      }
      if (attempts.filter((item) => item.status === 200).length !== 1
          || attempts.filter((item) => item.status === 409).length !== 1) {
        throw new Error(`Concurrent reschedule returned unexpected HTTP statuses: ${attempts.map((item) => item.status).join(",")}.`);
      }
    }
    if (attempts.find((item) => item.status === 409).payload?.code !== "JOB_409") {
      throw new Error("Stale reschedule did not return the documented JOB_409 conflict code.");
    }
    const appHistoryAfter = await apiPages(
      `/api/recruiter/applications/${interviewApplication.id}/history`, atsCompany.token);
    const historyDelta = appHistoryAfter.filter((item) => item.action === "INTERVIEW_RESCHEDULED").length
      - appHistoryBefore.filter((item) => item.action === "INTERVIEW_RESCHEDULED").length;
    if (historyDelta !== 1) throw new Error("Concurrent reschedule wrote an unexpected number of history events.");
    rescheduleOutcome = "PASS";
    }
  } else if (interview?.status === "COMPLETED") {
    rescheduleOutcome = "ALREADY_VERIFIED";
  }
  let interviewFeedbackOutcome = "BLOCKED_BY_FUTURE_SCHEDULE";
  if (interview) {
    interviews = await apiPages(
      `/api/recruiter/applications/${interviewApplication.id}/interviews`, atsCompany.token);
    interview = interviews.find((item) => item.id === interview.id);
    if (interview?.status === "SCHEDULED") {
      const completion = await request(`/api/recruiter/interviews/${interview.id}/complete`, {
        token: atsCompany.token,
        method: "PATCH",
        body: { reason: `${prefix}: premature completion guard check.` },
        expected: [409],
      });
      if (completion.payload?.code !== "JOB_409_STATE") {
        throw new Error("Completing a future QA interview did not return JOB_409_STATE.");
      }
    } else if (interview?.status === "COMPLETED") {
      const feedbackMarker = `${prefix}: interview feedback`;
      let interviewFeedback = await api(
        `/api/recruiter/interviews/${interview.id}/feedback`, atsCompany.token);
      if (!interviewFeedback.some((item) => item.notes === feedbackMarker)) {
        await api(`/api/recruiter/interviews/${interview.id}/feedback`, {
          token: atsCompany.token,
          method: "POST",
          expected: [201],
          body: {
            rating: 4,
            recommendation: "YES",
            strengths: "Synthetic QA interview feedback.",
            concerns: null,
            notes: feedbackMarker,
          },
        });
        interviewFeedback = await api(
          `/api/recruiter/interviews/${interview.id}/feedback`, atsCompany.token);
      }
      if (!interviewFeedback.some((item) => item.notes === feedbackMarker)) {
        throw new Error("QA interview feedback was not persisted.");
      }
      const candidateAfterInterview = await apiPages(
        "/api/candidates/me/applications", candidates[1].candidate.accessToken);
      if (JSON.stringify(candidateAfterInterview).includes(feedbackMarker)) {
        throw new Error("Recruiter interview feedback leaked into the Candidate response.");
      }
      interviewFeedbackOutcome = "PASS";
    }
  }

  const draftApplication = applications[2].application;
  const draftStage = await advanceToInterviewing(draftApplication.id, atsCompany.token);
  const draftOffer = ["INTERVIEWING", "OFFERED"].includes(draftStage)
    ? await ensureOffer(
        draftApplication.id, atsCompany.token, false, draftStage === "INTERVIEWING")
    : null;

  const hireApplication = applications[3].application;
  const hireStage = await advanceToInterviewing(hireApplication.id, atsCompany.token);
  const hiredOffer = ["INTERVIEWING", "OFFERED", "OFFER_ACCEPTED", "HIRED"].includes(hireStage)
    ? await ensureOffer(
        hireApplication.id, atsCompany.token, true, hireStage === "INTERVIEWING")
    : null;
  const candidateApplicationsAfterHire = await apiPages(
    "/api/candidates/me/applications", candidates[3].candidate.accessToken);
  const legacyHireStatus = candidateApplicationsAfterHire.find((item) => item.id === hireApplication.id)?.status;
  if (hiredOffer?.status === "ACCEPTED" && hiredOffer.hireConfirmedAt && legacyHireStatus !== "OFFERED") {
    throw new Error(`Candidate legacy status compatibility failed (${legacyHireStatus || "missing"}).`);
  }

  const withdrawalApplication = applications[4].application;
  await advanceToInterviewing(withdrawalApplication.id, atsCompany.token);
  const withdrawalLifecycle = await ensureWithdrawalReplacementAndHire(
    withdrawalApplication.id,
    candidates[4].candidate,
    { token: atsCompany.token, userId: atsCompany.userId },
    companies[0].token,
    job.id);

  const history = await apiPages(`/api/recruiter/applications/${hireApplication.id}/history`, atsCompany.token);
  const dashboard = await api("/api/recruiter/dashboard", { token: atsCompany.token });
  if (hireStage === "INTERVIEWING" && hiredOffer?.hireConfirmedAt
      && !history.some((item) => item.action === "HIRED_CONFIRMED")) {
    throw new Error("HIRED_CONFIRMED was not persisted in application history.");
  }
  if (hiredOffer?.hireConfirmedAt && withdrawalLifecycle.replacement.hireConfirmedAt
      && Number(dashboard.applications?.hired || 0) !== 2) {
    throw new Error(`Recruiter Dashboard hire count was not exactly two QA applications (${dashboard.applications?.hired}).`);
  }
  const atsApplications = await apiPages(`/api/recruiter/jobs/${job.id}/applications`, atsCompany.token);
  if (atsApplications.filter((item) => item.recruitmentStage === "HIRED").length !== 2) {
    throw new Error("ATS application list did not show exactly the two confirmed QA hires.");
  }
  const offerSummary = await api(`/api/recruiter/offers/summary?jobId=${job.id}`, {
    token: atsCompany.token,
  });
  if (offerSummary.countsByStatus?.WITHDRAWN !== 1
      || offerSummary.countsByStatus?.ACCEPTED !== 2
      || offerSummary.total !== 4) {
    throw new Error("Offer Summary did not count the original withdrawn and replacement/accepted offers exactly once.");
  }

  const closedJob = await api(`/api/jobs/${job.id}/close`, {
    token: atsCompany.token,
    method: "PATCH",
  });
  if (closedJob.status !== "CLOSED") throw new Error("Recruiter could not close the QA job.");
  await request(`/api/jobs/${job.slug}`, { expected: [404] });
  const closedApply = await request(`/api/jobs/${job.id}/apply`, {
    token: candidates[5].candidate.accessToken,
    method: "POST",
    body: { cvId: candidates[5].cv.id, coverLetter: `${prefix}: closed job check.` },
    expected: [422],
  });
  if (closedApply.payload?.code !== "JOB_422_JOB_CLOSED") {
    throw new Error("Closed-job application did not return JOB_422_JOB_CLOSED.");
  }
  const reopenedJob = await api(`/api/jobs/${job.id}/reopen`, {
    token: atsCompany.token,
    method: "PATCH",
  });
  if (reopenedJob.status !== "PENDING_REVIEW") {
    throw new Error("Recruiter reopening did not return the QA job to PENDING_REVIEW.");
  }
  await api(`/api/admin/jobs/${job.id}/moderation`, {
    token: admin.accessToken,
    method: "PATCH",
    body: { status: "PUBLISHED" },
  });
  const hiddenJob = await api(`/api/admin/jobs/${job.id}/moderation`, {
    token: admin.accessToken,
    method: "PATCH",
    body: { status: "HIDDEN", rejectionReason: `${prefix}: Admin moderation privacy check.` },
  });
  if (hiddenJob.status !== "HIDDEN") throw new Error("Admin moderation did not hide the QA job.");
  await request(`/api/jobs/${job.slug}`, { expected: [404] });
  const hiddenCompanyDetail = await request(`/api/companies/public/${atsCompany.company.id}?page=0&size=20`, {
    expected: [200, 404],
  });
  const publicCompanyAfterModeration = unwrap(hiddenCompanyDetail.payload);
  if (hiddenCompanyDetail.status === 200
      && publicCompanyAfterModeration.jobs?.content?.some((item) => item.id === job.id)) {
    throw new Error("Public company detail exposed the Admin-hidden QA job.");
  }
  const hiddenApply = await request(`/api/jobs/${job.id}/apply`, {
    token: candidates[5].candidate.accessToken,
    method: "POST",
    body: { cvId: candidates[5].cv.id, coverLetter: `${prefix}: hidden job check.` },
    expected: [422],
  });
  if (hiddenApply.payload?.code !== "JOB_422_JOB_CLOSED") {
    throw new Error("Hidden-job application did not return the non-open-job error.");
  }
  const adminSummary = await api("/api/admin/dashboard/summary", {
    token: admin.accessToken,
  });
  if (adminSummary.status !== "PARTIAL"
      || !adminSummary.jobs
      || adminSummary.jobs.hiddenJobs < 1
      || adminSummary.applications < 5
      || !adminSummary.unavailableMetrics.includes("aiUsage")) {
    throw new Error("Admin dashboard summary did not report QA job/application aggregates and unavailable metrics.");
  }

  const unverifiedAssets = await api("/api/companies/me/assets", { token: companies[0].token });
  const unverifiedDocument = unverifiedAssets.find((asset) => asset.fileName === companies[0].fileName);
  let privateDocumentCheck = "NOT_AVAILABLE";
  if (unverifiedDocument) {
    const response = await fetch(
      `${base}/api/companies/me/assets/${unverifiedDocument.id}/content`,
      { headers: { Authorization: `Bearer ${companies[1].token}` }, signal: AbortSignal.timeout(30_000) });
    privateDocumentCheck = String(response.status);
    await response.body?.cancel();
    if (![403, 404].includes(response.status)) {
      throw new Error(`Cross-company QA document access unexpectedly returned ${response.status}.`);
    }
  }

  for (const [companyIndex, marker] of [
    [2, "QA-PHASE36-REJECTION-ADMIN-ONLY"],
    [3, "QA-PHASE36-ADMIN-ONLY-NOTE"],
    [4, "QA-PHASE36-REVOCATION-ADMIN-ONLY"],
  ]) {
    const verificationHistory = await api(
      `/api/companies/me/verification-history?page=0&size=50`,
      { token: companies[companyIndex].token });
    if (JSON.stringify(verificationHistory).includes(marker)) {
      throw new Error("Admin-only verification note leaked into recruiter history.");
    }
  }

  console.log("QA fixture ready; synthetic-only records were created or reused.");
  console.log(`QA target: ${base}`);
  console.log(`Verification accounts: ${verificationCompanies.map((item) => `${prefix}-${item.key}@tvn.example.test`).join(", ")}`);
  console.log(`Candidate accounts: ${candidateEmails.join(", ")}`);
  console.log(`ATS recruiter: ${prefix}-ats-verified@tvn.example.test`);
  console.log(`Job ID: ${job.id}; application IDs: ${applications.map((item) => item.application.id).join(", ")}`);
  console.log(`Interview ID: ${interview?.id ?? "not-created"}; draft offer ID: ${draftOffer?.id ?? "not-created"}; hired offer ID: ${hiredOffer?.id ?? "not-created"}`);
  console.log(`Private note/evaluation hidden from Candidate; duplicate application HTTP ${duplicateApply.status}; foreign application HTTP ${tenantCheck.status}; private document HTTP ${privateDocumentCheck}.`);
  console.log(`Concurrent double-submit Candidate6: ${doubleSubmitOutcome}.`);
  console.log(`Recruiter dashboard mode: ${dashboard.pipelineMode}; legacy status after confirmed hire: ${legacyHireStatus ?? "unchanged/not-hired"}.`);
  console.log(`Offer withdrawal/replacement: original=${withdrawalLifecycle.original.status}, replacement=${withdrawalLifecycle.replacement.status}, retained history and metadata; offers in summary=${offerSummary.total}.`);
  console.log(`Public discovery/save flow passed; closed apply HTTP ${closedApply.status}; hidden apply HTTP ${hiddenApply.status}; hidden job is absent from public company detail.`);
  console.log(`Admin summary: ${adminSummary.status}, hidden jobs=${adminSummary.jobs.hiddenJobs}, applications=${adminSummary.applications}; unsupported metrics remain explicit.`);
  console.log(`Verification E2E: reject=${companies.find((item) => item.key === "pending-reject").company.verificationStatus}, resubmit/approve=${companies.find((item) => item.key === "needs-documents").company.verificationStatus}, revoke=${companies.find((item) => item.key === "verified-revoke").company.verificationStatus}; reschedule concurrency=${rescheduleOutcome}.`);
  console.log(`Interview completion/feedback: ${interviewFeedbackOutcome}.`);
  console.log("Login password is read from QA_FIXTURE_PASSWORD or DEMO_SEED_PASSWORD in local .env; no password is printed.");
  console.log("Offer email, if newly sent, is restricted to the configured local Mailpit service.");
} finally {
  for (const refreshToken of sessions) {
    await api("/api/auth/logout", {
      method: "POST",
      body: { refreshToken },
      expected: [204],
    });
  }
}
