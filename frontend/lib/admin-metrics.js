/**
 * Pure domain helpers for FE4.8D (Backend 4.6.3 integration & Admin integrity).
 * Zero React/store dependencies so all behaviors are directly unit-testable.
 */

export const ADMIN_KEYWORD_MAX_LENGTH = 200;
export const ADMIN_USERS_MAX_PAGE_SIZE = 100;
export const ADMIN_JOB_SERVICE_MAX_PAGE_SIZE = 50;

/**
 * Determines whether Admin server-side riskLevel filtering is enabled.
 * Verified live on Backend 5.4B (GET /api/admin/jobs?riskLevel=LOW|NEEDS_VERIFICATION|HIGH_CAUTION).
 * Can be explicitly disabled via NEXT_PUBLIC_ADMIN_RISK_FILTER_ENABLED=false for legacy backends
 * without sending probing requests or hardcoding version strings.
 */
export function isAdminRiskFilterEnabled(
  envValue = typeof process !== "undefined" ? process.env?.NEXT_PUBLIC_ADMIN_RISK_FILTER_ENABLED : undefined
) {
  if (envValue === undefined || envValue === null || String(envValue).trim() === "") {
    return true;
  }
  const normalized = String(envValue).trim().toLowerCase();
  return !["false", "0", "off", "no"].includes(normalized);
}

export const ADMIN_RISK_FILTER_RUNTIME_READY = isAdminRiskFilterEnabled();

export const ADMIN_RISK_LEVEL_OPTIONS = [
  { value: "ALL", label: "Tất cả mức đánh giá" },
  { value: "LOW", label: "Ít dấu hiệu cần lưu ý" },
  { value: "NEEDS_VERIFICATION", label: "Cần xác minh thêm" },
  { value: "HIGH_CAUTION", label: "Cần đặc biệt thận trọng" },
];

const VALID_ADMIN_JOB_STATUSES = new Set(["ALL", "PENDING_REVIEW", "PUBLISHED", "HIDDEN", "CLOSED"]);
const VALID_ADMIN_RISK_LEVELS = new Set(["LOW", "NEEDS_VERIFICATION", "HIGH_CAUTION"]);

export function parseAdminJobsUrlState(searchParams) {
  const get = (key) => {
    if (!searchParams) return "";
    if (typeof searchParams.get === "function") return String(searchParams.get(key) || "").trim();
    return String(searchParams[key] ?? "").trim();
  };
  const rawStatus = get("status").toUpperCase();
  const status = VALID_ADMIN_JOB_STATUSES.has(rawStatus) ? rawStatus : "ALL";
  const rawRisk = get("riskLevel").toUpperCase();
  const riskLevel = VALID_ADMIN_RISK_LEVELS.has(rawRisk) ? rawRisk : "ALL";
  const keyword = sanitizeAdminKeyword(get("keyword"));
  const parsedPage = Number(get("page"));
  const page = Number.isFinite(parsedPage) && parsedPage >= 0 ? Math.floor(parsedPage) : 0;
  return { status, riskLevel, keyword, page };
}

export function buildAdminJobsUrl({
  status = "ALL",
  riskLevel = "ALL",
  keyword = "",
  page = 0,
  riskFilterEnabled = ADMIN_RISK_FILTER_RUNTIME_READY,
} = {}) {
  const params = new URLSearchParams();
  if (status && status !== "ALL" && VALID_ADMIN_JOB_STATUSES.has(status)) {
    params.set("status", status);
  }
  const normRisk = String(riskLevel || "").trim().toUpperCase();
  if (riskFilterEnabled && VALID_ADMIN_RISK_LEVELS.has(normRisk)) {
    params.set("riskLevel", normRisk);
  }
  const cleanKw = sanitizeAdminKeyword(keyword);
  if (cleanKw) {
    params.set("keyword", cleanKw);
  }
  const cleanPage = Number.isFinite(Number(page)) && Number(page) > 0 ? Math.floor(Number(page)) : 0;
  if (cleanPage > 0) {
    params.set("page", String(cleanPage));
  }
  const qs = params.toString();
  return qs ? `/admin/jobs?${qs}` : "/admin/jobs";
}

export function buildAdminJobsQuery({
  status = "ALL",
  keyword = "",
  riskLevel = "ALL",
  page = 0,
  size = 15,
  riskFilterEnabled = ADMIN_RISK_FILTER_RUNTIME_READY,
} = {}) {
  const cleanKeyword = sanitizeAdminKeyword(keyword);
  const normalizedRisk = String(riskLevel || "").trim().toUpperCase();
  return {
    status: status && status !== "ALL" ? status : undefined,
    keyword: cleanKeyword || undefined,
    riskLevel:
      riskFilterEnabled && VALID_ADMIN_RISK_LEVELS.has(normalizedRisk)
        ? normalizedRisk
        : undefined,
    page: Math.max(0, Number.isFinite(Number(page)) ? Math.floor(Number(page)) : 0),
    size: clampAdminPageSize(size, ADMIN_JOB_SERVICE_MAX_PAGE_SIZE),
  };
}

export function sanitizeAdminKeyword(raw) {
  return String(raw || "").trim().slice(0, ADMIN_KEYWORD_MAX_LENGTH);
}

export function clampAdminPageSize(size, maxSize = ADMIN_JOB_SERVICE_MAX_PAGE_SIZE) {
  const n = Number(size);
  if (!Number.isFinite(n) || n < 1) return 15;
  return Math.min(Math.floor(n), maxSize);
}

/**
 * Backend 4.6.3: estimatedCostUsd=0 is a default placeholder (not real cost).
 * Never display $0.000 as real cost and never estimate token prices on frontend.
 */
export function formatAiCostLabel(estimatedCostUsd, costUnavailable = false) {
  if (costUnavailable) return "Chưa có dữ liệu chi phí";
  const num = Number(estimatedCostUsd);
  if (estimatedCostUsd === null || estimatedCostUsd === undefined || !Number.isFinite(num) || num <= 0) {
    return "Chưa có dữ liệu chi phí";
  }
  return `$${num.toFixed(3)}`;
}

/**
 * Backend 4.6.3: Company verification statistics strictly separate current statuses
 * (pending, needsAdditionalDocuments, verified, rejected, unverified) from
 * historical revocation events (revoked). Never add revoked to current total,
 * and never map UNVERIFIED to REVOKED.
 */
export function normalizeCompanyVerificationStats(stats = null, dashCompanies = null) {
  const pending = Number(dashCompanies?.pending ?? stats?.pending ?? 0);
  const needsAdditionalDocuments = Number(
    dashCompanies?.needsAdditionalDocuments ?? stats?.needsAdditionalDocuments ?? 0
  );
  const verified = Number(dashCompanies?.verified ?? stats?.approved ?? stats?.verified ?? 0);
  const rejected = Number(dashCompanies?.rejected ?? stats?.rejected ?? 0);
  const unverified = Number(dashCompanies?.unverified ?? stats?.unverified ?? 0);
  const currentTotal = Number(
    dashCompanies?.total ?? pending + needsAdditionalDocuments + verified + rejected + unverified
  );
  const historicalRevokedEvents =
    stats?.revoked !== undefined && stats?.revoked !== null ? Number(stats.revoked) : null;

  return {
    total: currentTotal,
    pending,
    needsAdditionalDocuments,
    verified,
    rejected,
    unverified,
    historicalRevokedEvents,
  };
}

export const UNAVAILABLE_METRIC_LABELS = {
  accountsByRole: "Thống kê tài khoản theo vai trò (Auth Service)",
  aiUsage: "Lượt gọi & chi phí AI (AI Service)",
  revenue: "Doanh thu & giao dịch thanh toán (Subscription Service)",
};

export function formatUnavailableMetrics(list) {
  if (!Array.isArray(list) || list.length === 0) return [];
  return list.map((key) => UNAVAILABLE_METRIC_LABELS[key] || String(key));
}

export function formatInterviewSubtitle(interview) {
  if (!interview) return "";
  const primary =
    String(interview.roundName || "").trim() ||
    String(interview.positionTitle || "").trim() ||
    String(interview.jobTitle || "").trim() ||
    "Buổi phỏng vấn";
  const parts = [primary];
  if (interview.candidateName && String(interview.candidateName).trim()) {
    parts.push(String(interview.candidateName).trim());
  }
  if (interview.applicationId) {
    parts.push(`Hồ sơ #${interview.applicationId}`);
  }
  return parts.join(" · ");
}

const RECOMMENDATION_FALLBACK = {
  STRONG_YES: { label: "Rất khuyến nghị", tone: "success" },
  YES: { label: "Phù hợp", tone: "primary" },
  MIXED: { label: "Cần cân nhắc", tone: "warning" },
  NO: { label: "Chưa phù hợp", tone: "danger" },
  STRONG_NO: { label: "Không phù hợp", tone: "danger" },
};

export function formatRecommendationBadge(recommendation) {
  const key = String(recommendation || "").trim().toUpperCase();
  return RECOMMENDATION_FALLBACK[key] || { label: "Chưa phân loại", tone: "neutral" };
}

export function resolveOfferPreviewFields(offer) {
  if (!offer) return null;
  return {
    title: offer.positionTitle || offer.jobTitle || `Vị trí #${offer.jobId ?? "—"}`,
    candidateName:
      (typeof offer.candidateName === "string" && offer.candidateName.trim()) ||
      (offer.candidateId != null ? `Ứng viên #${offer.candidateId}` : ""),
    salaryAmount: offer.salaryAmount ?? null,
    currency: offer.currency || offer.salaryCurrency || "VND",
    employmentType: offer.employmentType || null,
    // Prefer official employmentStartDate; fallback to compatibility proposedStartDate
    employmentStartDate: offer.employmentStartDate || offer.proposedStartDate || null,
    expiresAt: offer.expiresAt || null,
    // Prefer official terms; fallback to compatibility letterContent / offerLetter / notes
    terms: offer.terms || "",
    offerLetter: offer.terms || offer.offerLetter || offer.letterContent || offer.notes || "",
    benefits: offer.benefits || "",
  };
}

export function resolveAtsCandidateName(application, fallbackUser = null) {
  const raw = typeof application?.candidateName === "string" ? application.candidateName.trim() : "";
  if (raw) return raw;
  const userName = typeof fallbackUser?.fullName === "string" ? fallbackUser.fullName.trim() : "";
  if (userName) return userName;
  if (application?.candidateId != null) return `Ứng viên #${application.candidateId}`;
  return "Ứng viên ẩn danh";
}
