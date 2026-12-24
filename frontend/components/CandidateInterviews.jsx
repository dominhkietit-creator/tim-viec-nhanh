"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Building2,
  CalendarClock,
  CalendarPlus,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Loader2,
  MapPin,
  RefreshCw,
  Sparkles,
  Video,
  X,
  XCircle,
} from "lucide-react";
import {
  buildInterviewIcs,
  CANDIDATE_RESPONSE_META,
  canRespondToInterview,
  classifyRecruitmentError,
  confirmCandidateInterview,
  declineCandidateInterview,
  fetchCandidateInterviewDetail,
  fetchCandidateInterviews,
  formatDateTimeVn,
  formatInterviewSchedule,
  formatTimeRemainingVi,
  INTERVIEW_STATUS_META,
  INTERVIEW_TYPE_META,
  isInterviewPast,
} from "@/lib/candidate-recruitment";
import { toast, useStore } from "@/lib/store";
import CandidatePage, { CandidateState, patchCandidateSummaryCache } from "./CandidatePage";

const TONE_CLASSES = {
  neutral: "border-slate-200 bg-slate-100 text-slate-700",
  primary: "border-sky-200 bg-sky-50 text-[#0369A1]",
  warning: "border-amber-200 bg-amber-50 text-amber-800",
  success: "border-emerald-200 bg-emerald-50 text-emerald-700",
  danger: "border-red-200 bg-red-50 text-red-700",
};

const FILTER_OPTIONS = [
  { id: "ALL", label: "Tất cả" },
  { id: "AWAITING", label: "Chờ xác nhận" },
  { id: "CONFIRMED", label: "Đã xác nhận" },
  { id: "UPCOMING", label: "Sắp tới" },
  { id: "COMPLETED", label: "Đã hoàn thành" },
  { id: "CANCELLED", label: "Đã hủy" },
  { id: "PAST", label: "Đã qua" },
];

function isSafeHttpsUrl(url) {
  if (!url || typeof url !== "string") return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export default function CandidateInterviews() {
  const params = useSearchParams();
  const session = useStore((s) => s.session);
  const ready = useStore((s) => s.ready);
  const isCandidate = session?.role === "CANDIDATE" && Boolean(session?.accessToken);

  const deepInterviewId = params.get("id");
  const deepApplicationId = params.get("applicationId");
  const nextPath = "/my-jobs/interviews" + (params.size ? `?${params.toString()}` : "");

  return (
    <CandidatePage
      title="Lịch phỏng vấn"
      current="/my-jobs/interviews"
      description="Theo dõi lịch hẹn phỏng vấn, xem thông tin buổi hẹn và gửi xác nhận tham gia."
      navigation={isCandidate}
    >
      {!ready && <InterviewsSkeleton />}
      {ready && !session && (
        <CandidateState
          icon={CalendarClock}
          title="Quản lý lịch phỏng vấn"
          detail="Đăng nhập tài khoản ứng viên để xem lịch phỏng vấn và xác nhận thời gian tham gia."
          href={`/login?next=${encodeURIComponent(nextPath)}`}
          action="Đăng nhập"
        />
      )}
      {ready && session && !isCandidate && (
        <CandidateState
          icon={CalendarClock}
          title="Khu vực dành cho ứng viên"
          detail="Tài khoản hiện tại không phải vai trò Ứng viên."
          href="/"
          action="Về trang chủ"
        />
      )}
      {ready && isCandidate && (
        <InterviewsBody
          key={session.id}
          session={session}
          deepInterviewId={deepInterviewId}
          deepApplicationId={deepApplicationId}
        />
      )}
    </CandidatePage>
  );
}

function InterviewsBody({ session, deepInterviewId, deepApplicationId }) {
  const [items, setItems] = useState([]);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(0);
  const [filter, setFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Detail modal/drawer
  const [detail, setDetail] = useState({ open: false, item: null, loading: false, error: "" });
  // Confirm / Decline modal
  const [actionModal, setActionModal] = useState({ open: false, mode: "confirm", item: null, reason: "", error: "" });
  const [submitting, setSubmitting] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const submittingRef = useRef(false);
  const detailReqRef = useRef(0);

  const loadList = useCallback(
    async (targetPage = page, signal) => {
      setLoading(true);
      setError("");
      try {
        const query = { page: targetPage, size: 20 };
        if (deepApplicationId) query.applicationId = deepApplicationId;
        const res = await fetchCandidateInterviews(query, session, signal);
        if (signal?.aborted) return;
        const list = Array.isArray(res?.content) ? res.content : Array.isArray(res) ? res : [];
        setItems(list);
        setTotalElements(Number(res?.totalElements ?? list.length));
        setTotalPages(Math.max(1, Number(res?.totalPages ?? 1)));
      } catch (err) {
        if (signal?.aborted) return;
        setError(err?.message || "Không thể tải danh sách lịch phỏng vấn.");
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [page, deepApplicationId, session]
  );

  useEffect(() => {
    const abort = new AbortController();
    loadList(page, abort.signal);
    return () => abort.abort();
  }, [loadList, page]);

  const openDetail = useCallback(
    async (interview) => {
      const id = interview?.interviewId ?? interview;
      if (!id) return;
      const seq = ++detailReqRef.current;
      setDetail({
        open: true,
        item: typeof interview === "object" ? interview : null,
        loading: true,
        error: "",
      });
      try {
        const fresh = await fetchCandidateInterviewDetail(id, session);
        if (detailReqRef.current !== seq) return;
        setDetail({ open: true, item: fresh, loading: false, error: "" });
        setItems((prev) => prev.map((it) => (it.interviewId === fresh.interviewId ? fresh : it)));
      } catch (err) {
        if (detailReqRef.current !== seq) return;
        setDetail((prev) => ({
          ...prev,
          loading: false,
          error: err?.message || "Không thể tải chi tiết lịch phỏng vấn.",
        }));
      }
    },
    [session]
  );

  useEffect(() => {
    if (deepInterviewId) {
      openDetail(deepInterviewId);
    }
  }, [deepInterviewId, openDetail]);

  const filteredItems = useMemo(() => {
    const now = Date.now();
    return items.filter((item) => {
      const status = String(item.interviewStatus || "").toUpperCase();
      const resp = String(item.candidateResponse || "PENDING").toUpperCase();
      const past = isInterviewPast(item, now);
      if (filter === "AWAITING") return status === "SCHEDULED" && resp === "PENDING" && !past;
      if (filter === "CONFIRMED") return status === "SCHEDULED" && resp === "CONFIRMED";
      if (filter === "UPCOMING") return status === "SCHEDULED" && !past;
      if (filter === "COMPLETED") return status === "COMPLETED";
      if (filter === "CANCELLED") return status === "CANCELLED";
      if (filter === "PAST") return past && status !== "CANCELLED";
      return true;
    });
  }, [items, filter]);

  const openActionModal = (mode, item) => {
    setActionModal({ open: true, mode, item, reason: "", error: "" });
  };

  const handleDownloadIcs = (interview) => {
    const ics = buildInterviewIcs(interview);
    if (!ics) return;
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    try {
      const a = document.createElement("a");
      a.href = url;
      a.download = `lich-phong-van-${interview.interviewId || "tvn"}.ics`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  };

  const submitAction = async () => {
    if (submittingRef.current || !actionModal.item) return;
    submittingRef.current = true;
    setSubmitting(true);
    setActionModal((prev) => ({ ...prev, error: "" }));

    const target = actionModal.item;
    const isConfirm = actionModal.mode === "confirm";
    const wasPending = String(target.candidateResponse || "PENDING").toUpperCase() === "PENDING";

    try {
      const updated = isConfirm
        ? await confirmCandidateInterview(target.interviewId, actionModal.reason, session)
        : await declineCandidateInterview(target.interviewId, actionModal.reason, session);

      setItems((prev) => prev.map((it) => (it.interviewId === updated.interviewId ? updated : it)));
      setDetail((prev) =>
        prev.open && prev.item?.interviewId === updated.interviewId ? { ...prev, item: updated } : prev
      );
      if (wasPending) {
        patchCandidateSummaryCache(session.id, (s) => ({
          ...s,
          interviewsAwaitingResponse: Math.max(0, Number(s.interviewsAwaitingResponse || 0) - 1),
        }));
      }
      setActionModal({ open: false, mode: "confirm", item: null, reason: "", error: "" });
      toast(
        isConfirm
          ? "Đã xác nhận tham gia buổi phỏng vấn."
          : "Đã gửi phản hồi từ chối lịch phỏng vấn. Đơn ứng tuyển của bạn vẫn được giữ nguyên."
      );
    } catch (err) {
      const classified = classifyRecruitmentError(err, "interview");
      setActionModal((prev) => ({ ...prev, error: classified.message }));
      if (classified.shouldRefetch) {
        // Authoritative refetch without retrying the PATCH
        fetchCandidateInterviewDetail(target.interviewId, session)
          .then((fresh) => {
            setItems((prev) => prev.map((it) => (it.interviewId === fresh.interviewId ? fresh : it)));
            setDetail((prev) =>
              prev.open && prev.item?.interviewId === fresh.interviewId ? { ...prev, item: fresh } : prev
            );
          })
          .catch(() => {});
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Filter bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Lọc lịch phỏng vấn">
          {FILTER_OPTIONS.map((opt) => {
            const active = filter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(opt.id)}
                className={`inline-flex min-h-[36px] items-center rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? "bg-[#12263F] text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-500">
          {deepApplicationId && (
            <Link
              href="/my-jobs/interviews"
              className="rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 font-semibold text-[#0369A1] hover:bg-sky-100"
            >
              Đang lọc theo đơn #{deepApplicationId} · Xem tất cả
            </Link>
          )}
          <button
            type="button"
            onClick={() => loadList(page)}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw size={13} aria-hidden="true" />
            Làm mới
          </button>
        </div>
      </div>

      {loading && <InterviewsSkeleton />}

      {!loading && error && (
        <div className="flex flex-col items-start gap-3 rounded-2xl border border-red-200 bg-red-50/70 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 text-sm text-red-800">
            <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => loadList(page)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-red-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-red-700 cursor-pointer"
          >
            Thử lại
          </button>
        </div>
      )}

      {!loading && !error && filteredItems.length === 0 && (
        <CandidateState
          icon={CalendarClock}
          title={items.length === 0 ? "Chưa có lịch phỏng vấn nào" : "Không có lịch phỏng vấn phù hợp bộ lọc"}
          detail={
            items.length === 0
              ? "Khi nhà tuyển dụng lên lịch phỏng vấn cho hồ sơ của bạn, thông tin buổi hẹn sẽ xuất hiện tại đây."
              : "Hãy chọn bộ lọc khác hoặc quay lại xem toàn bộ lịch hẹn."
          }
          href={items.length === 0 ? "/my-jobs" : undefined}
          action={items.length === 0 ? "Xem đơn ứng tuyển" : undefined}
        />
      )}

      {!loading && !error && filteredItems.length > 0 && (
        <div className="space-y-3">
          {filteredItems.map((item) => {
            const schedule = formatInterviewSchedule(item.scheduledStart, item.scheduledEnd, item.timezone);
            const statusMeta = INTERVIEW_STATUS_META[item.interviewStatus] || {
              label: "Đã lên lịch",
              tone: "neutral",
            };
            const respMeta = CANDIDATE_RESPONSE_META[item.candidateResponse || "PENDING"] || CANDIDATE_RESPONSE_META.PENDING;
            const typeMeta = INTERVIEW_TYPE_META[item.interviewType] || INTERVIEW_TYPE_META.OTHER;
            const respondCheck = canRespondToInterview(item);

            return (
              <article
                key={item.interviewId}
                className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs transition-[border-color,box-shadow] hover:border-sky-200 hover:shadow-sm sm:p-5"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${TONE_CLASSES[statusMeta.tone]}`}
                      >
                        Trạng thái lịch: {statusMeta.label}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${TONE_CLASSES[respMeta.tone]}`}
                      >
                        Phản hồi của bạn: {respMeta.label}
                      </span>
                      {item.roundName && (
                        <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                          {item.roundName}
                        </span>
                      )}
                    </div>

                    <div>
                      <h2 className="text-base font-extrabold text-[#12263F] sm:text-lg [overflow-wrap:anywhere]">
                        {item.jobTitle || "Vị trí ứng tuyển"}
                      </h2>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs font-semibold text-slate-600 sm:text-sm">
                        <Building2 size={14} className="shrink-0 text-slate-400" aria-hidden="true" />
                        <span className="truncate">{item.companyName || "Doanh nghiệp tuyển dụng"}</span>
                      </p>
                    </div>

                    <div className="grid grid-cols-1 gap-2 rounded-xl bg-slate-50/90 p-3 text-xs text-slate-700 sm:grid-cols-2">
                      <div className="flex items-start gap-2">
                        <Clock size={15} className="mt-0.5 shrink-0 text-[#0284C7]" aria-hidden="true" />
                        <div>
                          <div className="font-bold text-[#12263F] capitalize">{schedule.dateText}</div>
                          <div className="text-slate-600">
                            {schedule.timeRange} · {schedule.tzLabel}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-start gap-2">
                        {item.interviewType === "ONLINE" ? (
                          <Video size={15} className="mt-0.5 shrink-0 text-[#0284C7]" aria-hidden="true" />
                        ) : (
                          <MapPin size={15} className="mt-0.5 shrink-0 text-[#0284C7]" aria-hidden="true" />
                        )}
                        <div className="min-w-0">
                          <div className="font-bold text-[#12263F]">{typeMeta.label}</div>
                          <div className="truncate text-slate-600">
                            {item.meetingUrl || item.location || "Xem chi tiết buổi phỏng vấn"}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2 sm:w-44 sm:flex-col sm:items-stretch">
                    <button
                      type="button"
                      onClick={() => openDetail(item)}
                      className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-[#12263F] transition-colors hover:bg-slate-50 cursor-pointer"
                    >
                      Xem chi tiết
                      <ArrowRight size={14} aria-hidden="true" />
                    </button>

                    {respondCheck.allowed && item.candidateResponse !== "CONFIRMED" && (
                      <button
                        type="button"
                        onClick={() => openActionModal("confirm", item)}
                        className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0284C7] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#0369A1] cursor-pointer"
                      >
                        <CheckCircle2 size={14} aria-hidden="true" />
                        Xác nhận tham gia
                      </button>
                    )}

                    {respondCheck.allowed && item.candidateResponse !== "DECLINED" && (
                      <button
                        type="button"
                        onClick={() => openActionModal("decline", item)}
                        className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50/70 px-3.5 py-2 text-xs font-bold text-red-700 transition-colors hover:bg-red-100/70 cursor-pointer"
                      >
                        <XCircle size={14} aria-hidden="true" />
                        Từ chối lịch
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}

          {totalPages > 1 && (
            <div className="flex items-center justify-between rounded-2xl border border-slate-200/90 bg-white px-4 py-3 text-xs text-slate-600">
              <span>
                Trang {page + 1} / {totalPages} ({totalElements} lịch phỏng vấn)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-40 cursor-pointer"
                >
                  Trang trước
                </button>
                <button
                  type="button"
                  disabled={page + 1 >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-40 cursor-pointer"
                >
                  Trang sau
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Detail Drawer */}
      {detail.open && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Chi tiết lịch phỏng vấn"
        >
          <div
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px]"
            onClick={() => setDetail({ open: false, item: null, loading: false, error: "" })}
          />
          <div className="relative z-10 flex h-full w-full max-w-lg flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="text-base font-extrabold text-[#12263F]">Chi tiết lịch phỏng vấn</h2>
                {detail.item?.roundName && (
                  <p className="text-xs font-medium text-slate-500">{detail.item.roundName}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setDetail({ open: false, item: null, loading: false, error: "" })}
                aria-label="Đóng chi tiết lịch phỏng vấn"
                className="inline-flex size-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
              {detail.loading && !detail.item && (
                <div className="flex items-center gap-2 py-8 text-sm text-slate-500">
                  <Loader2 size={16} className="animate-spin" />
                  Đang tải thông tin buổi phỏng vấn…
                </div>
              )}

              {detail.error && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs font-medium text-red-700">
                  {detail.error}
                </div>
              )}

              {detail.item && (() => {
                const it = detail.item;
                const schedule = formatInterviewSchedule(it.scheduledStart, it.scheduledEnd, it.timezone);
                const statusMeta = INTERVIEW_STATUS_META[it.interviewStatus] || { label: "Đã lên lịch", tone: "neutral" };
                const respMeta = CANDIDATE_RESPONSE_META[it.candidateResponse || "PENDING"] || CANDIDATE_RESPONSE_META.PENDING;
                const typeMeta = INTERVIEW_TYPE_META[it.interviewType] || INTERVIEW_TYPE_META.OTHER;
                const respondCheck = canRespondToInterview(it);
                const countdown =
                  it.interviewStatus === "SCHEDULED" ? formatTimeRemainingVi(it.scheduledStart) : "";

                const copyMeetingUrl = async () => {
                  if (!it.meetingUrl || typeof navigator === "undefined" || !navigator.clipboard) return;
                  try {
                    await navigator.clipboard.writeText(it.meetingUrl);
                    setCopiedLink(true);
                    toast("Đã sao chép đường dẫn cuộc họp.");
                    setTimeout(() => setCopiedLink(false), 2000);
                  } catch {
                    toast("Không thể sao chép tự động, vui lòng bôi đen đường dẫn.", "danger");
                  }
                };

                return (
                  <>
                    <div className="rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4">
                      <div className="flex flex-wrap gap-2">
                        <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${TONE_CLASSES[statusMeta.tone]}`}>
                          Lịch hẹn: {statusMeta.label}
                        </span>
                        <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${TONE_CLASSES[respMeta.tone]}`}>
                          Phản hồi: {respMeta.label}
                        </span>
                        {countdown && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#0369A1]">
                            <Clock size={11} aria-hidden="true" />
                            {countdown}
                          </span>
                        )}
                      </div>
                      <h3 className="mt-2.5 text-lg font-extrabold text-[#12263F]">{it.jobTitle || "Vị trí ứng tuyển"}</h3>
                      <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-slate-600">
                        <Building2 size={15} className="text-slate-400" aria-hidden="true" />
                        {it.companyName || "Doanh nghiệp tuyển dụng"}
                      </p>
                    </div>

                    <dl className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-4 text-sm">
                      <div>
                        <dt className="text-xs font-bold uppercase tracking-wider text-slate-400">Thời gian</dt>
                        <dd className="mt-1 font-bold capitalize text-[#12263F]">{schedule.dateText}</dd>
                        <dd className="text-xs text-slate-600">
                          {schedule.timeRange} · {schedule.tzLabel}
                        </dd>
                      </div>

                      <div className="border-t border-slate-100 pt-3">
                        <dt className="text-xs font-bold uppercase tracking-wider text-slate-400">Hình thức</dt>
                        <dd className="mt-1 font-semibold text-[#12263F]">{typeMeta.label}</dd>
                      </div>

                      {it.meetingUrl && (
                        <div className="border-t border-slate-100 pt-3">
                          <div className="flex items-center justify-between gap-2">
                            <dt className="text-xs font-bold uppercase tracking-wider text-slate-400">Link cuộc họp</dt>
                            <button
                              type="button"
                              onClick={copyMeetingUrl}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-slate-600 hover:border-sky-200 hover:bg-sky-50 hover:text-[#0369A1] cursor-pointer"
                            >
                              {copiedLink ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
                              <span>{copiedLink ? "Đã sao chép" : "Sao chép link"}</span>
                            </button>
                          </div>
                          <dd className="mt-1">
                            {isSafeHttpsUrl(it.meetingUrl) ? (
                              <a
                                href={it.meetingUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 break-all font-semibold text-[#0284C7] hover:underline"
                              >
                                <span>{it.meetingUrl}</span>
                                <ExternalLink size={14} className="shrink-0" aria-hidden="true" />
                              </a>
                            ) : (
                              <span className="break-all text-slate-700">{it.meetingUrl}</span>
                            )}
                          </dd>
                        </div>
                      )}

                      {it.location && (
                        <div className="border-t border-slate-100 pt-3">
                          <dt className="text-xs font-bold uppercase tracking-wider text-slate-400">Địa điểm</dt>
                          <dd className="mt-1 text-slate-700 [overflow-wrap:anywhere]">{it.location}</dd>
                        </div>
                      )}

                      {it.instructions && (
                        <div className="border-t border-slate-100 pt-3">
                          <dt className="text-xs font-bold uppercase tracking-wider text-slate-400">Hướng dẫn cho ứng viên</dt>
                          <dd className="mt-1 whitespace-pre-line text-slate-700">{it.instructions}</dd>
                        </div>
                      )}

                      {it.candidateResponseAt && (
                        <div className="border-t border-slate-100 pt-3">
                          <dt className="text-xs font-bold uppercase tracking-wider text-slate-400">Lịch sử phản hồi của bạn</dt>
                          <dd className="mt-1 text-xs text-slate-600">
                            {respMeta.label} lúc {formatDateTimeVn(it.candidateResponseAt, it.timezone)}
                          </dd>
                          {it.candidateResponseReason && (
                            <dd className="mt-1 rounded-lg bg-slate-50 p-2.5 text-xs text-slate-700">
                              Ghi chú: {it.candidateResponseReason}
                            </dd>
                          )}
                        </div>
                      )}
                    </dl>

                    <div className="flex flex-wrap items-center gap-2">
                      {it.interviewStatus === "SCHEDULED" && (
                        <button
                          type="button"
                          onClick={() => handleDownloadIcs(it)}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <CalendarPlus size={14} aria-hidden="true" />
                          Thêm vào lịch (.ics)
                        </button>
                      )}
                      {it.applicationId && (
                        <Link
                          href={`/my-jobs?app=${it.applicationId}`}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-1.5 text-xs font-bold text-[#0369A1] hover:bg-sky-100"
                        >
                          Xem đơn ứng tuyển liên quan
                          <ArrowRight size={13} aria-hidden="true" />
                        </Link>
                      )}
                      <Link
                        href="/ai-studio"
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50 px-3.5 py-1.5 text-xs font-bold text-violet-700 hover:bg-violet-100"
                      >
                        <Sparkles size={13} aria-hidden="true" />
                        Luyện phỏng vấn AI
                      </Link>
                    </div>

                    {it.interviewStatus === "SCHEDULED" && (
                      <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 text-xs text-slate-600 space-y-1">
                        <div className="font-bold text-[#12263F]">Gợi ý chuẩn bị trước buổi hẹn</div>
                        <p>
                          Kiểm tra lại CV đã nộp, chuẩn bị 1–2 dự án tiêu biểu và vào phòng họp (hoặc đến địa điểm) trước 10 phút.
                        </p>
                      </div>
                    )}

                    {!respondCheck.allowed && (
                      <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                        <AlertTriangle size={15} className="mt-0.5 shrink-0 text-slate-400" aria-hidden="true" />
                        <span>{respondCheck.reason}</span>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>

            {detail.item && canRespondToInterview(detail.item).allowed && (
              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 px-5 py-3.5">
                {detail.item.candidateResponse !== "DECLINED" && (
                  <button
                    type="button"
                    onClick={() => openActionModal("decline", detail.item)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-bold text-red-700 hover:bg-red-100 cursor-pointer"
                  >
                    <XCircle size={14} aria-hidden="true" />
                    Từ chối lịch
                  </button>
                )}
                {detail.item.candidateResponse !== "CONFIRMED" && (
                  <button
                    type="button"
                    onClick={() => openActionModal("confirm", detail.item)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#0284C7] px-4 py-2 text-xs font-bold text-white hover:bg-[#0369A1] cursor-pointer"
                  >
                    <CheckCircle2 size={14} aria-hidden="true" />
                    Xác nhận tham gia
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Confirm / Decline Modal */}
      {actionModal.open && actionModal.item && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={actionModal.mode === "confirm" ? "Xác nhận tham gia phỏng vấn" : "Từ chối lịch phỏng vấn"}
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px]"
            onClick={() => !submitting && setActionModal({ open: false, mode: "confirm", item: null, reason: "", error: "" })}
          />
          <div className="relative z-10 w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-base font-extrabold text-[#12263F]">
                {actionModal.mode === "confirm" ? "Xác nhận tham gia phỏng vấn" : "Từ chối lịch phỏng vấn"}
              </h3>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setActionModal({ open: false, mode: "confirm", item: null, reason: "", error: "" })}
                aria-label="Đóng hộp thoại"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            {(() => {
              const schedule = formatInterviewSchedule(
                actionModal.item.scheduledStart,
                actionModal.item.scheduledEnd,
                actionModal.item.timezone
              );
              return (
                <div className="mt-3 rounded-xl border border-slate-200/80 bg-slate-50 p-3.5 text-xs space-y-1">
                  <div className="font-bold text-[#12263F]">{actionModal.item.jobTitle}</div>
                  <div className="text-slate-600">{actionModal.item.companyName}</div>
                  <div className="pt-1 font-semibold capitalize text-[#0369A1]">
                    {schedule.dateText} · {schedule.timeRange}
                  </div>
                </div>
              );
            })()}

            {actionModal.mode === "decline" && (
              <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                Lưu ý: Từ chối lịch hẹn này chỉ phản hồi về khung giờ phỏng vấn và <strong>không tự động rút đơn ứng tuyển</strong> của bạn.
              </p>
            )}

            <div className="mt-3.5">
              <label htmlFor="interview-response-reason" className="block text-xs font-bold text-slate-700">
                {actionModal.mode === "confirm" ? "Lời nhắn cho nhà tuyển dụng (không bắt buộc)" : "Lý do từ chối lịch (không bắt buộc)"}
              </label>
              <textarea
                id="interview-response-reason"
                rows={3}
                maxLength={500}
                value={actionModal.reason}
                onChange={(e) => setActionModal((prev) => ({ ...prev, reason: e.target.value }))}
                placeholder={
                  actionModal.mode === "confirm"
                    ? "Ví dụ: Tôi xác nhận sẽ tham gia đúng giờ."
                    : "Ví dụ: Tôi có lịch học/công việc trùng khung giờ này."
                }
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/15"
              />
            </div>

            {actionModal.error && (
              <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700">
                {actionModal.error}
              </div>
            )}

            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setActionModal({ open: false, mode: "confirm", item: null, reason: "", error: "" })}
                className="inline-flex min-h-[40px] items-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={submitAction}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white disabled:opacity-60 cursor-pointer ${
                  actionModal.mode === "confirm" ? "bg-[#0284C7] hover:bg-[#0369A1]" : "bg-red-600 hover:bg-red-700"
                }`}
              >
                {submitting && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
                {actionModal.mode === "confirm" ? "Gửi xác nhận" : "Xác nhận từ chối lịch"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function InterviewsSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Đang tải lịch phỏng vấn">
      {[1, 2].map((i) => (
        <div key={i} className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white p-5" />
      ))}
    </div>
  );
}
