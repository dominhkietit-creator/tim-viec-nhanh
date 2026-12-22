// ===== Định dạng & nhãn tiếng Việt cho các ENUM trong CSDL =====

export const formatVND = (n) =>
  n === null || n === undefined ? "—" : new Intl.NumberFormat("vi-VN").format(n) + "đ";

export const formatMillion = (n) =>
  n === null || n === undefined ? "" : `${+(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}`;

export function formatSalary(job) {
  if (job.salaryNegotiable || (!job.salaryMin && !job.salaryMax)) return "Thỏa thuận";
  return `${formatMillion(job.salaryMin)} – ${formatMillion(job.salaryMax)} triệu`;
}

export const formatDate = (iso) => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
};

export const formatDateTime = (iso) => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return (
    d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }) +
    " · " +
    d.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" })
  );
};

// tone: primary | danger | success | warning | neutral
export const LEVELS = { INTERN: "Thực tập sinh", FRESHER: "Fresher", JUNIOR: "Junior", MIDDLE: "Middle", SENIOR: "Senior" };
export const WORK_TYPES = { INTERNSHIP: "Thực tập", PART_TIME: "Bán thời gian", FULL_TIME: "Toàn thời gian", REMOTE: "Từ xa", HYBRID: "Hybrid" };
export const EDUCATION = { NONE: "Không yêu cầu", HIGH_SCHOOL: "THPT", COLLEGE: "Cao đẳng", BACHELOR: "Đại học", MASTER: "Thạc sĩ", OTHER: "Khác" };
export const PROFICIENCY = { BEGINNER: "Cơ bản", INTERMEDIATE: "Trung bình", ADVANCED: "Khá", EXPERT: "Thành thạo" };
export const SKILL_CATEGORY = { TECHNICAL: "Chuyên môn", SOFT_SKILL: "Kỹ năng mềm", LANGUAGE: "Ngoại ngữ", TOOL: "Công cụ", DOMAIN: "Lĩnh vực" };
export const INTERVIEW_TYPES = { TECHNICAL: "Chuyên môn", BEHAVIORAL: "Hành vi", SITUATIONAL: "Tình huống", MIXED: "Kết hợp" };
export const QUESTION_CATEGORY = { TECHNICAL: "Technical", BEHAVIORAL: "Behavioral", SITUATIONAL: "Situational", FOLLOW_UP: "Follow-up" };
export const DIFFICULTY = { INTERN: "Thực tập", FRESHER: "Fresher", JUNIOR: "Junior" };
export const ROLE_LABEL = { CANDIDATE: "Ứng viên", RECRUITER: "Nhà tuyển dụng", ADMIN: "Quản trị viên" };
export const ACTION_TYPE = { VIEW_SUMMARY: "Xem tóm tắt", VIEW_CV: "Xem CV", SEND_INVITATION: "Gửi lời mời" };
export const REASON_CODE = {
  ASKING_FOR_MONEY: "Yêu cầu đóng tiền",
  FAKE_COMPANY: "Doanh nghiệp giả mạo",
  MISLEADING_SALARY: "Mức lương gây hiểu nhầm",
  UNVERIFIED_CONTACT: "Kênh liên hệ chưa kiểm chứng",
  OTHER: "Lý do khác",
};
export const FEATURE_TYPE = { CV_PARSE: "Bóc tách CV", CV_IMPROVE: "Góp ý CV", MATCH_EXPLAIN: "Giải thích Matching", MOCK_INTERVIEW: "Phỏng vấn thử" };
export const PAYMENT_METHOD = { SANDBOX: "Sandbox", VNPAY: "VNPay", MOMO: "MoMo", BANK_TRANSFER: "Chuyển khoản" };

export const RISK = {
  LOW: { label: "Rủi ro thấp", tone: "success" },
  NEEDS_VERIFICATION: { label: "Cần xác minh", tone: "warning" },
  HIGH_CAUTION: { label: "Cần thận trọng cao", tone: "danger" },
};
export const JOB_STATUS = {
  DRAFT: { label: "Bản nháp", tone: "neutral" },
  PENDING_REVIEW: { label: "Chờ duyệt", tone: "warning" },
  PUBLISHED: { label: "Đang đăng", tone: "success" },
  CLOSED: { label: "Đã đóng", tone: "neutral" },
  HIDDEN: { label: "Đã ẩn", tone: "danger" },
};
export const APP_STATUS = {
  PENDING: { label: "Chờ xem xét", tone: "neutral" },
  REVIEWED: { label: "Đã xem hồ sơ", tone: "primary" },
  INTERVIEWING: { label: "Phỏng vấn", tone: "warning" },
  OFFERED: { label: "Nhận offer", tone: "success" },
  REJECTED: { label: "Từ chối", tone: "danger" },
  WITHDRAWN: { label: "Đã rút đơn", tone: "neutral" },
};
export const INVITE_STATUS = {
  SENT: { label: "Đã gửi", tone: "primary" },
  ACCEPTED: { label: "Đã chấp nhận", tone: "success" },
  DECLINED: { label: "Đã từ chối", tone: "danger" },
  EXPIRED: { label: "Hết hạn", tone: "neutral" },
};
export const PAY_STATUS = {
  PENDING: { label: "Chờ thanh toán", tone: "warning" },
  PAID: { label: "Đã thanh toán", tone: "success" },
  FAILED: { label: "Thất bại", tone: "danger" },
  REFUNDED: { label: "Hoàn tiền", tone: "neutral" },
};
export const VERIFY_STATUS = {
  UNVERIFIED: { label: "Chưa xác minh", tone: "neutral" },
  PENDING: { label: "Chờ duyệt", tone: "warning" },
  VERIFIED: { label: "Đã xác minh", tone: "success" },
  REJECTED: { label: "Bị từ chối", tone: "danger" },
};
export const REPORT_STATUS = {
  OPEN: { label: "Mới", tone: "danger" },
  REVIEWING: { label: "Đang xử lý", tone: "warning" },
  RESOLVED: { label: "Đã xử lý", tone: "success" },
};
export const SESSION_STATUS = {
  IN_PROGRESS: { label: "Đang thực hiện", tone: "primary" },
  COMPLETED: { label: "Hoàn thành", tone: "success" },
  ABANDONED: { label: "Đã bỏ dở", tone: "neutral" },
};
export const USER_STATUS = {
  ACTIVE: { label: "Hoạt động", tone: "success" },
  INACTIVE: { label: "Ngưng hoạt động", tone: "neutral" },
  BANNED: { label: "Bị khóa", tone: "danger" },
};

export const scoreTone = (s) => (s >= 75 ? "success" : s >= 50 ? "primary" : s >= 30 ? "warning" : "danger");

export const initials = (name = "") =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(-2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

export const cx = (...a) => a.filter(Boolean).join(" ");
