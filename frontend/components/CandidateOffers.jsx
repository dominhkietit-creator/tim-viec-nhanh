"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Award,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  RefreshCw,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import {
  acceptCandidateOffer,
  canRespondToOffer,
  classifyRecruitmentError,
  declineCandidateOffer,
  EMPLOYMENT_TYPE_META,
  fetchCandidateOfferDetail,
  fetchCandidateOffers,
  formatDateTimeVn,
  formatDateVn,
  formatOfferSalary,
  formatTimeRemainingVi,
  isCandidateOfferVisible,
  OFFER_STATUS_META,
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
  { id: "SENT", label: "Chờ phản hồi" },
  { id: "ACCEPTED", label: "Đã chấp nhận" },
  { id: "DECLINED", label: "Đã từ chối" },
  { id: "CLOSED", label: "Hết hạn / Thu hồi" },
];

export default function CandidateOffers() {
  const params = useSearchParams();
  const session = useStore((s) => s.session);
  const ready = useStore((s) => s.ready);
  const isCandidate = session?.role === "CANDIDATE" && Boolean(session?.accessToken);

  const deepOfferId = params.get("id");
  const deepApplicationId = params.get("applicationId");
  const nextPath = "/my-jobs/offers" + (params.size ? `?${params.toString()}` : "");

  return (
    <CandidatePage
      title="Thư mời nhận việc"
      current="/my-jobs/offers"
      description="Xem chi tiết đề nghị tuyển dụng, điều khoản quyền lợi và gửi phản hồi chính thức."
      navigation={isCandidate}
    >
      {!ready && <OffersSkeleton />}
      {ready && !session && (
        <CandidateState
          icon={Award}
          title="Quản lý thư mời nhận việc"
          detail="Đăng nhập tài khoản ứng viên để xem và phản hồi thư mời nhận việc từ doanh nghiệp."
          href={`/login?next=${encodeURIComponent(nextPath)}`}
          action="Đăng nhập"
        />
      )}
      {ready && session && !isCandidate && (
        <CandidateState
          icon={Award}
          title="Khu vực dành cho ứng viên"
          detail="Tài khoản hiện tại không phải vai trò Ứng viên."
          href="/"
          action="Về trang chủ"
        />
      )}
      {ready && isCandidate && (
        <OffersBody
          key={session.id}
          session={session}
          deepOfferId={deepOfferId}
          deepApplicationId={deepApplicationId}
        />
      )}
    </CandidatePage>
  );
}

function OffersBody({ session, deepOfferId, deepApplicationId }) {
  const [items, setItems] = useState([]);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(0);
  const [filter, setFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [detail, setDetail] = useState({ open: false, item: null, loading: false, error: "" });
  const [actionModal, setActionModal] = useState({ open: false, mode: "accept", item: null, reason: "", error: "" });
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const detailReqRef = useRef(0);

  const loadList = useCallback(
    async (targetPage = page, signal) => {
      setLoading(true);
      setError("");
      try {
        const query = { page: targetPage, size: 20 };
        if (deepApplicationId) query.applicationId = deepApplicationId;
        const res = await fetchCandidateOffers(query, session, signal);
        if (signal?.aborted) return;
        const raw = Array.isArray(res?.content) ? res.content : Array.isArray(res) ? res : [];
        const visible = raw.filter(isCandidateOfferVisible);
        setItems(visible);
        setTotalElements(Number(res?.totalElements ?? visible.length));
        setTotalPages(Math.max(1, Number(res?.totalPages ?? 1)));
      } catch (err) {
        if (signal?.aborted) return;
        setError(err?.message || "Không thể tải danh sách thư mời nhận việc.");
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
    async (offer) => {
      const id = offer?.offerId ?? offer;
      if (!id) return;
      const seq = ++detailReqRef.current;
      setDetail({
        open: true,
        item: typeof offer === "object" ? offer : null,
        loading: true,
        error: "",
      });
      try {
        const fresh = await fetchCandidateOfferDetail(id, session);
        if (detailReqRef.current !== seq) return;
        setDetail({ open: true, item: fresh, loading: false, error: "" });
        setItems((prev) => prev.map((it) => (it.offerId === fresh.offerId ? fresh : it)));
      } catch (err) {
        if (detailReqRef.current !== seq) return;
        setDetail((prev) => ({
          ...prev,
          loading: false,
          error: err?.message || "Không thể tải chi tiết thư mời nhận việc.",
        }));
      }
    },
    [session]
  );

  useEffect(() => {
    if (deepOfferId) {
      openDetail(deepOfferId);
    }
  }, [deepOfferId, openDetail]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const st = String(item.publicOfferStatus || "").toUpperCase();
      if (filter === "SENT") return st === "SENT";
      if (filter === "ACCEPTED") return st === "ACCEPTED";
      if (filter === "DECLINED") return st === "DECLINED";
      if (filter === "CLOSED") return st === "EXPIRED" || st === "WITHDRAWN" || st === "FAILED";
      return true;
    });
  }, [items, filter]);

  const openActionModal = (mode, item) => {
    setActionModal({ open: true, mode, item, reason: "", error: "" });
  };

  const submitAction = async () => {
    if (submittingRef.current || !actionModal.item) return;
    submittingRef.current = true;
    setSubmitting(true);
    setActionModal((prev) => ({ ...prev, error: "" }));

    const target = actionModal.item;
    const isAccept = actionModal.mode === "accept";

    try {
      const updated = isAccept
        ? await acceptCandidateOffer(target.offerId, actionModal.reason, session)
        : await declineCandidateOffer(target.offerId, actionModal.reason, session);

      setItems((prev) => prev.map((it) => (it.offerId === updated.offerId ? updated : it)));
      setDetail((prev) => (prev.open && prev.item?.offerId === updated.offerId ? { ...prev, item: updated } : prev));
      patchCandidateSummaryCache(session.id, (s) => ({
        ...s,
        offersAwaitingResponse: Math.max(0, Number(s.offersAwaitingResponse || 0) - 1),
      }));
      setActionModal({ open: false, mode: "accept", item: null, reason: "", error: "" });
      toast(
        isAccept
          ? "Bạn đã chấp nhận thư mời nhận việc. Nhà tuyển dụng sẽ tiếp tục các bước xác nhận tuyển dụng."
          : "Bạn đã gửi phản hồi từ chối thư mời nhận việc."
      );
    } catch (err) {
      const classified = classifyRecruitmentError(err, "offer");
      setActionModal((prev) => ({ ...prev, error: classified.message }));
      if (classified.shouldRefetch) {
        fetchCandidateOfferDetail(target.offerId, session)
          .then((fresh) => {
            setItems((prev) => prev.map((it) => (it.offerId === fresh.offerId ? fresh : it)));
            setDetail((prev) =>
              prev.open && prev.item?.offerId === fresh.offerId ? { ...prev, item: fresh } : prev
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
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Lọc thư mời nhận việc">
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
              href="/my-jobs/offers"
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

      {loading && <OffersSkeleton />}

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
          icon={Award}
          title={items.length === 0 ? "Chưa có thư mời nhận việc nào" : "Không có thư mời phù hợp bộ lọc"}
          detail={
            items.length === 0
              ? "Khi doanh nghiệp gửi đề nghị tuyển dụng chính thức cho hồ sơ của bạn, thư mời sẽ hiển thị tại đây."
              : "Hãy chọn bộ lọc khác để xem các thư mời nhận việc còn lại."
          }
          href={items.length === 0 ? "/my-jobs" : undefined}
          action={items.length === 0 ? "Xem đơn ứng tuyển" : undefined}
        />
      )}

      {!loading && !error && filteredItems.length > 0 && (
        <div className="space-y-3">
          {filteredItems.map((offer) => {
            const statusMeta = OFFER_STATUS_META[offer.publicOfferStatus] || {
              label: "Đang cập nhật",
              short: "Đang cập nhật",
              tone: "neutral",
            };
            const respondCheck = canRespondToOffer(offer);
            const empLabel = EMPLOYMENT_TYPE_META[offer.employmentType] || offer.employmentType || "Toàn thời gian";

            return (
              <article
                key={offer.offerId}
                className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs transition-[border-color,box-shadow] hover:border-sky-200 hover:shadow-sm sm:p-5"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${TONE_CLASSES[statusMeta.tone]}`}
                      >
                        {statusMeta.label}
                      </span>
                      <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                        {empLabel}
                      </span>
                    </div>

                    <div>
                      <h2 className="text-base font-extrabold text-[#12263F] sm:text-lg [overflow-wrap:anywhere]">
                        {offer.positionTitle || offer.jobTitle || "Đề nghị tuyển dụng"}
                      </h2>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs font-semibold text-slate-600 sm:text-sm">
                        <Building2 size={14} className="shrink-0 text-slate-400" aria-hidden="true" />
                        <span className="truncate">{offer.companyName || "Doanh nghiệp tuyển dụng"}</span>
                      </p>
                    </div>

                    <div className="grid grid-cols-1 gap-2 rounded-xl bg-slate-50/90 p-3 text-xs text-slate-700 sm:grid-cols-3">
                      <div className="flex items-start gap-2">
                        <Wallet size={14} className="mt-0.5 shrink-0 text-emerald-600" aria-hidden="true" />
                        <div>
                          <div className="text-[11px] text-slate-500">Mức lương đề nghị</div>
                          <div className="font-extrabold text-[#12263F]">
                            {formatOfferSalary(offer.salary, offer.currency)}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-start gap-2">
                        <Calendar size={14} className="mt-0.5 shrink-0 text-[#0284C7]" aria-hidden="true" />
                        <div>
                          <div className="text-[11px] text-slate-500">Ngày nhận việc dự kiến</div>
                          <div className="font-bold text-[#12263F]">{formatDateVn(offer.employmentStartDate)}</div>
                        </div>
                      </div>
                      <div className="flex items-start gap-2">
                        <Clock size={14} className="mt-0.5 shrink-0 text-amber-600" aria-hidden="true" />
                        <div>
                          <div className="text-[11px] text-slate-500">Hạn phản hồi</div>
                          <div className="font-bold text-[#12263F]">
                            {offer.responseDeadline ? formatDateTimeVn(offer.responseDeadline) : "Chưa giới hạn"}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:w-44 sm:flex-col sm:items-stretch">
                    <button
                      type="button"
                      onClick={() => openDetail(offer)}
                      className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-[#12263F] transition-colors hover:bg-slate-50 cursor-pointer"
                    >
                      Xem thư mời
                      <ArrowRight size={14} aria-hidden="true" />
                    </button>

                    {respondCheck.allowed && (
                      <>
                        <button
                          type="button"
                          onClick={() => openActionModal("accept", offer)}
                          className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-emerald-700 cursor-pointer"
                        >
                          <CheckCircle2 size={14} aria-hidden="true" />
                          Chấp nhận
                        </button>
                        <button
                          type="button"
                          onClick={() => openActionModal("decline", offer)}
                          className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50/70 px-3.5 py-2 text-xs font-bold text-red-700 transition-colors hover:bg-red-100/70 cursor-pointer"
                        >
                          <XCircle size={14} aria-hidden="true" />
                          Từ chối
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}

          {totalPages > 1 && (
            <div className="flex items-center justify-between rounded-2xl border border-slate-200/90 bg-white px-4 py-3 text-xs text-slate-600">
              <span>
                Trang {page + 1} / {totalPages} ({totalElements} thư mời)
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

      {/* Refined Formal Offer Letter Detail Modal/Drawer */}
      {detail.open && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Chi tiết thư mời nhận việc"
        >
          <div
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px]"
            onClick={() => setDetail({ open: false, item: null, loading: false, error: "" })}
          />
          <div className="relative z-10 flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <span className="flex size-9 items-center justify-center rounded-xl bg-sky-50 text-[#0284C7]">
                  <Award size={18} aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-base font-extrabold text-[#12263F]">Thư mời nhận việc chính thức</h2>
                  {detail.item?.sentAt && (
                    <p className="text-xs text-slate-500">Ngày gửi: {formatDateTimeVn(detail.item.sentAt)}</p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetail({ open: false, item: null, loading: false, error: "" })}
                aria-label="Đóng thư mời nhận việc"
                className="inline-flex size-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-7">
              {detail.loading && !detail.item && (
                <div className="flex items-center gap-2 py-10 text-sm text-slate-500">
                  <Loader2 size={16} className="animate-spin" />
                  Đang tải nội dung thư mời…
                </div>
              )}

              {detail.error && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs font-medium text-red-700">
                  {detail.error}
                </div>
              )}

              {detail.item && (() => {
                const o = detail.item;
                const statusMeta = OFFER_STATUS_META[o.publicOfferStatus] || {
                  label: "Đang cập nhật",
                  tone: "neutral",
                };
                const respondCheck = canRespondToOffer(o);
                const empLabel = EMPLOYMENT_TYPE_META[o.employmentType] || o.employmentType || "Toàn thời gian";

                return (
                  <div className="space-y-5">
                    {/* Letterhead */}
                    <div className="rounded-2xl border border-sky-100 bg-gradient-to-br from-[#F4FAFE] via-white to-white p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0369A1]">
                          <Building2 size={14} aria-hidden="true" />
                          {o.companyName || "Doanh nghiệp tuyển dụng"}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${TONE_CLASSES[statusMeta.tone]}`}
                        >
                          {statusMeta.label}
                        </span>
                      </div>

                      <h3 className="mt-3 text-xl font-extrabold tracking-tight text-[#12263F] [overflow-wrap:anywhere]">
                        {o.positionTitle || o.jobTitle || "Đề nghị tuyển dụng"}
                      </h3>
                      <p className="mt-1 text-xs text-slate-600">
                        Đề nghị tuyển dụng chính thức dành cho hồ sơ ứng tuyển #{o.applicationId || "—"}
                      </p>
                    </div>

                    {/* Key compensation & schedule terms */}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="rounded-2xl border border-slate-200/90 bg-white p-4">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
                          <Wallet size={14} className="text-emerald-600" aria-hidden="true" />
                          Mức lương đề nghị
                        </div>
                        <div className="mt-1.5 text-lg font-black text-[#12263F]">
                          {formatOfferSalary(o.salary, o.currency)}
                        </div>
                      </div>

                      <div className="rounded-2xl border border-slate-200/90 bg-white p-4">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
                          <Briefcase size={14} className="text-[#0284C7]" aria-hidden="true" />
                          Hình thức làm việc
                        </div>
                        <div className="mt-1.5 text-base font-extrabold text-[#12263F]">{empLabel}</div>
                      </div>

                      <div className="rounded-2xl border border-slate-200/90 bg-white p-4">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
                          <Calendar size={14} className="text-[#0284C7]" aria-hidden="true" />
                          Ngày bắt đầu dự kiến
                        </div>
                        <div className="mt-1.5 text-base font-extrabold text-[#12263F]">
                          {formatDateVn(o.employmentStartDate)}
                        </div>
                      </div>

                      <div className="rounded-2xl border border-slate-200/90 bg-white p-4">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
                          <Clock size={14} className="text-amber-600" aria-hidden="true" />
                          Hạn phản hồi thư mời
                        </div>
                        <div className="mt-1.5 text-base font-extrabold text-[#12263F]">
                          {o.responseDeadline ? formatDateTimeVn(o.responseDeadline) : "Chưa giới hạn"}
                        </div>
                        {o.publicOfferStatus === "SENT" && formatTimeRemainingVi(o.responseDeadline) && (
                          <div className="mt-1 text-[11px] font-bold text-amber-700">
                            {formatTimeRemainingVi(o.responseDeadline)} để phản hồi
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Terms & letter body (safe plain-text rendering, zero untrusted HTML) */}
                    <section className="rounded-2xl border border-slate-200/90 bg-slate-50/60 p-5">
                      <h4 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                        <FileText size={14} aria-hidden="true" />
                        Điều khoản & Nội dung thư mời
                      </h4>
                      <div className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700 [overflow-wrap:anywhere]">
                        {o.terms ? o.terms : "Nhà tuyển dụng chưa bổ sung thêm ghi chú điều khoản riêng trong thư mời này."}
                      </div>
                    </section>

                    {o.respondedAt && (
                      <div className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs text-slate-600">
                        Phản hồi đã được ghi nhận lúc <strong>{formatDateTimeVn(o.respondedAt)}</strong>.
                      </div>
                    )}

                    {o.publicOfferStatus === "ACCEPTED" && (
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
                        Bạn đã chấp nhận đề nghị tuyển dụng này. Nhà tuyển dụng sẽ hoàn tất bước xác nhận nhận việc chính thức với bạn.
                      </div>
                    )}

                    {!respondCheck.allowed && o.publicOfferStatus !== "ACCEPTED" && (
                      <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
                        <AlertTriangle size={15} className="mt-0.5 shrink-0 text-slate-400" aria-hidden="true" />
                        <span>{respondCheck.reason}</span>
                      </div>
                    )}

                    {o.applicationId && (
                      <div>
                        <Link
                          href={`/my-jobs?app=${o.applicationId}`}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-1.5 text-xs font-bold text-[#0369A1] hover:bg-sky-100"
                        >
                          Xem đơn ứng tuyển liên quan
                          <ArrowRight size={13} aria-hidden="true" />
                        </Link>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>

            {detail.item && canRespondToOffer(detail.item).allowed && (
              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 px-5 py-4">
                <button
                  type="button"
                  onClick={() => openActionModal("decline", detail.item)}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-bold text-red-700 hover:bg-red-100 cursor-pointer"
                >
                  <XCircle size={15} aria-hidden="true" />
                  Từ chối thư mời
                </button>
                <button
                  type="button"
                  onClick={() => openActionModal("accept", detail.item)}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
                >
                  <CheckCircle2 size={15} aria-hidden="true" />
                  Chấp nhận thư mời
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Accept / Decline Offer Confirmation Modal */}
      {actionModal.open && actionModal.item && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={actionModal.mode === "accept" ? "Xác nhận chấp nhận thư mời nhận việc" : "Xác nhận từ chối thư mời nhận việc"}
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px]"
            onClick={() => !submitting && setActionModal({ open: false, mode: "accept", item: null, reason: "", error: "" })}
          />
          <div className="relative z-10 w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-base font-extrabold text-[#12263F]">
                {actionModal.mode === "accept" ? "Xác nhận chấp nhận thư mời" : "Từ chối thư mời nhận việc"}
              </h3>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setActionModal({ open: false, mode: "accept", item: null, reason: "", error: "" })}
                aria-label="Đóng hộp thoại"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <dl className="mt-3 space-y-1.5 rounded-xl border border-slate-200/90 bg-slate-50 p-3.5 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Doanh nghiệp:</dt>
                <dd className="text-right font-bold text-[#12263F]">{actionModal.item.companyName}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Vị trí:</dt>
                <dd className="text-right font-bold text-[#12263F]">
                  {actionModal.item.positionTitle || actionModal.item.jobTitle}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Mức lương:</dt>
                <dd className="text-right font-bold text-emerald-700">
                  {formatOfferSalary(actionModal.item.salary, actionModal.item.currency)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Ngày bắt đầu:</dt>
                <dd className="text-right font-semibold text-[#12263F]">
                  {formatDateVn(actionModal.item.employmentStartDate)}
                </dd>
              </div>
              {actionModal.item.responseDeadline && (
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Hạn phản hồi:</dt>
                  <dd className="text-right font-semibold text-[#12263F]">
                    {formatDateTimeVn(actionModal.item.responseDeadline)}
                  </dd>
                </div>
              )}
            </dl>

            {actionModal.mode === "accept" ? (
              <p className="mt-3 rounded-xl border border-sky-200 bg-sky-50 p-3 text-xs text-[#0369A1]">
                Đây là phản hồi chấp nhận thư mời nhận việc của bạn. Sau bước này, nhà tuyển dụng sẽ tiến hành xác nhận tuyển dụng và gửi hướng dẫn nhận việc chính thức.
              </p>
            ) : (
              <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                Thao tác này ghi nhận phản hồi từ chối đề nghị tuyển dụng và không thể hoàn tác. Trạng thái đơn ứng tuyển sẽ được cập nhật là đã từ chối đề nghị.
              </p>
            )}

            <div className="mt-3.5">
              <label htmlFor="offer-response-reason" className="block text-xs font-bold text-slate-700">
                {actionModal.mode === "accept" ? "Lời nhắn gửi nhà tuyển dụng (không bắt buộc)" : "Lý do từ chối (không bắt buộc)"}
              </label>
              <textarea
                id="offer-response-reason"
                rows={3}
                maxLength={500}
                value={actionModal.reason}
                onChange={(e) => setActionModal((prev) => ({ ...prev, reason: e.target.value }))}
                placeholder={
                  actionModal.mode === "accept"
                    ? "Ví dụ: Tôi đồng ý với đề nghị tuyển dụng và sẵn sàng nhận việc theo lịch."
                    : "Ví dụ: Tôi đã lựa chọn cơ hội khác phù hợp hơn."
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
                onClick={() => setActionModal({ open: false, mode: "accept", item: null, reason: "", error: "" })}
                className="inline-flex min-h-[40px] items-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Quay lại
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={submitAction}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white disabled:opacity-60 cursor-pointer ${
                  actionModal.mode === "accept" ? "bg-emerald-600 hover:bg-emerald-700" : "bg-red-600 hover:bg-red-700"
                }`}
              >
                {submitting && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
                {actionModal.mode === "accept" ? "Xác nhận chấp nhận" : "Xác nhận từ chối"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function OffersSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Đang tải thư mời nhận việc">
      {[1, 2].map((i) => (
        <div key={i} className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white p-5" />
      ))}
    </div>
  );
}
