"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Award,
  Bookmark,
  BriefcaseBusiness,
  CalendarClock,
  CheckCircle2,
  FileText,
  LayoutDashboard,
  RefreshCw,
} from "lucide-react";
import { apiRequest } from "@/lib/apiClient";
import {
  CANDIDATE_RESPONSE_META,
  fetchCandidateInterviews,
  fetchCandidateOffers,
  fetchCandidateRecruitmentSummary,
  formatDateVn,
  formatInterviewSchedule,
  formatOfferSalary,
  isCandidateOfferVisible,
  OFFER_STATUS_META,
} from "@/lib/candidate-recruitment";
import { resolveCandidatePublicStatus } from "@/lib/candidate-workspace";
import { buildCareerJourney } from "@/lib/career-journey";
import { useStore } from "@/lib/store";
import CandidatePage, { CandidateState } from "./CandidatePage";

export default function CandidateOverview() {
  const session = useStore((s) => s.session);
  const ready = useStore((s) => s.ready);
  const isCandidate = session?.role === "CANDIDATE" && Boolean(session?.accessToken);

  return (
    <CandidatePage
      title="Tổng quan ứng viên"
      current="/my-jobs/overview"
      name={isCandidate ? session.fullName : undefined}
      description={!isCandidate ? "Theo dõi hồ sơ, CV, đơn ứng tuyển, lịch phỏng vấn và thư mời nhận việc." : undefined}
      navigation={isCandidate}
      actions={
        isCandidate ? (
          <Link
            href="/cv-templates/builder"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#0284C7] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#0369A1]"
          >
            <FileText size={14} aria-hidden="true" />
            Tạo / chỉnh sửa CV
          </Link>
        ) : null
      }
    >
      {!ready && <OverviewSkeleton />}
      {ready && !session && (
        <CandidateState
          icon={LayoutDashboard}
          title="Không gian nghề nghiệp của bạn"
          detail="Đăng nhập để theo dõi tiến độ ứng tuyển, lịch phỏng vấn, thư mời nhận việc và hồ sơ cá nhân."
          href={`/login?next=${encodeURIComponent("/my-jobs/overview")}`}
          action="Đăng nhập"
        />
      )}
      {ready && session && !isCandidate && (
        <CandidateState
          icon={LayoutDashboard}
          title="Khu vực dành cho ứng viên"
          detail="Tài khoản hiện tại không phải vai trò Ứng viên."
          href="/"
          action="Về trang chủ"
        />
      )}
      {ready && isCandidate && <OverviewBody key={session.id} session={session} />}
    </CandidatePage>
  );
}

function OverviewBody({ session }) {
  const [state, setState] = useState({
    loading: true,
    error: "",
    summary: null,
    completion: null,
    cvs: [],
    apps: [],
    interviews: [],
    offers: [],
  });

  const load = useCallback(
    async (signal) => {
      setState((prev) => ({ ...prev, loading: true, error: "" }));
      try {
        const opts = { session, signal };
        const [summaryRes, completionRes, cvsRes, appsRes, interviewsRes, offersRes] = await Promise.allSettled([
          fetchCandidateRecruitmentSummary(session, signal),
          apiRequest("/api/candidates/me/profile-v2/completion", opts),
          apiRequest("/api/cvs?page=0&size=3", opts),
          apiRequest("/api/candidates/me/applications?page=0&size=3", opts),
          fetchCandidateInterviews({ page: 0, size: 3 }, session, signal),
          fetchCandidateOffers({ page: 0, size: 3 }, session, signal),
        ]);
        if (signal?.aborted) return;

        const allFailed =
          summaryRes.status === "rejected" &&
          completionRes.status === "rejected" &&
          appsRes.status === "rejected";

        if (allFailed) {
          setState((prev) => ({
            ...prev,
            loading: false,
            error: "Không thể tải dữ liệu tổng quan lúc này. Vui lòng thử lại.",
          }));
          return;
        }

        const unwrapList = (r) => {
          if (r.status !== "fulfilled" || !r.value) return [];
          return Array.isArray(r.value.content) ? r.value.content : Array.isArray(r.value) ? r.value : [];
        };

        setState({
          loading: false,
          error: "",
          summary: summaryRes.status === "fulfilled" ? summaryRes.value : null,
          completion: completionRes.status === "fulfilled" ? completionRes.value : null,
          cvs: unwrapList(cvsRes),
          apps: unwrapList(appsRes),
          interviews: unwrapList(interviewsRes),
          offers: unwrapList(offersRes).filter(isCandidateOfferVisible),
        });
      } catch (err) {
        if (signal?.aborted) return;
        setState((prev) => ({
          ...prev,
          loading: false,
          error: err?.message || "Không thể tải dữ liệu tổng quan.",
        }));
      }
    },
    [session]
  );

  useEffect(() => {
    const abort = new AbortController();
    load(abort.signal);
    return () => abort.abort();
  }, [load]);

  if (state.loading) return <OverviewSkeleton />;

  if (state.error) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-2xl border border-red-200 bg-red-50/70 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5 text-sm text-red-800">
          <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>{state.error}</span>
        </div>
        <button
          type="button"
          onClick={() => load()}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-red-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-red-700 cursor-pointer"
        >
          <RefreshCw size={13} aria-hidden="true" />
          Thử lại
        </button>
      </div>
    );
  }

  const s = state.summary;
  const pct = Number(state.completion?.completionPercentage ?? state.completion?.percentage ?? 0);
  const MISSING_FIELD_LABELS = {
    bio: "Giới thiệu bản thân",
    experience_or_projects: "Kinh nghiệm / Dự án",
    education: "Học vấn",
    links: "Liên kết cá nhân",
    skills: "Kỹ năng",
    certifications: "Chứng chỉ",
    languages: "Ngoại ngữ",
    desired_position: "Vị trí mong muốn",
    location: "Địa điểm làm việc",
  };
  const missingItems = Array.isArray(state.completion?.missingFields)
    ? state.completion.missingFields
    : Array.isArray(state.completion?.missingSections)
      ? state.completion.missingSections
      : [];

  const metrics = [
    {
      label: "Đơn đang xử lý",
      value: s ? s.applicationsInProgress : "—",
      sub: s ? `Tổng ${s.applicationsTotal} đơn` : "Đang cập nhật",
      href: "/my-jobs",
      icon: BriefcaseBusiness,
      tone: "bg-sky-50 text-[#0284C7]",
    },
    {
      label: "Phỏng vấn sắp tới",
      value: s ? s.interviewsUpcoming : "—",
      sub: s && s.interviewsAwaitingResponse > 0 ? `${s.interviewsAwaitingResponse} chờ xác nhận` : "Lịch hẹn của bạn",
      href: "/my-jobs/interviews",
      icon: CalendarClock,
      tone: "bg-amber-50 text-amber-600",
    },
    {
      label: "Thư mời chờ phản hồi",
      value: s ? s.offersAwaitingResponse : "—",
      sub: "Đề nghị tuyển dụng",
      href: "/my-jobs/offers",
      icon: Award,
      tone: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Việc đã lưu",
      value: s ? s.savedJobs : "—",
      sub: s && s.invitationsAwaitingResponse > 0 ? `${s.invitationsAwaitingResponse} lời mời mới` : "Danh sách quan tâm",
      href: "/saved",
      icon: Bookmark,
      tone: "bg-slate-100 text-slate-600",
    },
  ];

  const careerJourney = buildCareerJourney({
    completionPct: state.completion ? pct : null,
    cvs: state.cvs,
    apps: state.apps,
    summary: s,
  });

  return (
    <div className="space-y-5">
      {/* Phase 6.0C — Personalized Career Journey Lite (zero fake %, freely navigable, context-preserving) */}
      <section
        aria-label="Hành trình ứng tuyển của bạn"
        data-testid="career-journey-lite"
        className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-[#12263F]">Hành trình ứng tuyển của bạn</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Di chuyển tự do giữa các bước — hệ thống tự giữ ngữ cảnh CV và công việc khi chuyển sang Trợ lý AI.
            </p>
          </div>
          <Link
            href="/help#trust-center"
            className="text-xs font-semibold text-[#0369A1] hover:underline"
          >
            Cẩm nang ứng tuyển an toàn
          </Link>
        </div>

        <nav
          aria-label="Các bước hành trình nghề nghiệp"
          className="mt-3.5 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6"
        >
          {careerJourney.steps.map((step, idx) => (
            <Link
              key={step.id}
              href={step.href}
              className={`group flex flex-col justify-between rounded-xl border px-3 py-2.5 transition-colors ${
                step.done
                  ? "border-emerald-200/90 bg-emerald-50/40 hover:border-emerald-300"
                  : "border-slate-200/90 bg-slate-50/50 hover:border-sky-300 hover:bg-sky-50/40"
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-bold text-slate-400">{idx + 1}</span>
                {step.done && (
                  <CheckCircle2 size={13} className="shrink-0 text-emerald-600" aria-hidden="true" />
                )}
              </div>
              <p className="mt-1 text-xs font-extrabold text-[#12263F] group-hover:text-[#0369A1]">
                {step.label}
              </p>
              <p className="mt-0.5 truncate text-[11px] font-medium text-slate-500">
                {step.statusText}
              </p>
            </Link>
          ))}
        </nav>

        {careerJourney.recommendations.length > 0 && (
          <div
            className={`mt-3.5 grid gap-2.5 ${
              careerJourney.recommendations.length === 1 ? "grid-cols-1" : "grid-cols-1 md:grid-cols-2"
            }`}
          >
            {careerJourney.recommendations.map((rec) => (
              <Link
                key={rec.id}
                href={rec.href}
                className="group flex items-center justify-between gap-3 rounded-xl border border-sky-200/80 bg-sky-50/40 px-3.5 py-2.5 transition-colors hover:border-sky-300 hover:bg-sky-50"
              >
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-[#12263F] group-hover:text-[#0369A1]">
                    Đề xuất tiếp theo: {rec.title}
                  </p>
                  <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-600">{rec.detail}</p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-3 py-1 text-[11px] font-bold text-[#0369A1] ring-1 ring-sky-200 group-hover:bg-[#0284C7] group-hover:text-white group-hover:ring-[#0284C7]">
                  {rec.cta}
                  <ArrowRight size={12} aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* 4 compact real-API summary metrics */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {metrics.map((m) => {
          const MIcon = m.icon;
          return (
            <Link
              key={m.label}
              href={m.href}
              className="group rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs transition-[border-color,box-shadow] hover:border-sky-200 hover:shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className={`inline-flex size-9 items-center justify-center rounded-xl ${m.tone}`}>
                  <MIcon size={17} aria-hidden="true" />
                </span>
                <ArrowRight
                  size={14}
                  className="text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-[#0284C7]"
                  aria-hidden="true"
                />
              </div>
              <div className="mt-3 text-2xl font-black tracking-tight text-[#12263F]">{m.value}</div>
              <div className="mt-0.5 text-xs font-bold text-slate-700">{m.label}</div>
              <div className="mt-0.5 text-[11px] text-slate-500">{m.sub}</div>
            </Link>
          );
        })}
      </div>

      {/* Main 2-column content */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left column */}
        <div className="space-y-5 lg:col-span-7">
          {/* Recent Applications */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-[#12263F]">Đơn ứng tuyển gần đây</h2>
              <Link href="/my-jobs" className="text-xs font-bold text-[#0284C7] hover:underline">
                Xem tất cả
              </Link>
            </div>
            {state.apps.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">
                Bạn chưa gửi đơn ứng tuyển nào.{" "}
                <Link href="/jobs" className="font-bold text-[#0284C7] hover:underline">
                  Khám phá việc làm đang mở
                </Link>
              </p>
            ) : (
              <div className="mt-3 divide-y divide-slate-100">
                {state.apps.map((app) => {
                  const statusInfo = resolveCandidatePublicStatus(app);
                  return (
                    <Link
                      key={app.id}
                      href={`/my-jobs?app=${app.id}`}
                      className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-0 hover:bg-slate-50/70 rounded-lg px-1.5 -mx-1.5"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-[#12263F]">{app.jobTitle || "Vị trí ứng tuyển"}</div>
                        <div className="mt-0.5 truncate text-xs text-slate-500">
                          {app.companyName || "Doanh nghiệp"} · Nộp {formatDateVn(app.appliedAt)}
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11px] font-bold text-[#0369A1]">
                        {statusInfo.label}
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

          {/* Upcoming Interviews & Pending Offers */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-[#12263F]">Lịch phỏng vấn & Thư mời nhận việc</h2>
              <div className="flex items-center gap-3 text-xs font-bold">
                <Link href="/my-jobs/interviews" className="text-[#0284C7] hover:underline">
                  Lịch phỏng vấn
                </Link>
                <Link href="/my-jobs/offers" className="text-emerald-700 hover:underline">
                  Thư mời
                </Link>
              </div>
            </div>

            {state.interviews.length === 0 && state.offers.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">
                Chưa có lịch phỏng vấn hoặc thư mời nhận việc mới. Các cập nhật từ nhà tuyển dụng sẽ hiển thị ngay tại đây.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {state.interviews.map((iv) => {
                  const sch = formatInterviewSchedule(iv.scheduledStart, iv.scheduledEnd, iv.timezone);
                  const respMeta = CANDIDATE_RESPONSE_META[iv.candidateResponse || "PENDING"] || CANDIDATE_RESPONSE_META.PENDING;
                  return (
                    <Link
                      key={`iv-${iv.interviewId}`}
                      href={`/my-jobs/interviews?id=${iv.interviewId}`}
                      className="flex items-start justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/60 p-3 hover:border-sky-200 hover:bg-sky-50/40"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-extrabold text-[#12263F]">{iv.jobTitle}</div>
                        <div className="mt-0.5 text-[11px] text-slate-600">
                          {iv.companyName} · <span className="capitalize">{sch.dateText}</span> ({sch.timeRange})
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                        {respMeta.label}
                      </span>
                    </Link>
                  );
                })}
                {state.offers.map((o) => {
                  const stMeta = OFFER_STATUS_META[o.publicOfferStatus] || { short: "Thư mời" };
                  return (
                    <Link
                      key={`of-${o.offerId}`}
                      href={`/my-jobs/offers?id=${o.offerId}`}
                      className="flex items-start justify-between gap-3 rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3 hover:border-emerald-300"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-extrabold text-[#12263F]">
                          {o.positionTitle || o.jobTitle}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-600">
                          {o.companyName} · {formatOfferSalary(o.salary, o.currency)}
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                        {stMeta.short}
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right column: Profile completion + Recent CVs */}
        <div className="space-y-5 lg:col-span-5">
          {/* Profile completion (explicitly NOT an AI or hiring score) */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-[#12263F]">Mức độ hoàn thiện hồ sơ</h2>
              <span className="text-sm font-black text-[#0284C7]">{state.completion ? `${pct}%` : "—"}</span>
            </div>
            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-[#0284C7] transition-all duration-300"
                style={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
              />
            </div>
            <p className="mt-2 text-[11px] text-slate-500">
              Thể hiện độ đầy đủ thông tin hồ sơ cá nhân giúp bạn tạo CV và ứng tuyển nhanh hơn (không phải điểm đánh giá năng lực).
            </p>
            {missingItems.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {missingItems.slice(0, 4).map((field) => (
                  <span key={String(field)} className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                    Thiếu: {MISSING_FIELD_LABELS[String(field)] || String(field)}
                  </span>
                ))}
              </div>
            )}
            <Link
              href="/profile"
              className="mt-3.5 inline-flex items-center gap-1.5 text-xs font-bold text-[#0284C7] hover:underline"
            >
              Cập nhật hồ sơ cá nhân
              <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </section>

          {/* Recent CVs */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-[#12263F]">CV gần đây</h2>
              <Link href="/my-jobs?section=cv" className="text-xs font-bold text-[#0284C7] hover:underline">
                Quản lý CV
              </Link>
            </div>
            {state.cvs.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">
                Bạn chưa tạo CV nào.{" "}
                <Link href="/cv-templates/builder" className="font-bold text-[#0284C7] hover:underline">
                  Tạo CV từ 12 mẫu chuyên nghiệp
                </Link>
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {state.cvs.map((cv) => (
                  <Link
                    key={cv.id}
                    href={`/cv-templates/builder?cvId=${cv.id}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 px-3 py-2.5 hover:border-sky-200 hover:bg-sky-50/40"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-bold text-[#12263F]">{cv.title || "CV chưa đặt tên"}</span>
                        {cv.isPrimary && (
                          <span className="shrink-0 rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-[#0369A1]">
                            CV chính
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        Phiên bản v{cv.version || 1} · Cập nhật {formatDateVn(cv.updatedAt)}
                      </div>
                    </div>
                    <ArrowRight size={14} className="shrink-0 text-slate-400" aria-hidden="true" />
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function OverviewSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Đang tải tổng quan ứng viên">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white p-4" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white lg:col-span-7" />
        <div className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white lg:col-span-5" />
      </div>
    </div>
  );
}
