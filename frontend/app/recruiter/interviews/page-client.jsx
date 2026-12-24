"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Calendar,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  List,
  MapPin,
  MessageSquareText,
  RefreshCw,
  Star,
  Video,
  XCircle,
} from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  Card,
  Field,
  Input,
  Modal,
  PageHeader,
  PortalDrawer,
  PortalEmptyState,
  PortalErrorState,
  PortalSkeleton,
  PortalStatCard,
  Select,
  Textarea,
} from "@/components/portal-ui";
import {
  addInterviewFeedback,
  cancelInterview,
  completeInterview,
  loadInterviewFeedback,
  loadRecruiterInterviews,
  rescheduleInterview,
  validateInterviewInput,
} from "@/lib/ats-workflow";
import {
  cx,
  EVALUATION_RECOMMENDATION,
  formatDateTime,
  INTERVIEW_STATUS,
} from "@/lib/format";
import { formatInterviewSubtitle, formatRecommendationBadge } from "@/lib/admin-metrics";
import { useSession } from "@/lib/hooks";
import { toast, useStore } from "@/lib/store";

const RANGE_OPTIONS = [
  { key: "default", label: "Mặc định (-7 đến +30 ngày)", daysBack: 7, daysForward: 30 },
  { key: "7d", label: "7 ngày tới", daysBack: 0, daysForward: 7 },
  { key: "90d", label: "90 ngày tới", daysBack: 7, daysForward: 90 },
  { key: "180d", label: "6 tháng gần đây & tới", daysBack: 60, daysForward: 120 },
];

function startOfWeek(date) {
  const d = new Date(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function toDayKey(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "unknown";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function formatDayHeading(dayKey) {
  const [y, m, d] = dayKey.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const todayKey = toDayKey(new Date().toISOString());
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowKey = toDayKey(tomorrow.toISOString());
  const formatted = dt.toLocaleDateString("vi-VN", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" });
  if (dayKey === todayKey) return `Hôm nay · ${formatted}`;
  if (dayKey === tomorrowKey) return `Ngày mai · ${formatted}`;
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

function formatTimeOnly(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "--:--";
  return d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
}

function toLocalDateTimeInput(iso) {
  const d = iso ? new Date(iso) : new Date(Date.now() + 86400_000);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function RecruiterInterviewsClient() {
  const session = useSession("RECRUITER");
  const jobs = useStore((s) => s.jobs);

  const [viewMode, setViewMode] = useState("agenda"); // agenda | week | month
  const [rangeKey, setRangeKey] = useState("default");
  const [statusFilter, setStatusFilter] = useState("");
  const [jobFilter, setJobFilter] = useState("");
  const [weekAnchor, setWeekAnchor] = useState(() => startOfWeek(new Date()));
  const [monthAnchor, setMonthAnchor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [detailInterview, setDetailInterview] = useState(null);

  const [interviews, setInterviews] = useState([]);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  // Modals
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [rescheduleForm, setRescheduleForm] = useState({
    scheduledAt: "",
    timeZone: "Asia/Ho_Chi_Minh",
    durationMinutes: 60,
    meetingUrl: "",
    location: "",
    reason: "",
  });
  const [rescheduleErrors, setRescheduleErrors] = useState({});
  const [rescheduleConflict, setRescheduleConflict] = useState(false);

  const [actionModal, setActionModal] = useState({ open: false, type: null, interview: null, reason: "" });
  const [feedbackModal, setFeedbackModal] = useState({ open: false, interview: null, items: [], loading: false });
  const [feedbackForm, setFeedbackForm] = useState({
    rating: 4,
    recommendation: "YES",
    strengths: "",
    concerns: "",
    notes: "",
  });
  const [submitting, setSubmitting] = useState(false);

  const companyId = session?.companyId;
  const companyJobs = useMemo(
    () => jobs.filter((j) => !companyId || String(j.companyId) === String(companyId)),
    [jobs, companyId]
  );

  const buildQueryParams = useCallback(() => {
    const params = { page: 0, size: 50 };
    if (viewMode === "week") {
      const fromDate = new Date(weekAnchor);
      const toDate = new Date(weekAnchor);
      toDate.setDate(toDate.getDate() + 7);
      params.from = fromDate.toISOString();
      params.to = toDate.toISOString();
    } else if (viewMode === "month") {
      const firstOfMonth = new Date(monthAnchor.getFullYear(), monthAnchor.getMonth(), 1);
      const gridStart = startOfWeek(firstOfMonth);
      const gridEnd = new Date(gridStart);
      gridEnd.setDate(gridEnd.getDate() + 42);
      params.from = gridStart.toISOString();
      params.to = gridEnd.toISOString();
    } else {
      const opt = RANGE_OPTIONS.find((r) => r.key === rangeKey) || RANGE_OPTIONS[0];
      const fromDate = new Date(Date.now() - opt.daysBack * 86400_000);
      const toDate = new Date(Date.now() + opt.daysForward * 86400_000);
      params.from = fromDate.toISOString();
      params.to = toDate.toISOString();
    }
    if (statusFilter) params.status = statusFilter;
    if (jobFilter) params.jobId = jobFilter;
    return params;
  }, [viewMode, weekAnchor, monthAnchor, rangeKey, statusFilter, jobFilter]);

  const fetchInterviews = useCallback(
    async ({ silent = false } = {}) => {
      if (!session) return;
      if (silent) setRefreshing(true);
      else setLoading(true);
      setError("");

      try {
        const data = await loadRecruiterInterviews(session, buildQueryParams());
        const list = Array.isArray(data?.content) ? data.content : [];
        setInterviews(list);
        setTotalElements(Number(data?.totalElements ?? list.length));
      } catch (err) {
        setError(err?.message || "Không thể tải danh sách lịch phỏng vấn.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [session, buildQueryParams]
  );

  const sessionId = session?.id;
  const accessToken = session?.accessToken;

  useEffect(() => {
    if (!sessionId || !accessToken) return undefined;
    let active = true;
    loadRecruiterInterviews({ id: sessionId, accessToken }, buildQueryParams())
      .then((data) => {
        if (!active) return;
        const list = Array.isArray(data?.content) ? data.content : [];
        setInterviews(list);
        setTotalElements(Number(data?.totalElements ?? list.length));
        setError("");
      })
      .catch((err) => {
        if (active) setError(err?.message || "Không thể tải danh sách lịch phỏng vấn.");
      })
      .finally(() => {
        if (active) {
          setLoading(false);
          setRefreshing(false);
        }
      });
    return () => { active = false; };
  }, [sessionId, accessToken, buildQueryParams]);

  const counts = useMemo(() => {
    const scheduled = interviews.filter((i) => i.status === "SCHEDULED").length;
    const completed = interviews.filter((i) => i.status === "COMPLETED").length;
    const cancelled = interviews.filter((i) => i.status === "CANCELLED").length;
    return { scheduled, completed, cancelled };
  }, [interviews]);

  const groupedByDay = useMemo(() => {
    const map = new Map();
    const sorted = [...interviews].sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt));
    for (const item of sorted) {
      const k = toDayKey(item.scheduledAt);
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(item);
    }
    return Array.from(map.entries());
  }, [interviews]);

  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(weekAnchor);
      d.setDate(d.getDate() + i);
      const key = toDayKey(d.toISOString());
      return {
        key,
        date: d,
        shortDay: d.toLocaleDateString("vi-VN", { weekday: "short" }),
        dayNum: d.getDate(),
        isToday: key === toDayKey(new Date().toISOString()),
        items: interviews
          .filter((item) => toDayKey(item.scheduledAt) === key)
          .sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt)),
      };
    });
  }, [weekAnchor, interviews]);

  const monthCells = useMemo(() => {
    const first = new Date(monthAnchor.getFullYear(), monthAnchor.getMonth(), 1);
    const start = startOfWeek(first);
    const todayKey = toDayKey(new Date().toISOString());
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start);
      d.setDate(d.getDate() + i);
      const key = toDayKey(d.toISOString());
      return {
        key,
        dayNum: d.getDate(),
        inCurrentMonth: d.getMonth() === monthAnchor.getMonth(),
        isToday: key === todayKey,
        items: interviews
          .filter((item) => toDayKey(item.scheduledAt) === key)
          .sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt)),
      };
    });
  }, [monthAnchor, interviews]);

  const openReschedule = (interview) => {
    setRescheduleTarget(interview);
    setRescheduleErrors({});
    setRescheduleConflict(false);
    setRescheduleForm({
      scheduledAt: toLocalDateTimeInput(interview.scheduledAt),
      timeZone: interview.timeZone || "Asia/Ho_Chi_Minh",
      durationMinutes: interview.durationMinutes || 60,
      meetingUrl: interview.meetingUrl || "",
      location: interview.location || "",
      reason: "",
    });
  };

  const handleRescheduleSubmit = async (e) => {
    e.preventDefault();
    if (!rescheduleTarget) return;
    const isoScheduledAt = rescheduleForm.scheduledAt ? new Date(rescheduleForm.scheduledAt).toISOString() : "";
    const check = validateInterviewInput({
      roundName: rescheduleTarget.roundName || "Phỏng vấn",
      scheduledAt: isoScheduledAt,
      durationMinutes: rescheduleForm.durationMinutes,
      meetingUrl: rescheduleForm.meetingUrl,
      location: rescheduleForm.location,
    });
    const nextErrors = { ...check.errors };
    if (!rescheduleForm.reason.trim()) {
      nextErrors.reason = "Vui lòng nhập lý do đổi lịch phỏng vấn.";
    }
    setRescheduleErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      await rescheduleInterview(session, rescheduleTarget.id, {
        scheduledAt: isoScheduledAt,
        timeZone: rescheduleForm.timeZone || "Asia/Ho_Chi_Minh",
        durationMinutes: Number(rescheduleForm.durationMinutes),
        meetingUrl: rescheduleForm.meetingUrl.trim() || null,
        location: rescheduleForm.location.trim() || null,
        expectedUpdatedAt: rescheduleTarget.updatedAt || rescheduleTarget.createdAt || null,
        reason: rescheduleForm.reason.trim(),
      });
      toast("Đã cập nhật lịch phỏng vấn.", "success");
      setRescheduleTarget(null);
      setRescheduleConflict(false);
      fetchInterviews({ silent: true });
    } catch (err) {
      if (err?.status === 409 || err?.code === "JOB_409") {
        setRescheduleConflict(true);
        toast("Lịch phỏng vấn đã được cập nhật ở phiên khác. Vui lòng tải lại trước khi lưu.", "warning");
      } else {
        toast(err?.message || "Không thể đổi lịch phỏng vấn.", "danger");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteOrCancel = async (e) => {
    e.preventDefault();
    if (!actionModal.interview) return;
    if (!actionModal.reason.trim()) {
      toast("Vui lòng nhập lý do / ghi chú xác nhận.", "warning");
      return;
    }
    setSubmitting(true);
    try {
      if (actionModal.type === "complete") {
        await completeInterview(session, actionModal.interview.id, actionModal.reason);
        toast("Đã đánh dấu hoàn tất phỏng vấn.", "success");
      } else {
        await cancelInterview(session, actionModal.interview.id, actionModal.reason);
        toast("Đã hủy lịch phỏng vấn.", "success");
      }
      setActionModal({ open: false, type: null, interview: null, reason: "" });
      fetchInterviews({ silent: true });
    } catch (err) {
      toast(err?.message || "Thao tác thất bại.", "danger");
    } finally {
      setSubmitting(false);
    }
  };

  const openFeedback = async (interview) => {
    setFeedbackModal({ open: true, interview, items: [], loading: true });
    setFeedbackForm({ rating: 4, recommendation: "YES", strengths: "", concerns: "", notes: "" });
    try {
      const list = await loadInterviewFeedback(session, interview.id);
      setFeedbackModal((prev) => ({ ...prev, items: Array.isArray(list) ? list : [], loading: false }));
    } catch (err) {
      setFeedbackModal((prev) => ({ ...prev, loading: false }));
      toast(err?.message || "Không tải được nhận xét phỏng vấn.", "danger");
    }
  };

  const handleFeedbackSubmit = async (e) => {
    e.preventDefault();
    if (!feedbackModal.interview) return;
    setSubmitting(true);
    try {
      await addInterviewFeedback(session, feedbackModal.interview.id, {
        rating: Number(feedbackForm.rating),
        recommendation: feedbackForm.recommendation,
        strengths: feedbackForm.strengths.trim() || null,
        concerns: feedbackForm.concerns.trim() || null,
        notes: feedbackForm.notes.trim() || null,
      });
      toast("Đã lưu nhận xét buổi phỏng vấn.", "success");
      const list = await loadInterviewFeedback(session, feedbackModal.interview.id);
      setFeedbackModal((prev) => ({ ...prev, items: Array.isArray(list) ? list : [] }));
      setFeedbackForm({ rating: 4, recommendation: "YES", strengths: "", concerns: "", notes: "" });
    } catch (err) {
      toast(err?.message || "Không thể gửi nhận xét.", "danger");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Lịch phỏng vấn"
        subtitle="Theo dõi, đổi lịch, hoàn tất và ghi nhận nhận xét phỏng vấn cho tất cả tin tuyển dụng của doanh nghiệp."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => fetchInterviews({ silent: true })} disabled={refreshing}>
              <RefreshCw className={cx("size-4", refreshing && "animate-spin")} aria-hidden="true" />
              Làm mới
            </Button>
            <Link href="/recruiter/applications">
              <Button size="sm">Mở ATS để lên lịch</Button>
            </Link>
          </div>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <PortalStatCard
          label="Tổng lịch trong kỳ"
          value={totalElements}
          icon={CalendarClock}
          tone="primary"
          onClick={() => setStatusFilter("")}
        />
        <PortalStatCard
          label="Đã lên lịch"
          value={counts.scheduled}
          icon={Clock}
          tone="warning"
          onClick={() => setStatusFilter("SCHEDULED")}
        />
        <PortalStatCard
          label="Đã hoàn tất"
          value={counts.completed}
          icon={CheckCircle2}
          tone="success"
          onClick={() => setStatusFilter("COMPLETED")}
        />
        <PortalStatCard
          label="Đã hủy"
          value={counts.cancelled}
          icon={XCircle}
          tone="neutral"
          onClick={() => setStatusFilter("CANCELLED")}
        />
      </div>

      <Card className="mb-5 p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>Bấm vào thẻ thống kê phía trên để lọc nhanh theo trạng thái lịch.</span>
          <Badge tone="neutral">Múi giờ: Asia/Ho_Chi_Minh (GMT+7)</Badge>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setViewMode("agenda")}
              className={cx(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                viewMode === "agenda" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
              )}
            >
              <List className="size-3.5" aria-hidden="true" />
              Theo ngày
            </button>
            <button
              type="button"
              onClick={() => setViewMode("week")}
              className={cx(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                viewMode === "week" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
              )}
            >
              <Calendar className="size-3.5" aria-hidden="true" />
              Lịch tuần
            </button>
            <button
              type="button"
              onClick={() => setViewMode("month")}
              className={cx(
                "hidden sm:inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                viewMode === "month" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
              )}
            >
              <CalendarDays className="size-3.5" aria-hidden="true" />
              Lịch tháng
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {viewMode === "agenda" ? (
              <Select
                aria-label="Khoảng thời gian"
                value={rangeKey}
                onChange={(e) => setRangeKey(e.target.value)}
                className="w-auto min-w-[200px]"
              >
                {RANGE_OPTIONS.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            ) : viewMode === "month" ? (
              <div className="flex items-center gap-1.5">
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label="Tháng trước"
                  onClick={() => setMonthAnchor((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))}
                >
                  <ChevronLeft className="size-4" aria-hidden="true" />
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    const now = new Date();
                    setMonthAnchor(new Date(now.getFullYear(), now.getMonth(), 1));
                  }}
                >
                  {monthAnchor.toLocaleDateString("vi-VN", { month: "long", year: "numeric" })}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label="Tháng sau"
                  onClick={() => setMonthAnchor((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))}
                >
                  <ChevronRight className="size-4" aria-hidden="true" />
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label="Tuần trước"
                  onClick={() => setWeekAnchor((prev) => new Date(prev.getTime() - 7 * 86400_000))}
                >
                  <ChevronLeft className="size-4" aria-hidden="true" />
                </Button>
                <Button variant="secondary" size="sm" onClick={() => setWeekAnchor(startOfWeek(new Date()))}>
                  Tuần này
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label="Tuần sau"
                  onClick={() => setWeekAnchor((prev) => new Date(prev.getTime() + 7 * 86400_000))}
                >
                  <ChevronRight className="size-4" aria-hidden="true" />
                </Button>
              </div>
            )}

            <Select
              aria-label="Lọc theo trạng thái"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-auto min-w-[155px]"
            >
              <option value="">Tất cả trạng thái</option>
              <option value="SCHEDULED">Đã lên lịch</option>
              <option value="COMPLETED">Đã hoàn tất</option>
              <option value="CANCELLED">Đã hủy</option>
            </Select>

            <Select
              aria-label="Lọc theo tin tuyển dụng"
              value={jobFilter}
              onChange={(e) => setJobFilter(e.target.value)}
              className="w-auto min-w-[190px] max-w-[260px]"
            >
              <option value="">Tất cả tin tuyển dụng</option>
              {companyJobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.title}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </Card>

      {loading ? (
        <Card className="p-6"><PortalSkeleton lines={5} /></Card>
      ) : error ? (
        <PortalErrorState title="Không tải được lịch phỏng vấn" description={error} onRetry={() => fetchInterviews()} />
      ) : viewMode === "month" ? (
        <Card className="overflow-hidden">
          <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50/80 text-center text-xs font-semibold text-slate-500">
            {["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((d) => (
              <div key={d} className="py-2.5">{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 divide-x divide-y divide-slate-100">
            {monthCells.map((cell) => (
              <div
                key={cell.key}
                className={cx(
                  "min-h-[108px] p-2 transition-colors",
                  cell.inCurrentMonth ? "bg-white" : "bg-slate-50/50 text-slate-400"
                )}
              >
                <div className="mb-1.5 flex items-center justify-between">
                  <span
                    className={cx(
                      "inline-flex size-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums",
                      cell.isToday ? "bg-primary-600 text-white" : cell.inCurrentMonth ? "text-slate-700" : "text-slate-400"
                    )}
                  >
                    {cell.dayNum}
                  </span>
                  {cell.items.length > 0 && (
                    <span className="text-[10px] font-medium text-slate-400">{cell.items.length} lịch</span>
                  )}
                </div>
                <div className="space-y-1">
                  {cell.items.slice(0, 3).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setDetailInterview(item)}
                      className="block w-full truncate rounded-md border border-primary-100 bg-primary-50/70 px-1.5 py-1 text-left text-[11px] font-medium text-primary-900 transition-colors hover:bg-primary-100"
                    >
                      <span className="tabular-nums font-semibold">{formatTimeOnly(item.scheduledAt)}</span>{" "}
                      {item.roundName}
                    </button>
                  ))}
                  {cell.items.length > 3 && (
                    <p className="text-[10px] font-medium text-slate-500">+{cell.items.length - 3} lịch khác</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      ) : viewMode === "week" ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-7">
          {weekDays.map((day) => (
            <div
              key={day.key}
              className={cx(
                "flex min-h-[220px] flex-col rounded-2xl border bg-white p-3",
                day.isToday ? "border-primary-300 ring-1 ring-primary-200" : "border-slate-200"
              )}
            >
              <div className="mb-2.5 flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="text-xs font-medium uppercase text-slate-500">{day.shortDay}</span>
                <span
                  className={cx(
                    "inline-flex size-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums",
                    day.isToday ? "bg-primary-600 text-white" : "text-slate-700"
                  )}
                >
                  {day.dayNum}
                </span>
              </div>
              <div className="flex flex-1 flex-col gap-2">
                {day.items.length === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-400">Trống</p>
                ) : (
                  day.items.map((item) => {
                    const st = INTERVIEW_STATUS[item.status] || { label: item.status, tone: "neutral" };
                    return (
                      <div
                        key={item.id}
                        className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-2 text-xs transition-colors hover:border-primary-200 hover:bg-white"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-semibold tabular-nums text-slate-800">{formatTimeOnly(item.scheduledAt)}</span>
                          <Badge tone={st.tone}>{st.label}</Badge>
                        </div>
                        <p className="mt-1 line-clamp-1 font-medium text-slate-900">{item.roundName}</p>
                        <p className="line-clamp-1 text-[11px] text-slate-500">{item.jobTitle || `Tin #${item.jobId}`}</p>
                        <div className="mt-2 flex flex-wrap gap-1">
                          {item.status === "SCHEDULED" && (
                            <button
                              type="button"
                              onClick={() => openReschedule(item)}
                              className="rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-primary-700 ring-1 ring-slate-200 hover:bg-primary-50"
                            >
                              Đổi lịch
                            </button>
                          )}
                          {item.status === "COMPLETED" && (
                            <button
                              type="button"
                              onClick={() => openFeedback(item)}
                              className="rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-emerald-700 ring-1 ring-slate-200 hover:bg-emerald-50"
                            >
                              Nhận xét
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          ))}
        </div>
      ) : groupedByDay.length === 0 ? (
        <PortalEmptyState
          icon={CalendarClock}
          title="Chưa có lịch phỏng vấn nào trong khoảng thời gian này"
          description="Bạn có thể tạo lịch phỏng vấn mới từ chi tiết hồ sơ ứng viên ở giai đoạn Sàng lọc, Tiềm năng hoặc Phỏng vấn trong ATS."
          action={
            <Link href="/recruiter/applications">
              <Button>Đi tới quản lý hồ sơ ATS</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-5">
          {groupedByDay.map(([dayKey, items]) => (
            <section key={dayKey} aria-label={formatDayHeading(dayKey)}>
              <h2 className="mb-2.5 text-sm font-semibold text-slate-700">{formatDayHeading(dayKey)}</h2>
              <div className="space-y-2.5">
                {items.map((item) => {
                  const st = INTERVIEW_STATUS[item.status] || { label: item.status, tone: "neutral" };
                  return (
                    <Card key={item.id} className="p-4">
                      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                        <div className="flex items-start gap-3.5">
                          <div className="w-20 shrink-0 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-center">
                            <div className="text-sm font-semibold tabular-nums text-slate-900">
                              {formatTimeOnly(item.scheduledAt)}
                            </div>
                            <div className="text-[11px] text-slate-500">{item.durationMinutes} phút</div>
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-sm font-semibold text-slate-900">{item.roundName}</h3>
                              <Badge tone={st.tone}>{st.label}</Badge>
                            </div>
                            <p className="mt-0.5 text-xs text-slate-600">
                              Vị trí: <span className="font-medium text-slate-800">{item.jobTitle || `Tin #${item.jobId}`}</span> · Hồ sơ #{item.applicationId}
                            </p>
                            <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                              {item.meetingUrl && (
                                <a
                                  href={item.meetingUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-primary-700 hover:underline"
                                >
                                  <Video className="size-3.5" aria-hidden="true" />
                                  Phòng họp trực tuyến
                                  <ExternalLink className="size-3" aria-hidden="true" />
                                </a>
                              )}
                              {item.location && (
                                <span className="inline-flex items-center gap-1">
                                  <MapPin className="size-3.5 text-slate-400" aria-hidden="true" />
                                  {item.location}
                                </span>
                              )}
                            </div>
                            {item.internalNotes && (
                              <p className="mt-1.5 text-xs text-slate-500">Ghi chú nội bộ: {item.internalNotes}</p>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {item.status === "SCHEDULED" && (
                            <>
                              <Button variant="secondary" size="sm" onClick={() => openReschedule(item)}>
                                Đổi lịch
                              </Button>
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => setActionModal({ open: true, type: "complete", interview: item, reason: "" })}
                              >
                                Hoàn tất
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setActionModal({ open: true, type: "cancel", interview: item, reason: "" })}
                              >
                                Hủy
                              </Button>
                            </>
                          )}
                          {item.status === "COMPLETED" && (
                            <Button variant="secondary" size="sm" onClick={() => openFeedback(item)}>
                              <MessageSquareText className="size-3.5" aria-hidden="true" />
                              Nhận xét
                            </Button>
                          )}
                          <Link href={`/recruiter/applications?app=${item.applicationId}`}>
                            <Button variant="ghost" size="sm">
                              Xem hồ sơ
                            </Button>
                          </Link>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Reschedule Modal */}
      <Modal
        open={Boolean(rescheduleTarget)}
        onClose={() => !submitting && setRescheduleTarget(null)}
        title="Đổi lịch phỏng vấn"
        description={formatInterviewSubtitle(rescheduleTarget)}
      >
        <form onSubmit={handleRescheduleSubmit} className="space-y-4">
          {rescheduleConflict && (
            <Alert
              tone="warning"
              title="Phát hiện xung đột cập nhật đồng thời (409)"
              action={
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={async () => {
                    await fetchInterviews({ silent: true });
                    setRescheduleConflict(false);
                    toast("Đã tải dữ liệu mới nhất. Kiểm tra lại và nhấn Xác nhận đổi lịch.", "info");
                  }}
                >
                  Tải lại lịch mới nhất
                </Button>
              }
            >
              Lịch phỏng vấn vừa được thay đổi bởi một phiên khác. Nội dung bạn đang nhập được giữ nguyên để tránh mất dữ liệu.
            </Alert>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Thời gian mới" required error={rescheduleErrors.scheduledAt}>
              <Input
                type="datetime-local"
                value={rescheduleForm.scheduledAt}
                onChange={(e) => setRescheduleForm((f) => ({ ...f, scheduledAt: e.target.value }))}
              />
            </Field>
            <Field label="Thời lượng (phút)" required error={rescheduleErrors.durationMinutes}>
              <Input
                type="number"
                min={15}
                max={480}
                value={rescheduleForm.durationMinutes}
                onChange={(e) => setRescheduleForm((f) => ({ ...f, durationMinutes: e.target.value }))}
              />
            </Field>
          </div>
          <Field label="Đường dẫn họp trực tuyến (HTTPS)" error={rescheduleErrors.meetingUrl}>
            <Input
              type="url"
              placeholder="https://meet.google.com/..."
              value={rescheduleForm.meetingUrl}
              onChange={(e) => setRescheduleForm((f) => ({ ...f, meetingUrl: e.target.value }))}
            />
          </Field>
          <Field label="Địa điểm phỏng vấn (nếu trực tiếp)" error={rescheduleErrors.location}>
            <Input
              placeholder="Văn phòng công ty..."
              value={rescheduleForm.location}
              onChange={(e) => setRescheduleForm((f) => ({ ...f, location: e.target.value }))}
            />
          </Field>
          <Field label="Lý do đổi lịch" required error={rescheduleErrors.reason}>
            <Textarea
              rows={2}
              placeholder="Ví dụ: Điều chỉnh theo lịch trống của hội đồng phỏng vấn..."
              value={rescheduleForm.reason}
              onChange={(e) => setRescheduleForm((f) => ({ ...f, reason: e.target.value }))}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setRescheduleTarget(null)} disabled={submitting}>
              Hủy
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Đang cập nhật…" : "Xác nhận đổi lịch"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Complete / Cancel Modal */}
      <Modal
        open={actionModal.open}
        onClose={() => !submitting && setActionModal({ open: false, type: null, interview: null, reason: "" })}
        title={actionModal.type === "complete" ? "Xác nhận hoàn tất phỏng vấn" : "Xác nhận hủy lịch phỏng vấn"}
        description={actionModal.interview ? `${actionModal.interview.roundName} · ${formatDateTime(actionModal.interview.scheduledAt)}` : ""}
      >
        <form onSubmit={handleCompleteOrCancel} className="space-y-4">
          <Field label={actionModal.type === "complete" ? "Ghi chú hoàn tất" : "Lý do hủy lịch"} required>
            <Textarea
              rows={3}
              placeholder={
                actionModal.type === "complete"
                  ? "Ví dụ: Đã hoàn tất buổi phỏng vấn kỹ thuật cùng ứng viên."
                  : "Ví dụ: Ứng viên đề nghị chuyển sang tuần sau."
              }
              value={actionModal.reason}
              onChange={(e) => setActionModal((prev) => ({ ...prev, reason: e.target.value }))}
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setActionModal({ open: false, type: null, interview: null, reason: "" })}
              disabled={submitting}
            >
              Đóng
            </Button>
            <Button type="submit" variant={actionModal.type === "cancel" ? "danger" : "primary"} disabled={submitting}>
              {submitting ? "Đang xử lý…" : actionModal.type === "complete" ? "Xác nhận hoàn tất" : "Xác nhận hủy"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Interview Detail Drawer */}
      <PortalDrawer
        open={Boolean(detailInterview)}
        onClose={() => setDetailInterview(null)}
        title={detailInterview?.roundName || "Chi tiết buổi phỏng vấn"}
        description={detailInterview ? `${detailInterview.jobTitle || `Tin #${detailInterview.jobId}`} · Hồ sơ #${detailInterview.applicationId}` : ""}
      >
        {detailInterview && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Trạng thái</span>
              <Badge tone={(INTERVIEW_STATUS[detailInterview.status] || { tone: "neutral" }).tone}>
                {(INTERVIEW_STATUS[detailInterview.status] || { label: detailInterview.status }).label}
              </Badge>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2 text-xs">
              <div><strong>Thời gian:</strong> {formatDateTime(detailInterview.scheduledAt)} ({detailInterview.timeZone || "Asia/Ho_Chi_Minh"})</div>
              <div><strong>Thời lượng:</strong> {detailInterview.durationMinutes} phút</div>
              {detailInterview.meetingUrl && (
                <div>
                  <strong>Phòng họp:</strong>{" "}
                  <a href={detailInterview.meetingUrl} target="_blank" rel="noopener noreferrer" className="text-primary-700 hover:underline">
                    {detailInterview.meetingUrl}
                  </a>
                </div>
              )}
              {detailInterview.location && <div><strong>Địa điểm:</strong> {detailInterview.location}</div>}
              {detailInterview.internalNotes && <div><strong>Ghi chú nội bộ:</strong> {detailInterview.internalNotes}</div>}
            </div>
            <div className="flex flex-wrap gap-2 pt-2">
              {detailInterview.status === "SCHEDULED" && (
                <>
                  <Button size="sm" variant="secondary" onClick={() => { openReschedule(detailInterview); setDetailInterview(null); }}>
                    Đổi lịch
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => { setActionModal({ open: true, type: "complete", interview: detailInterview, reason: "" }); setDetailInterview(null); }}>
                    Hoàn tất
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => { setActionModal({ open: true, type: "cancel", interview: detailInterview, reason: "" }); setDetailInterview(null); }}>
                    Hủy lịch
                  </Button>
                </>
              )}
              {detailInterview.status === "COMPLETED" && (
                <Button size="sm" variant="secondary" onClick={() => { openFeedback(detailInterview); setDetailInterview(null); }}>
                  Nhận xét phỏng vấn
                </Button>
              )}
              <Link href={`/recruiter/applications?app=${detailInterview.applicationId}`}>
                <Button size="sm" variant="ghost">Mở hồ sơ ATS</Button>
              </Link>
            </div>
          </div>
        )}
      </PortalDrawer>

      {/* Feedback Modal */}
      <Modal
        open={feedbackModal.open}
        onClose={() => !submitting && setFeedbackModal({ open: false, interview: null, items: [], loading: false })}
        title="Nhận xét buổi phỏng vấn"
        description={formatInterviewSubtitle(feedbackModal.interview)}
      >
        <div className="space-y-4">
          {feedbackModal.loading ? (
            <PortalSkeleton lines={2} />
          ) : feedbackModal.items.length > 0 ? (
            <div className="space-y-2.5">
              {feedbackModal.items.map((fb) => {
                const rec = EVALUATION_RECOMMENDATION[fb.recommendation] || formatRecommendationBadge(fb.recommendation);
                return (
                  <div key={fb.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
                        <Star className="size-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
                        {fb.rating}/5
                      </span>
                      <Badge tone={rec.tone}>{rec.label}</Badge>
                    </div>
                    {fb.strengths && <p className="mt-1.5 text-slate-700"><strong>Điểm mạnh:</strong> {fb.strengths}</p>}
                    {fb.concerns && <p className="mt-1 text-slate-700"><strong>Cần lưu ý:</strong> {fb.concerns}</p>}
                    {fb.notes && <p className="mt-1 text-slate-600">{fb.notes}</p>}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-slate-500">Chưa có nhận xét nào cho buổi phỏng vấn này.</p>
          )}

          <form onSubmit={handleFeedbackSubmit} className="space-y-3 border-t border-slate-100 pt-3">
            <p className="text-xs font-semibold text-slate-800">Thêm nhận xét của bạn (mỗi nhà tuyển dụng gửi 1 lần)</p>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Điểm đánh giá (1-5)">
                <Select
                  value={feedbackForm.rating}
                  onChange={(e) => setFeedbackForm((f) => ({ ...f, rating: Number(e.target.value) }))}
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>{n} sao</option>
                  ))}
                </Select>
              </Field>
              <Field label="Khuyến nghị">
                <Select
                  value={feedbackForm.recommendation}
                  onChange={(e) => setFeedbackForm((f) => ({ ...f, recommendation: e.target.value }))}
                >
                  {Object.entries(EVALUATION_RECOMMENDATION).map(([k, v]) => (
                    <option key={k} value={k}>{v.label}</option>
                  ))}
                </Select>
              </Field>
            </div>
            <Field label="Điểm mạnh">
              <Input
                value={feedbackForm.strengths}
                onChange={(e) => setFeedbackForm((f) => ({ ...f, strengths: e.target.value }))}
                placeholder="Kiến thức nền tảng, giao tiếp..."
              />
            </Field>
            <Field label="Điểm cần lưu ý">
              <Input
                value={feedbackForm.concerns}
                onChange={(e) => setFeedbackForm((f) => ({ ...f, concerns: e.target.value }))}
                placeholder="Kinh nghiệm thực tế, mức lương kỳ vọng..."
              />
            </Field>
            <Field label="Ghi chú tổng kết">
              <Textarea
                rows={2}
                value={feedbackForm.notes}
                onChange={(e) => setFeedbackForm((f) => ({ ...f, notes: e.target.value }))}
              />
            </Field>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setFeedbackModal({ open: false, interview: null, items: [], loading: false })}
                disabled={submitting}
              >
                Đóng
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Đang lưu…" : "Gửi nhận xét"}
              </Button>
            </div>
          </form>
        </div>
      </Modal>
    </>
  );
}
