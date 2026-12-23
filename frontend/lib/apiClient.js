// =====================================================================
//  API CLIENT – cầu nối gọi thật sang job-recruitment-service (8083)
//  và subscription-service (8085) qua Next.js rewrites (/api/**).
//  Bật bằng biến môi trường NEXT_PUBLIC_API_MODE=real trong .env.local.
// =====================================================================

/**
 * Gọi API backend chuẩn hóa theo phong bì ApiResponse<T>.
 * Tự động gắn header X-User-Id và X-User-Role theo phiên đăng nhập hiện tại
 * (khớp chuẩn Gateway-Offloaded Authentication của backend).
 */
export async function apiRequest(path, { method = "GET", body, session, idempotencyKey, signal, onFeedback } = {}) {
  const headers = { Accept: onFeedback ? "application/x-ndjson" : "application/json" };
  const form = body instanceof FormData;
  if (body !== undefined && !form) {
    headers["Content-Type"] = "application/json";
  }
  if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
  if (session?.accessToken) {
    headers.Authorization = `Bearer ${session.accessToken}`;
  } else if (session?.id && session?.role) {
    headers["X-User-Id"] = String(session.id);
    headers["X-User-Role"] = String(session.role);
  }

  const res = await fetch(path, {
    method,
    headers,
    body: form ? body : body !== undefined ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal,
  });

  if (res.ok && onFeedback && res.headers.get("content-type")?.includes("application/x-ndjson")) {
    return readInterviewStream(res.body, onFeedback);
  }

  let payload = null;
  try {
    payload = await res.json();
  } catch {
    // Response không phải JSON (ví dụ backend chưa chạy -> Next.js trả 500 HTML)
  }

  if (!res.ok || (payload && payload.success === false)) {
    const err = new Error(payload?.message || `Lỗi kết nối máy chủ (HTTP ${res.status})`);
    err.status = res.status;
    err.code = payload?.code || `HTTP_${res.status}`;
    throw err;
  }

  return payload && Object.hasOwn(payload, "data") ? payload.data : payload;
}

async function readInterviewStream(body, onFeedback) {
  if (!body) throw new Error("Máy chủ chưa trả lời phỏng vấn.");
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let pending = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      pending += decoder.decode(value, { stream: true });
      const lines = pending.split("\n");
      pending = lines.pop();
      for (const line of lines) {
        if (!line.trim()) continue;
        const event = JSON.parse(line);
        if (event.type === "feedback") onFeedback(event.text);
        if (event.type === "result") return event.data;
        if (event.type === "error") throw new Error(event.message);
      }
    }
    throw new Error("Kết nối bị gián đoạn khi nhận câu hỏi tiếp theo.");
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

export async function listApiPages(path, options) {
  const first = await apiRequest(`${path}?size=50`, options);
  const jobs = [...(first?.content ?? [])];
  for (let page = 1; page < first?.totalPages; page++) {
    const result = await apiRequest(`${path}?size=50&page=${page}`, options);
    jobs.push(...result.content);
  }
  return jobs;
}

export function listPublishedJobs() {
  return listApiPages("/api/jobs");
}
// ------------------------------- DTO Mappers (Backend -> Frontend Store) -------------------------------

export function mapPlanFromBackend(p, fallbackPlans = []) {
  const fallback = fallbackPlans.find((x) => x.code === p.code);
  return {
    id: p.id,
    code: p.code,
    name: p.name,
    targetRole: p.targetRole,
    priceVnd: p.priceVnd ?? 0,
    durationDays: p.durationDays ?? 0,
    maxMatchResults: p.maxMatchResults ?? 5,
    autoRematchEnabled: !!p.autoRematchEnabled,
    allowPremiumCvTemplates: !!p.allowPremiumCvTemplates,
    monthlyAiInterviews: p.monthlyAiInterviews ?? 0,
    bonusAiCredits: p.bonusAiCredits ?? 0,
    maxCandidateDiscoveryViews: p.maxCandidateDiscoveryViews ?? 0,
    isActive: p.active ?? p.isActive ?? true,
    tagline: fallback?.tagline || p.name,
    features: fallback?.features || [
      `Top ${p.maxMatchResults ?? 0} việc làm phù hợp`,
      `${p.monthlyAiInterviews ?? 0} phiên phỏng vấn AI / tháng`,
      ...(p.maxCandidateDiscoveryViews ? [`${p.maxCandidateDiscoveryViews} lượt xem hồ sơ ứng viên / tháng`] : []),
    ],
  };
}

export function mapJobFromBackend(j) {
  const toLines = (val) => {
    if (Array.isArray(val)) return val;
    if (!val || typeof val !== "string") return [];
    return val.split("\n").map((s) => s.trim()).filter(Boolean);
  };
  return {
    id: j.id,
    companyId: j.companyId,
    companyName: j.companyName || null,
    companyVerificationStatus: j.companyVerificationStatus || null,
    postedBy: j.postedBy,
    title: j.title,
    slug: j.slug,
    level: j.level,
    workType: j.workType,
    location: j.location,
    salaryMin: j.salaryMin,
    salaryMax: j.salaryMax,
    salaryTiers: Array.isArray(j.salaryTiers) ? j.salaryTiers : [],
    salaryNegotiable: !!j.salaryNegotiable,
    minEducation: j.minEducation || "NONE",
    minExperienceMonths: j.minExperienceMonths ?? 0,
    description: j.description || "",
    requirements: toLines(j.requirements),
    benefits: toLines(j.benefits),
    riskLevel: j.riskLevel || "LOW",
    riskSignals: Array.isArray(j.riskSignals) ? j.riskSignals : [],
    sourceUrl: j.sourceUrl || "",
    status: j.status,
    version: j.version ?? 1,
    expiresAt: j.expiresAt ? String(j.expiresAt).slice(0, 10) : null,
    postedAt: j.createdAt ? String(j.createdAt).slice(0, 10) : "",
    skills: Array.isArray(j.skills)
      ? j.skills.map((s) => ({
          skillId: s.skillId,
          skillName: s.skillName || null,
          isRequired: s.required ?? s.isRequired ?? true,
          weight: s.weight ?? 3,
        }))
      : [],
  };
}

export function mapDiscoverableCandidateFromBackend(c, skillsDict = []) {
  const rawSkills = Array.isArray(c.skills) ? c.skills : [];
  const skillIds = rawSkills
    .map((name) => {
      const lower = String(name).trim().toLowerCase();
      const found = skillsDict.find(
        (s) =>
          s.name?.toLowerCase() === lower ||
          s.normalizedName?.toLowerCase() === lower ||
          (Array.isArray(s.aliases) && s.aliases.some((a) => String(a).toLowerCase() === lower))
      );
      return found?.id;
    })
    .filter(Boolean);

  return {
    id: c.candidateId,
    anonCode: `UV-${c.candidateId}`,
    university: c.university || "",
    major: c.major || "",
    educationLevel: c.educationLevel,
    graduationYear: c.graduationYear,
    desiredPosition: c.desiredPosition || "",
    desiredLocation: c.desiredLocation || "",
    desiredWorkType: c.desiredWorkType,
    primaryCvId: c.primaryCvId || null,
    skillIds,
    skillNames: rawSkills,
    experienceMonths: c.experienceMonths,
    projectCount: c.projectCount,
    summary: c.summary || (rawSkills.length ? rawSkills.join(", ") : ""),
  };
}

export function mapCompanyFromBackend(c) {
  return {
    id: c.id,
    ownerUserId: c.ownerUserId,
    name: c.name || "",
    taxCode: c.taxCode || "",
    website: c.website || "",
    industry: c.industry || "",
    companySize: c.companySize || "",
    address: c.address || "",
    description: c.description || "",
    verificationStatus: c.verificationStatus || "UNVERIFIED",
    verifiedAt: c.verifiedAt ? String(c.verifiedAt).slice(0, 10) : null,
  };
}

export function mapSkillFromBackend(s) {
  return {
    id: s.id,
    name: s.name,
    normalizedName: s.normalizedName,
    category: s.category,
    aliases: Array.isArray(s.aliases) ? s.aliases : [],
  };
}

export function mapApplicationFromBackend(a, fallbackUsers = []) {
  const user = fallbackUsers.find((u) => u.id === a.candidateId);
  return {
    id: a.id,
    jobId: a.jobId,
    candidateId: a.candidateId,
    candidateName: user?.fullName || `Ứng viên #${a.candidateId}`,
    cvId: a.cvId,
    coverLetter: a.coverLetter || "",
    status: a.status,
    appliedAt: a.appliedAt ? String(a.appliedAt).slice(0, 10) : "",
    updatedAt: a.updatedAt ? String(a.updatedAt).slice(0, 10) : "",
  };
}

export function mapInvitationFromBackend(inv) {
  return {
    id: inv.id,
    jobId: inv.jobId,
    jobTitle: inv.jobTitle,
    jobSlug: inv.jobSlug,
    companyName: inv.companyName,
    recruiterId: inv.recruiterId,
    candidateId: inv.candidateId,
    message: inv.message || "",
    status: inv.status,
    contactSharedAt: inv.contactSharedAt ? String(inv.contactSharedAt).slice(0, 19) : null,
    createdAt: inv.createdAt ? String(inv.createdAt).slice(0, 19) : "",
  };
}

export function mapReportFromBackend(r) {
  return {
    id: r.id,
    jobId: r.jobId,
    reporterUserId: r.reporterUserId,
    reasonCode: r.reasonCode,
    details: r.details || "",
    status: r.status === "REVIEWED" ? "REVIEWING" : r.status,
    createdAt: r.createdAt ? String(r.createdAt).slice(0, 19) : "",
  };
}

export function mapTransactionFromBackend(tx, userId) {
  return {
    id: tx.id ?? tx.transactionId,
    userId: tx.userId ?? userId,
    planCode: tx.planCode,
    orderCode: tx.orderCode,
    amountVnd: tx.amountVnd ?? 0,
    paymentMethod: tx.paymentMethod || "SANDBOX",
    status: tx.status || "PENDING",
    gatewayTransactionId: tx.gatewayTransactionId || null,
    paidAt: tx.paidAt ? String(tx.paidAt).slice(0, 19) : null,
    createdAt: tx.createdAt ? String(tx.createdAt).slice(0, 19) : new Date().toISOString().slice(0, 19),
    webhookPayload: tx.webhookPayload || null,
  };
}
