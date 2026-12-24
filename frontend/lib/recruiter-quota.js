/**
 * Shared pure helpers for Recruiter quota consistency, Candidate Discovery states,
 * and Talent Outreach invitations (FE4.8C).
 * Zero React/store dependencies so all logic is directly unit-testable.
 */

export function resolveRecruiterQuotaSummary({
  sub = null,
  plan = null,
  activeJobsUsed = 0,
  discoveryViewsUsed = 0,
} = {}) {
  const planName = sub?.planName || plan?.name || "Gói dịch vụ doanh nghiệp";
  const isActive = sub ? String(sub.status || "ACTIVE").toUpperCase() === "ACTIVE" : Boolean(plan);

  const maxActiveJobs =
    typeof sub?.maxActiveJobs === "number"
      ? sub.maxActiveJobs
      : typeof plan?.maxActiveJobs === "number"
      ? plan.maxActiveJobs
      : null;

  const maxDiscoveryViews =
    typeof sub?.maxCandidateDiscoveryViews === "number"
      ? sub.maxCandidateDiscoveryViews
      : typeof plan?.maxCandidateDiscoveryViews === "number"
      ? plan.maxCandidateDiscoveryViews
      : null;

  const jobsUsed = Math.max(0, Number(activeJobsUsed) || 0);
  const viewsUsed = Math.max(0, Number(discoveryViewsUsed) || 0);

  const activeJobsRemaining = maxActiveJobs !== null ? Math.max(0, maxActiveJobs - jobsUsed) : null;
  const discoveryViewsRemaining =
    maxDiscoveryViews !== null ? Math.max(0, maxDiscoveryViews - viewsUsed) : null;

  let discoveryState = "UNKNOWN";
  if (!isActive) {
    discoveryState = "NO_SUBSCRIPTION";
  } else if (maxDiscoveryViews === 0) {
    discoveryState = "NOT_INCLUDED";
  } else if (maxDiscoveryViews === null) {
    discoveryState = "UNKNOWN";
  } else if (viewsUsed >= maxDiscoveryViews) {
    discoveryState = "EXHAUSTED";
  } else if (discoveryViewsRemaining <= 3) {
    discoveryState = "LOW";
  } else {
    discoveryState = "AVAILABLE";
  }

  return {
    planName,
    isActive,
    endDate: sub?.endDate || null,
    startDate: sub?.startDate || null,
    activeJobsUsed: jobsUsed,
    maxActiveJobs,
    activeJobsRemaining,
    discoveryViewsUsed: viewsUsed,
    maxDiscoveryViews,
    discoveryViewsRemaining,
    discoveryState,
    discoveryLabel:
      maxDiscoveryViews === null
        ? "Chưa xác định"
        : maxDiscoveryViews === 0
        ? "Không gồm trong gói"
        : `${viewsUsed} / ${maxDiscoveryViews}`,
    jobsLabel:
      maxActiveJobs === null ? "Chưa xác định" : `${jobsUsed} / ${maxActiveJobs}`,
  };
}

export const INVITATION_MAX_LENGTH = 1000;

export const INVITATION_TEMPLATES = [
  {
    key: "standard",
    label: "Lời mời tiêu chuẩn",
    build: ({ jobTitle, companyName }) =>
      `Chào bạn, ${companyName || "chúng tôi"} rất ấn tượng với hồ sơ của bạn và trân trọng mời bạn tìm hiểu cơ hội cho vị trí ${jobTitle || "đang tuyển"}. Nếu bạn quan tâm, hãy chấp nhận lời mời để hai bên trao đổi chi tiết hơn nhé!`,
  },
  {
    key: "quick_chat",
    label: "Trao đổi nhanh",
    build: ({ jobTitle, companyName }) =>
      `Chào bạn, đội ngũ tuyển dụng ${companyName || "chúng tôi"} đang tìm kiếm ứng viên cho vị trí ${jobTitle || "phù hợp"}. Chúng tôi rất mong được kết nối và trao đổi nhanh 15 phút về lộ trình phát triển cũng như chế độ phúc lợi.`,
  },
  {
    key: "skill_match",
    label: "Phù hợp kỹ năng",
    build: ({ jobTitle, companyName }) =>
      `Chào bạn, kinh nghiệm và kỹ năng trên hồ sơ của bạn rất phù hợp với yêu cầu vị trí ${jobTitle || "hiện tại"} tại ${companyName || "doanh nghiệp chúng tôi"}. Rất mong nhận được phản hồi của bạn.`,
  },
];

export function validateInvitationDraft({
  jobId,
  message = "",
  alreadyInvited = false,
  companyVerified = true,
  jobPublished = true,
}) {
  const errors = {};
  if (!companyVerified) {
    errors.company = "Doanh nghiệp cần hoàn tất xác minh trước khi gửi lời mời ứng tuyển.";
  }
  if (!jobId) {
    errors.jobId = "Vui lòng chọn một tin tuyển dụng đang hoạt động.";
  } else if (!jobPublished) {
    errors.jobId = "Chỉ có thể gửi lời mời gắn với tin tuyển dụng đang hoạt động.";
  }
  if (alreadyInvited) {
    errors.duplicate = "Bạn đã gửi lời mời cho ứng viên này ở vị trí đã chọn.";
  }
  const trimmed = String(message || "").trim();
  if (trimmed.length > INVITATION_MAX_LENGTH) {
    errors.message = `Nội dung lời mời tối đa ${INVITATION_MAX_LENGTH} ký tự.`;
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export const DISCOVERY_KEYWORD_MAX = 200;
export const DISCOVERY_SORT_OPTIONS = [
  { value: "updatedAt", label: "Cập nhật gần nhất" },
  { value: "candidateId", label: "Mới nhất (ID)" },
  { value: "name", label: "Tên hiển thị" },
];

/**
 * Pure serializer for GET /api/recruiter/discovery (Backend 4.7A).
 * - Trims & caps keyword/position/location at 200 chars.
 * - Preserves page=0 and boolean openToWork.
 * - Deliberately omits skillId until Backend 4.7B supports authoritative skill filtering
 *   (Backend 4.7A returns 422 JOB_422_DISCOVERY_SKILL if skillId is sent).
 */
export function buildDiscoveryQuery({
  keyword = "",
  position = "",
  location = "",
  workType = "",
  education = "",
  openToWork,
  sort = "updatedAt",
  page = 0,
  size = 20,
} = {}) {
  const sp = new URLSearchParams();
  const kw = String(keyword || "").trim().slice(0, DISCOVERY_KEYWORD_MAX);
  const pos = String(position || "").trim().slice(0, DISCOVERY_KEYWORD_MAX);
  const loc = String(location || "").trim().slice(0, DISCOVERY_KEYWORD_MAX);
  if (kw) sp.set("keyword", kw);
  if (pos) sp.set("position", pos);
  if (loc) sp.set("location", loc);
  if (workType && workType !== "ALL") sp.set("workType", String(workType));
  if (education && education !== "ALL") sp.set("education", String(education));
  if (typeof openToWork === "boolean") sp.set("openToWork", String(openToWork));
  if (sort && ["updatedAt", "candidateId", "name"].includes(sort)) sp.set("sort", sort);
  sp.set("page", String(Math.max(0, Number(page) || 0)));
  sp.set("size", String(Math.min(50, Math.max(1, Number(size) || 20))));
  return sp.toString();
}
