import { apiRequest } from "./apiClient.js";

/**
 * Pure helper: resolve effective Recruiter stage from backend `recruitmentStage`
 * (never guessing HIRED from legacy `status`).
 */
export function resolveRecruitmentStage(app) {
  if (!app) return "APPLIED";
  if (app.recruitmentStage) return app.recruitmentStage;
  if (app.status === "PENDING") return "APPLIED";
  if (app.status === "REVIEWED") return app.shortlisted ? "SHORTLISTED" : "SCREENING";
  if (app.status === "INTERVIEWING") return "INTERVIEWING";
  if (app.status === "OFFERED") return "OFFERED";
  if (app.status === "REJECTED") return "REJECTED";
  if (app.status === "WITHDRAWN") return "WITHDRAWN";
  return "APPLIED";
}

/**
 * Pure helper: group 11 backend stages into 6 clean primary Kanban lanes
 * (keeping Rejected/Withdrawn/Declined/Expired accessible via stage filter or archive lane).
 */
export const PHASE3_KANBAN_LANES = [
  { key: "APPLIED", label: "Tiếp nhận", stages: ["APPLIED"], dropStage: "APPLIED", tone: "border-t-slate-400" },
  { key: "SCREENING", label: "Sàng lọc", stages: ["SCREENING"], dropStage: "SCREENING", tone: "border-t-sky-500" },
  { key: "SHORTLISTED", label: "Tiềm năng", stages: ["SHORTLISTED"], dropStage: "SHORTLISTED", tone: "border-t-amber-500" },
  { key: "INTERVIEWING", label: "Phỏng vấn", stages: ["INTERVIEWING"], dropStage: "INTERVIEWING", tone: "border-t-indigo-500" },
  { key: "OFFER", label: "Offer", stages: ["OFFERED", "OFFER_ACCEPTED"], dropStage: null, tone: "border-t-violet-500" },
  { key: "HIRED", label: "Đã tuyển", stages: ["HIRED"], dropStage: null, tone: "border-t-emerald-500" },
];

export function canDropIntoLane(currentStage, lane) {
  if (!lane || !lane.dropStage) return false; // OFFER & HIRED require Offer Lifecycle workflow
  if (["WITHDRAWN", "HIRED", "OFFERED", "OFFER_ACCEPTED", "REJECTED"].includes(currentStage)) return false;
  if (currentStage === lane.dropStage) return false;
  return true;
}

/**
 * Resolve Kanban column key strictly from backend recruitmentStage/status:
 * - WITHDRAWN (candidate withdrew application) NEVER maps to REJECTED.
 * - INTERVIEWING after offer withdrawal stays in INTERVIEWING (not WITHDRAWN).
 * - HIRED maps to its own read-only HIRED column (separate from OFFERED).
 */
export function resolveKanbanColumnKey(app) {
  const stage = resolveRecruitmentStage(app);
  if (stage === "APPLIED") return "NEW";
  if (stage === "SCREENING") return "SCREENING";
  if (stage === "SHORTLISTED") return "SHORTLISTED";
  if (stage === "INTERVIEWING") return "INTERVIEWING";
  if (stage === "OFFERED" || stage === "OFFER_ACCEPTED") return "OFFERED";
  if (stage === "HIRED") return "HIRED";
  if (stage === "WITHDRAWN") return "WITHDRAWN";
  if (stage === "REJECTED" || stage === "OFFER_DECLINED" || stage === "OFFER_EXPIRED") return "REJECTED";
  return "NEW";
}

/** Terminal or offer-locked applications cannot be dragged across Kanban columns. */
export function canDragAtsCard(app) {
  const stage = resolveRecruitmentStage(app);
  return !["WITHDRAWN", "HIRED", "REJECTED", "OFFERED", "OFFER_ACCEPTED", "OFFER_DECLINED", "OFFER_EXPIRED"].includes(stage);
}

/** Accurate KPI breakdown without mixing WITHDRAWN into REJECTED or double-counting HIRED. */
export function computeAtsKpis(apps = []) {
  const counts = {
    total: apps.length,
    applied: 0,
    shortlisted: 0,
    interviewing: 0,
    offered: 0,
    hired: 0,
    rejected: 0,
    withdrawn: 0,
  };
  for (const app of apps) {
    const stage = resolveRecruitmentStage(app);
    if (stage === "APPLIED") counts.applied += 1;
    else if (stage === "INTERVIEWING") counts.interviewing += 1;
    else if (stage === "OFFERED" || stage === "OFFER_ACCEPTED") counts.offered += 1;
    else if (stage === "HIRED") counts.hired += 1;
    else if (stage === "WITHDRAWN") counts.withdrawn += 1;
    else if (stage === "REJECTED" || stage === "OFFER_DECLINED" || stage === "OFFER_EXPIRED") counts.rejected += 1;

    if (app.shortlisted && stage !== "WITHDRAWN" && stage !== "REJECTED") {
      counts.shortlisted += 1;
    }
  }
  return counts;
}

export function matchesAtsStageFilter(app, filter) {
  if (!filter || filter === "ALL") return true;
  const stage = resolveRecruitmentStage(app);
  if (filter === "PENDING" || filter === "APPLIED") return stage === "APPLIED";
  if (filter === "REVIEWED") return stage === "SCREENING" || stage === "SHORTLISTED";
  if (filter === "INTERVIEWING") return stage === "INTERVIEWING";
  if (filter === "OFFERED") return stage === "OFFERED" || stage === "OFFER_ACCEPTED";
  if (filter === "HIRED") return stage === "HIRED";
  if (filter === "REJECTED") return stage === "REJECTED" || stage === "OFFER_DECLINED" || stage === "OFFER_EXPIRED";
  if (filter === "WITHDRAWN") return stage === "WITHDRAWN";
  return app?.status === filter || stage === filter;
}

export function validateInterviewInput({ roundName, scheduledAt, durationMinutes, meetingUrl, location }) {
  const errors = {};
  if (!String(roundName || "").trim()) errors.roundName = "Vui lòng nhập tên vòng phỏng vấn.";
  if (!scheduledAt) {
    errors.scheduledAt = "Vui lòng chọn ngày giờ phỏng vấn.";
  } else {
    const dt = new Date(scheduledAt);
    if (Number.isNaN(dt.getTime()) || dt.getTime() <= Date.now()) {
      errors.scheduledAt = "Thời gian phỏng vấn phải ở tương lai.";
    }
  }
  const dur = Number(durationMinutes);
  if (!Number.isFinite(dur) || dur < 15 || dur > 480) {
    errors.durationMinutes = "Thời lượng phỏng vấn phải từ 15 đến 480 phút.";
  }
  const url = String(meetingUrl || "").trim();
  const loc = String(location || "").trim();
  if (!url && !loc) {
    errors.location = "Cần nhập đường dẫn họp trực tuyến (HTTPS) hoặc địa điểm phỏng vấn.";
  } else if (url && !/^https:\/\/.+/i.test(url)) {
    errors.meetingUrl = "Đường dẫn họp trực tuyến phải bắt đầu bằng https://";
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateOfferInput({ salaryAmount, employmentStartDate, expiresAt }) {
  const errors = {};
  const salary = Number(salaryAmount);
  if (!Number.isFinite(salary) || salary <= 0) {
    errors.salaryAmount = "Mức lương đề nghị phải lớn hơn 0.";
  }
  if (!employmentStartDate) {
    errors.employmentStartDate = "Vui lòng chọn ngày dự kiến nhận việc.";
  }
  if (!expiresAt) {
    errors.expiresAt = "Vui lòng chọn thời hạn phản hồi Offer.";
  } else {
    const exp = new Date(expiresAt);
    if (Number.isNaN(exp.getTime()) || exp.getTime() <= Date.now()) {
      errors.expiresAt = "Thời hạn phản hồi Offer phải ở tương lai.";
    }
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

// ------------------------------- Phase 3 API Calls -------------------------------
export function updateApplicationStage(session, appId, stage, reason = "") {
  return apiRequest(`/api/recruiter/applications/${appId}/stage`, {
    method: "PATCH",
    session,
    body: { stage, reason: reason.trim() || null },
  });
}

export function loadApplicationHistory(session, appId, page = 0, size = 30) {
  return apiRequest(`/api/recruiter/applications/${appId}/history?page=${page}&size=${size}`, { session });
}

export function loadApplicationNotes(session, appId, page = 0, size = 30) {
  return apiRequest(`/api/recruiter/applications/${appId}/notes?page=${page}&size=${size}`, { session });
}

export function addApplicationNote(session, appId, body) {
  return apiRequest(`/api/recruiter/applications/${appId}/notes`, {
    method: "POST",
    session,
    body: { body: body.trim() },
  });
}

export function loadApplicationEvaluations(session, appId, page = 0, size = 20) {
  return apiRequest(`/api/recruiter/applications/${appId}/evaluations?page=${page}&size=${size}`, { session });
}

export function createApplicationEvaluation(session, appId, payload) {
  return apiRequest(`/api/recruiter/applications/${appId}/evaluations`, {
    method: "POST",
    session,
    body: payload,
  });
}

export function loadApplicationInterviews(session, appId, page = 0, size = 20) {
  return apiRequest(`/api/recruiter/applications/${appId}/interviews?page=${page}&size=${size}`, { session });
}

export function scheduleApplicationInterview(session, appId, payload) {
  return apiRequest(`/api/recruiter/applications/${appId}/interviews`, {
    method: "POST",
    session,
    body: payload,
  });
}

export function completeInterview(session, interviewId, reason) {
  return apiRequest(`/api/recruiter/interviews/${interviewId}/complete`, {
    method: "PATCH",
    session,
    body: { reason: reason.trim() },
  });
}

export function cancelInterview(session, interviewId, reason) {
  return apiRequest(`/api/recruiter/interviews/${interviewId}/cancel`, {
    method: "PATCH",
    session,
    body: { reason: reason.trim() },
  });
}

export function loadInterviewFeedback(session, interviewId) {
  return apiRequest(`/api/recruiter/interviews/${interviewId}/feedback`, { session });
}

export function addInterviewFeedback(session, interviewId, payload) {
  return apiRequest(`/api/recruiter/interviews/${interviewId}/feedback`, {
    method: "POST",
    session,
    body: payload,
  });
}

export function loadApplicationOffers(session, appId, page = 0, size = 20) {
  return apiRequest(`/api/recruiter/applications/${appId}/offers?page=${page}&size=${size}`, { session });
}

export function createApplicationOffer(session, appId, payload) {
  return apiRequest(`/api/recruiter/applications/${appId}/offers`, {
    method: "POST",
    session,
    body: payload,
  });
}

export function updateApplicationOffer(session, appId, offerId, payload) {
  return apiRequest(`/api/recruiter/applications/${appId}/offers/${offerId}`, {
    method: "PUT",
    session,
    body: payload,
  });
}

export function sendApplicationOffer(session, appId, offerId) {
  return apiRequest(`/api/recruiter/applications/${appId}/offers/${offerId}/send`, {
    method: "POST",
    session,
  });
}

export function recordOfferResponse(session, appId, offerId, payload) {
  return apiRequest(`/api/recruiter/applications/${appId}/offers/${offerId}/response`, {
    method: "POST",
    session,
    body: payload,
  });
}

export function confirmApplicationHire(session, appId, offerId, payload) {
  return apiRequest(`/api/recruiter/applications/${appId}/offers/${offerId}/confirm-hire`, {
    method: "POST",
    session,
    body: payload,
  });
}

export function loadAdminJobSummary(session) {
  return apiRequest("/api/admin/jobs/summary", { session });
}

// ------------------------------- Phase 3.5 API Calls -------------------------------
function toQueryString(params = {}) {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== "") {
      sp.set(k, String(v));
    }
  });
  const s = sp.toString();
  return s ? `?${s}` : "";
}

export function loadRecruiterInterviews(session, params = {}) {
  return apiRequest(`/api/recruiter/interviews${toQueryString(params)}`, { session });
}

export function rescheduleInterview(session, interviewId, payload) {
  return apiRequest(`/api/recruiter/interviews/${interviewId}/reschedule`, {
    method: "PATCH",
    session,
    body: payload,
  });
}

export function loadRecruiterOffers(session, params = {}) {
  return apiRequest(`/api/recruiter/offers${toQueryString(params)}`, { session });
}

export function loadRecruiterOffersSummary(session, params = {}) {
  return apiRequest(`/api/recruiter/offers/summary${toQueryString(params)}`, { session });
}

export function withdrawApplicationOffer(session, appId, offerId, reason) {
  return apiRequest(`/api/recruiter/applications/${appId}/offers/${offerId}/withdraw`, {
    method: "PATCH",
    session,
    body: { reason: String(reason || "").trim() },
  });
}

export function loadAdminDashboardSummary(session) {
  return apiRequest("/api/admin/dashboard/summary", { session });
}
