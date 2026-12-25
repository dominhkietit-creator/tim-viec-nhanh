import { apiRequest } from "./apiClient.js";

export const INTERVIEW_STATUS_META = {
  SCHEDULED: { label: "Đã lên lịch", tone: "primary" },
  COMPLETED: { label: "Đã hoàn thành", tone: "success" },
  CANCELLED: { label: "Đã hủy", tone: "danger" },
};

export const CANDIDATE_RESPONSE_META = {
  PENDING: { label: "Chờ bạn xác nhận", tone: "warning" },
  CONFIRMED: { label: "Bạn đã xác nhận", tone: "success" },
  DECLINED: { label: "Bạn đã từ chối lịch", tone: "danger" },
};

export const INTERVIEW_TYPE_META = {
  ONLINE: { label: "Phỏng vấn trực tuyến", short: "Trực tuyến" },
  IN_PERSON: { label: "Phỏng vấn trực tiếp", short: "Trực tiếp" },
  OTHER: { label: "Hình thức khác", short: "Khác" },
};

export const OFFER_STATUS_META = {
  SENT: { label: "Đang chờ bạn phản hồi", short: "Chờ phản hồi", tone: "warning" },
  ACCEPTED: { label: "Đã chấp nhận thư mời", short: "Đã chấp nhận", tone: "success" },
  DECLINED: { label: "Đã từ chối thư mời", short: "Đã từ chối", tone: "danger" },
  EXPIRED: { label: "Đã hết hạn phản hồi", short: "Đã hết hạn", tone: "neutral" },
  WITHDRAWN: { label: "Nhà tuyển dụng đã thu hồi", short: "Đã thu hồi", tone: "danger" },
  FAILED: { label: "Gửi thư mời chưa thành công", short: "Chưa gửi được", tone: "neutral" },
};

export const EMPLOYMENT_TYPE_META = {
  FULL_TIME: "Toàn thời gian",
  PART_TIME: "Bán thời gian",
  INTERNSHIP: "Thực tập",
  CONTRACT: "Hợp đồng",
  FREELANCE: "Tự do (Freelance)",
  REMOTE: "Làm việc từ xa",
  HYBRID: "Kết hợp (Hybrid)",
};

export const INVITATION_STATUS_META = {
  SENT: { label: "Đang chờ phản hồi", tone: "primary" },
  ACCEPTED: { label: "Đã chấp nhận", tone: "success" },
  DECLINED: { label: "Đã từ chối", tone: "neutral" },
  EXPIRED: { label: "Đã hết hạn", tone: "warning" },
  CANCELLED: { label: "Nhà tuyển dụng đã thu hồi", tone: "danger" },
};

/**
 * Resolve valid IANA timezone, falling back to Asia/Ho_Chi_Minh.
 */
export function resolveTimeZone(tz) {
  const candidate = typeof tz === "string" && tz.trim() ? tz.trim() : "Asia/Ho_Chi_Minh";
  try {
    new Intl.DateTimeFormat("vi-VN", { timeZone: candidate });
    return candidate;
  } catch {
    return "Asia/Ho_Chi_Minh";
  }
}

/**
 * Format interview schedule from ISO UTC Instant strings without ever double-shifting timezone.
 */
export function formatInterviewSchedule(scheduledStart, scheduledEnd, timezone) {
  if (!scheduledStart) {
    return { dateText: "Chưa xác định", timeRange: "—", tzLabel: resolveTimeZone(timezone) };
  }
  const start = new Date(scheduledStart);
  if (Number.isNaN(start.getTime())) {
    return { dateText: "Chưa xác định", timeRange: "—", tzLabel: resolveTimeZone(timezone) };
  }
  const tz = resolveTimeZone(timezone);
  const dateText = new Intl.DateTimeFormat("vi-VN", {
    timeZone: tz,
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(start);

  const timeFmt = new Intl.DateTimeFormat("vi-VN", {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  const startTime = timeFmt.format(start);
  let timeRange = startTime;
  if (scheduledEnd) {
    const end = new Date(scheduledEnd);
    if (!Number.isNaN(end.getTime())) {
      timeRange = `${startTime} – ${timeFmt.format(end)}`;
    }
  }

  return {
    dateText,
    timeRange,
    tzLabel: tz === "Asia/Ho_Chi_Minh" ? "Giờ Việt Nam (UTC+7)" : tz,
  };
}

export function formatDateVn(isoDate, timezone = "Asia/Ho_Chi_Minh") {
  if (!isoDate) return "—";
  // Handle YYYY-MM-DD LocalDate without timezone drift
  if (typeof isoDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(isoDate.trim())) {
    const [y, m, d] = isoDate.trim().split("-");
    return `${d}/${m}/${y}`;
  }
  const dt = new Date(isoDate);
  if (Number.isNaN(dt.getTime())) return "—";
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: resolveTimeZone(timezone),
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(dt);
}

export function formatDateTimeVn(isoDate, timezone = "Asia/Ho_Chi_Minh") {
  if (!isoDate) return "—";
  const dt = new Date(isoDate);
  if (Number.isNaN(dt.getTime())) return "—";
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: resolveTimeZone(timezone),
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(dt);
}

export function formatOfferSalary(salary, currency = "VND") {
  if (salary == null || salary === "") return "Theo thỏa thuận";
  const num = Number(salary);
  if (!Number.isFinite(num) || num <= 0) return "Theo thỏa thuận";
  const cur = String(currency || "VND").toUpperCase();
  if (cur === "VND") {
    return `${num.toLocaleString("vi-VN")} ₫`;
  }
  return `${num.toLocaleString("vi-VN")} ${cur}`;
}

/**
 * Determine whether candidate can confirm/decline an interview.
 * Strictly separates interviewStatus from candidateResponse.
 */
export function canRespondToInterview(interview, nowMs = Date.now()) {
  if (!interview) return { allowed: false, reason: "Không tìm thấy thông tin lịch phỏng vấn." };
  if (interview.applicationStatus === "WITHDRAWN") {
    return { allowed: false, reason: "Đơn ứng tuyển đã được rút nên không thể phản hồi lịch phỏng vấn." };
  }
  const status = String(interview.interviewStatus || "").toUpperCase();
  if (status === "CANCELLED") {
    return { allowed: false, reason: "Lịch phỏng vấn này đã bị hủy." };
  }
  if (status === "COMPLETED") {
    return { allowed: false, reason: "Buổi phỏng vấn này đã hoàn thành." };
  }
  if (status !== "SCHEDULED") {
    return { allowed: false, reason: "Lịch phỏng vấn hiện không ở trạng thái cho phép phản hồi." };
  }
  const endRef = interview.scheduledEnd || interview.scheduledStart;
  if (endRef) {
    const endMs = new Date(endRef).getTime();
    if (Number.isFinite(endMs) && endMs <= nowMs) {
      return { allowed: false, reason: "Buổi phỏng vấn đã qua thời gian diễn ra." };
    }
  }
  return { allowed: true, reason: "" };
}

export function isInterviewPast(interview, nowMs = Date.now()) {
  const endRef = interview?.scheduledEnd || interview?.scheduledStart;
  if (!endRef) return false;
  const endMs = new Date(endRef).getTime();
  return Number.isFinite(endMs) && endMs <= nowMs;
}

/**
 * Pure display-only Vietnamese countdown for upcoming interviews or pending offer deadlines.
 * Returns empty string if target is invalid or already in the past.
 */
export function formatTimeRemainingVi(targetIso, nowMs = Date.now()) {
  if (!targetIso) return "";
  const targetMs = new Date(targetIso).getTime();
  if (!Number.isFinite(targetMs) || targetMs <= nowMs) return "";
  const diffMin = Math.floor((targetMs - nowMs) / 60_000);
  if (diffMin < 60) return `Còn khoảng ${Math.max(1, diffMin)} phút`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) {
    const remMin = diffMin % 60;
    return remMin > 0 ? `Còn ${diffHours} giờ ${remMin} phút` : `Còn ${diffHours} giờ`;
  }
  const diffDays = Math.floor(diffHours / 24);
  const remHours = diffHours % 24;
  return remHours > 0 ? `Còn ${diffDays} ngày ${remHours} giờ` : `Còn ${diffDays} ngày`;
}

/**
 * Exclude DRAFT / SENDING defensively from candidate offer reads.
 */
export function isCandidateOfferVisible(offer) {
  if (!offer) return false;
  const st = String(offer.publicOfferStatus || "").toUpperCase();
  return st !== "DRAFT" && st !== "SENDING";
}

/**
 * Determine whether candidate can accept/decline an offer.
 */
export function canRespondToOffer(offer, nowMs = Date.now()) {
  if (!offer) return { allowed: false, reason: "Không tìm thấy thông tin thư mời nhận việc." };
  const status = String(offer.publicOfferStatus || "").toUpperCase();
  if (status === "ACCEPTED") {
    return { allowed: false, reason: "Bạn đã chấp nhận thư mời nhận việc này." };
  }
  if (status === "DECLINED") {
    return { allowed: false, reason: "Bạn đã từ chối thư mời nhận việc này." };
  }
  if (status === "WITHDRAWN") {
    return { allowed: false, reason: "Nhà tuyển dụng đã thu hồi thư mời nhận việc này." };
  }
  if (status === "EXPIRED") {
    return { allowed: false, reason: "Thư mời nhận việc đã quá hạn phản hồi." };
  }
  if (status !== "SENT") {
    return { allowed: false, reason: "Thư mời hiện không ở trạng thái cho phép phản hồi." };
  }
  if (offer.responseDeadline) {
    const deadlineMs = new Date(offer.responseDeadline).getTime();
    if (Number.isFinite(deadlineMs) && deadlineMs <= nowMs) {
      return { allowed: false, reason: "Thư mời nhận việc đã quá hạn phản hồi." };
    }
  }
  return { allowed: true, reason: "" };
}

/**
 * Classify backend errors for interview/offer mutations without auto-retrying PATCH.
 */
export function classifyRecruitmentError(err, entity = "offer") {
  const status = Number(err?.status || 0);
  const code = String(err?.code || "").toUpperCase();
  const raw = String(err?.message || "").toLowerCase();
  const label = entity === "interview" ? "lịch phỏng vấn" : "thư mời nhận việc";

  if (status === 401) {
    return {
      kind: "AUTH",
      shouldRefetch: false,
      message: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại để tiếp tục.",
    };
  }
  if (status === 403) {
    return {
      kind: "FORBIDDEN",
      shouldRefetch: false,
      message: `Bạn không có quyền thao tác trên ${label} này.`,
    };
  }
  if (status === 404) {
    return {
      kind: "NOT_FOUND",
      shouldRefetch: true,
      message: `Không tìm thấy ${label} hoặc dữ liệu đã thay đổi. Hệ thống đang tải lại trạng thái mới nhất.`,
    };
  }
  if (status === 409 || code.includes("409")) {
    if (raw.includes("expir") || raw.includes("hết hạn")) {
      return {
        kind: "EXPIRED",
        shouldRefetch: true,
        message: "Thư mời nhận việc đã hết hạn phản hồi. Trạng thái mới nhất đã được cập nhật.",
      };
    }
    if (raw.includes("withdraw") || raw.includes("thu hồi") || raw.includes("cancel") || raw.includes("hủy")) {
      return {
        kind: "WITHDRAWN",
        shouldRefetch: true,
        message: `Trạng thái ${label} vừa được nhà tuyển dụng thay đổi hoặc thu hồi. Vui lòng kiểm tra lại thông tin mới nhất.`,
      };
    }
    return {
      kind: "CONFLICT",
      shouldRefetch: true,
      message: err?.message || `Trạng thái ${label} vừa thay đổi ở phiên khác. Vui lòng kiểm tra lại dữ liệu mới nhất.`,
    };
  }
  return {
    kind: "UNKNOWN",
    shouldRefetch: false,
    message:
      err?.message ||
      `Không thể xác nhận phản hồi lúc này do lỗi kết nối. Vui lòng tải lại để kiểm tra xem phản hồi đã được ghi nhận hay chưa.`,
  };
}

/**
 * Pure RFC 5545 .ics calendar file generator for a valid scheduled interview.
 * No external API calls, no private data sent anywhere.
 */
export function buildInterviewIcs(interview) {
  if (!interview?.scheduledStart) return "";
  const start = new Date(interview.scheduledStart);
  if (Number.isNaN(start.getTime())) return "";
  const end = interview.scheduledEnd
    ? new Date(interview.scheduledEnd)
    : new Date(start.getTime() + 60 * 60 * 1000);

  const fmtUtc = (d) =>
    d
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}Z$/, "Z");

  const escapeIcs = (text = "") =>
    String(text)
      .replace(/\\/g, "\\\\")
      .replace(/\n/g, "\\n")
      .replace(/,/g, "\\,")
      .replace(/;/g, "\\;");

  const summary = escapeIcs(
    `Phỏng vấn: ${interview.jobTitle || "Vị trí ứng tuyển"}${interview.companyName ? ` - ${interview.companyName}` : ""}`
  );
  const location = escapeIcs(interview.meetingUrl || interview.location || "");
  const descParts = [
    interview.roundName ? `Vòng phỏng vấn: ${interview.roundName}` : null,
    interview.companyName ? `Doanh nghiệp: ${interview.companyName}` : null,
    interview.meetingUrl ? `Link tham gia: ${interview.meetingUrl}` : null,
    interview.location ? `Địa điểm: ${interview.location}` : null,
    interview.instructions ? `Hướng dẫn: ${interview.instructions}` : null,
  ].filter(Boolean);

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//TimViecNhanh//CandidateInterview//VI",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:tvn-interview-${interview.interviewId || Date.now()}@timviecnhanh.local`,
    `DTSTAMP:${fmtUtc(new Date())}`,
    `DTSTART:${fmtUtc(start)}`,
    `DTEND:${fmtUtc(Number.isNaN(end.getTime()) ? new Date(start.getTime() + 3600000) : end)}`,
    `SUMMARY:${summary}`,
    location ? `LOCATION:${location}` : null,
    descParts.length ? `DESCRIPTION:${escapeIcs(descParts.join("\n"))}` : null,
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .filter(Boolean)
    .join("\r\n");
}

function buildQuery(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v === undefined || v === null || v === "" || v === "ALL") return;
    qs.set(k, String(v));
  });
  const str = qs.toString();
  return str ? `?${str}` : "";
}

export async function fetchCandidateRecruitmentSummary(session, signal) {
  return apiRequest("/api/candidates/me/recruitment-summary", { session, signal });
}

export async function fetchCandidateInterviews(params = {}, session, signal) {
  return apiRequest(`/api/candidates/me/interviews${buildQuery(params)}`, { session, signal });
}

export async function fetchCandidateInterviewDetail(id, session, signal) {
  return apiRequest(`/api/candidates/me/interviews/${encodeURIComponent(id)}`, { session, signal });
}

export async function confirmCandidateInterview(id, reason, session) {
  const trimmed = typeof reason === "string" ? reason.trim() : "";
  return apiRequest(`/api/candidates/me/interviews/${encodeURIComponent(id)}/confirm`, {
    method: "PATCH",
    body: trimmed ? { reason: trimmed } : {},
    session,
  });
}

export async function declineCandidateInterview(id, reason, session) {
  const trimmed = typeof reason === "string" ? reason.trim() : "";
  return apiRequest(`/api/candidates/me/interviews/${encodeURIComponent(id)}/decline`, {
    method: "PATCH",
    body: trimmed ? { reason: trimmed } : {},
    session,
  });
}

export async function fetchCandidateOffers(params = {}, session, signal) {
  return apiRequest(`/api/candidates/me/offers${buildQuery(params)}`, { session, signal });
}

export async function fetchCandidateOfferDetail(id, session, signal) {
  return apiRequest(`/api/candidates/me/offers/${encodeURIComponent(id)}`, { session, signal });
}

export async function acceptCandidateOffer(id, reason, session) {
  const trimmed = typeof reason === "string" ? reason.trim() : "";
  return apiRequest(`/api/candidates/me/offers/${encodeURIComponent(id)}/accept`, {
    method: "PATCH",
    body: trimmed ? { reason: trimmed } : {},
    session,
  });
}

export async function declineCandidateOffer(id, reason, session) {
  const trimmed = typeof reason === "string" ? reason.trim() : "";
  return apiRequest(`/api/candidates/me/offers/${encodeURIComponent(id)}/decline`, {
    method: "PATCH",
    body: trimmed ? { reason: trimmed } : {},
    session,
  });
}
