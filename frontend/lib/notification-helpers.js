import { apiRequest } from "./apiClient.js";

export const NOTIFICATION_TYPE_META = {
  APPLICATION_NEW: { label: "Hồ sơ mới", group: "application", tone: "primary" },
  APPLICATION_WITHDRAWN: { label: "Ứng viên rút đơn", group: "application", tone: "warning" },
  APPLICATION_STATUS_UPDATED: { label: "Cập nhật đơn ứng tuyển", group: "application", tone: "primary" },
  INVITATION_RECEIVED: { label: "Lời mời ứng tuyển", group: "invitation", tone: "primary" },
  INVITATION_CANCELLED: { label: "Lời mời đã thu hồi", group: "invitation", tone: "danger" },
  INVITATION_RESPONDED: { label: "Phản hồi lời mời", group: "invitation", tone: "success" },
  INTERVIEW_SCHEDULED: { label: "Lịch phỏng vấn mới", group: "interview", tone: "primary" },
  INTERVIEW_RESCHEDULED: { label: "Đổi lịch phỏng vấn", group: "interview", tone: "warning" },
  INTERVIEW_CANCELLED: { label: "Hủy lịch phỏng vấn", group: "interview", tone: "danger" },
  INTERVIEW_CANDIDATE_CONFIRMED: { label: "Ứng viên xác nhận lịch", group: "interview", tone: "success" },
  INTERVIEW_CANDIDATE_DECLINED: { label: "Ứng viên từ chối lịch", group: "interview", tone: "danger" },
  INTERVIEW_COMPLETED: { label: "Hoàn tất phỏng vấn", group: "interview", tone: "success" },
  OFFER_SENT: { label: "Thư mời nhận việc", group: "offer", tone: "success" },
  OFFER_WITHDRAWN: { label: "Thu hồi thư mời", group: "offer", tone: "danger" },
  OFFER_ACCEPTED: { label: "Chấp nhận thư mời", group: "offer", tone: "success" },
  OFFER_DECLINED: { label: "Từ chối thư mời", group: "offer", tone: "warning" },
  OFFER_EXPIRED: { label: "Thư mời hết hạn", group: "offer", tone: "neutral" },
  HIRED: { label: "Xác nhận tuyển dụng", group: "hired", tone: "success" },
};

export const CANDIDATE_TYPE_FILTERS = [
  { id: "ALL", label: "Tất cả loại" },
  { id: "INTERVIEW_SCHEDULED", label: "Lịch phỏng vấn mới" },
  { id: "INTERVIEW_RESCHEDULED", label: "Đổi lịch phỏng vấn" },
  { id: "INTERVIEW_CANCELLED", label: "Hủy phỏng vấn" },
  { id: "OFFER_SENT", label: "Thư mời nhận việc" },
  { id: "OFFER_WITHDRAWN", label: "Thu hồi thư mời" },
  { id: "INVITATION_RECEIVED", label: "Lời mời ứng tuyển" },
  { id: "INVITATION_CANCELLED", label: "Thu hồi lời mời" },
  { id: "HIRED", label: "Xác nhận tuyển dụng" },
];

export const RECRUITER_TYPE_FILTERS = [
  { id: "ALL", label: "Tất cả loại" },
  { id: "APPLICATION_NEW", label: "Hồ sơ mới" },
  { id: "APPLICATION_WITHDRAWN", label: "Ứng viên rút đơn" },
  { id: "INTERVIEW_CANDIDATE_CONFIRMED", label: "Xác nhận phỏng vấn" },
  { id: "INTERVIEW_CANDIDATE_DECLINED", label: "Từ chối phỏng vấn" },
  { id: "OFFER_ACCEPTED", label: "Chấp nhận thư mời" },
  { id: "OFFER_DECLINED", label: "Từ chối thư mời" },
  { id: "INVITATION_RESPONDED", label: "Phản hồi lời mời" },
];

export function isNotificationRoleSupported(role) {
  return role === "CANDIDATE" || role === "RECRUITER";
}

export function getNotificationTypeMeta(type) {
  const key = String(type || "").toUpperCase();
  return NOTIFICATION_TYPE_META[key] || { label: "Thông báo hệ thống", group: "system", tone: "neutral" };
}

export function formatUnreadBadge(count) {
  const n = Number(count || 0);
  if (!Number.isFinite(n) || n <= 0) return "";
  if (n > 99) return "99+";
  return String(Math.floor(n));
}

function sanitizeResourceId(id) {
  if (id === null || id === undefined) return null;
  const s = String(id).trim();
  return /^\d+$/.test(s) ? s : null;
}

/**
 * Deterministic, safe internal deep-link resolver.
 * Never parses URLs from message text and never navigates to external hosts.
 */
export function resolveNotificationRoute(notification, role) {
  const fallback = role === "RECRUITER" ? "/recruiter/notifications" : "/notifications";
  if (!notification) return fallback;

  const rType = String(notification.resourceType || "").toUpperCase();
  const rId = sanitizeResourceId(notification.resourceId);

  if (role === "RECRUITER") {
    if (rType === "APPLICATION") {
      return rId ? `/recruiter/applications?app=${rId}` : "/recruiter/applications";
    }
    if (rType === "INTERVIEW") {
      return rId ? `/recruiter/interviews?id=${rId}` : "/recruiter/interviews";
    }
    if (rType === "OFFER") {
      return rId ? `/recruiter/offers?id=${rId}` : "/recruiter/offers";
    }
    if (rType === "INVITATION") {
      return rId ? `/recruiter/invitations?id=${rId}` : "/recruiter/invitations";
    }
    return fallback;
  }

  // CANDIDATE
  if (rType === "INTERVIEW") {
    return rId ? `/my-jobs/interviews?id=${rId}` : "/my-jobs/interviews";
  }
  if (rType === "OFFER") {
    return rId ? `/my-jobs/offers?id=${rId}` : "/my-jobs/offers";
  }
  if (rType === "INVITATION") {
    return rId ? `/notifications?tab=invitations&invitationId=${rId}` : "/notifications?tab=invitations";
  }
  if (rType === "APPLICATION") {
    return rId ? `/my-jobs?app=${rId}` : "/my-jobs";
  }
  return fallback;
}

export function formatRelativeTimeVi(isoDate, nowMs = Date.now()) {
  if (!isoDate) return "—";
  const dt = new Date(isoDate);
  const ms = dt.getTime();
  if (Number.isNaN(ms)) return "—";
  const diffSec = Math.floor((nowMs - ms) / 1000);
  if (diffSec < 60) return "Vừa xong";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} giờ trước`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay === 1) return "Hôm qua";
  if (diffDay < 7) return `${diffDay} ngày trước`;
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(dt);
}

export function formatExactDateTimeVi(isoDate) {
  if (!isoDate) return "—";
  const dt = new Date(isoDate);
  if (Number.isNaN(dt.getTime())) return "—";
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour12: false,
  }).format(dt);
}

/**
 * Group notifications into Hôm nay / Hôm qua / Trong tuần / Trước đó while strictly preserving server page order.
 */
export function groupNotificationsByTime(items = [], nowMs = Date.now()) {
  if (!Array.isArray(items) || items.length === 0) return [];
  const tz = "Asia/Ho_Chi_Minh";
  const dayKey = (d) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

  const nowDate = new Date(nowMs);
  const todayKey = dayKey(nowDate);
  const yesterdayKey = dayKey(new Date(nowMs - 86_400_000));
  const weekCutoff = nowMs - 7 * 86_400_000;

  const groups = [];
  const byKey = new Map();

  for (const item of items) {
    const dt = item?.createdAt ? new Date(item.createdAt) : null;
    const valid = dt && !Number.isNaN(dt.getTime());
    let bucketId = "earlier";
    let bucketLabel = "Trước đó";
    if (valid) {
      const k = dayKey(dt);
      if (k === todayKey) {
        bucketId = "today";
        bucketLabel = "Hôm nay";
      } else if (k === yesterdayKey) {
        bucketId = "yesterday";
        bucketLabel = "Hôm qua";
      } else if (dt.getTime() >= weekCutoff) {
        bucketId = "week";
        bucketLabel = "Trong tuần";
      }
    }
    if (!byKey.has(bucketId)) {
      const grp = { id: bucketId, label: bucketLabel, items: [] };
      byKey.set(bucketId, grp);
      groups.push(grp);
    }
    byKey.get(bucketId).items.push(item);
  }
  return groups;
}

export function buildNotificationQuery(params = {}) {
  const qs = new URLSearchParams();
  if (params.read === true || params.read === "true") qs.set("read", "true");
  else if (params.read === false || params.read === "false") qs.set("read", "false");
  if (params.type && params.type !== "ALL") qs.set("type", String(params.type));
  if (params.page !== undefined && params.page !== null) qs.set("page", String(Math.max(0, Number(params.page) || 0)));
  if (params.size !== undefined && params.size !== null) qs.set("size", String(Math.max(1, Number(params.size) || 20)));
  const str = qs.toString();
  return str ? `?${str}` : "";
}

export function applyMarkReadLocally(items, id, readAt) {
  const ts = readAt || new Date().toISOString();
  return (Array.isArray(items) ? items : []).map((item) =>
    item.id === id ? { ...item, readAt: item.readAt || ts } : item
  );
}

export function computeUnreadAfterMarkRead(currentCount, wasUnread) {
  const cur = Math.max(0, Number(currentCount || 0));
  if (!wasUnread) return cur;
  return Math.max(0, cur - 1);
}

export async function fetchUnreadCount(session, signal) {
  const res = await apiRequest("/api/notifications/me/unread-count", { session, signal });
  const n = Number(typeof res === "object" && res !== null ? res.count ?? res.unreadCount ?? 0 : res);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
}

export async function fetchNotifications(params = {}, session, signal) {
  return apiRequest(`/api/notifications/me${buildNotificationQuery(params)}`, { session, signal });
}

export async function markNotificationRead(id, session) {
  return apiRequest(`/api/notifications/${encodeURIComponent(id)}/read`, {
    method: "PATCH",
    body: {},
    session,
  });
}

export async function markAllNotificationsRead(session) {
  return apiRequest("/api/notifications/me/read-all", {
    method: "PATCH",
    body: {},
    session,
  });
}
