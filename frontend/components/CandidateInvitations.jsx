"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Award,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { formatDateVn, INVITATION_STATUS_META } from "@/lib/candidate-recruitment";
import { respondInvitation, useStore } from "@/lib/store";
import CandidatePage, { CandidateState, patchCandidateSummaryCache } from "./CandidatePage";

const TONE_CLASSES = {
  neutral: "border-slate-200 bg-slate-100 text-slate-700",
  primary: "border-sky-200 bg-sky-50 text-[#0369A1]",
  warning: "border-amber-200 bg-amber-50 text-amber-800",
  success: "border-emerald-200 bg-emerald-50 text-emerald-700",
  danger: "border-red-200 bg-red-50 text-red-700",
};

export default function CandidateInvitations() {
  const ready = useStore((s) => s.ready);
  const session = useStore((s) => s.session);
  const invitations = useStore((s) => s.invitations);
  const isCandidate = session?.role === "CANDIDATE" && Boolean(session?.accessToken);
  const [busyId, setBusyId] = useState(null);

  const handleRespond = async (id, accept) => {
    if (busyId) return;
    setBusyId(id);
    try {
      const ok = await respondInvitation(id, accept);
      if (ok && session?.id) {
        patchCandidateSummaryCache(session.id, (s) => ({
          ...s,
          invitationsAwaitingResponse: Math.max(0, Number(s.invitationsAwaitingResponse || 0) - 1),
        }));
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <CandidatePage
      title="Lời mời ứng tuyển"
      current="/notifications?tab=invitations"
      description="Lời mời chủ động từ doanh nghiệp mời bạn tìm hiểu vị trí đang tuyển (khác với lịch phỏng vấn và thư mời nhận việc)."
      navigation={isCandidate}
    >
      {!ready && (
        <div className="space-y-3" aria-busy="true">
          {[1, 2].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          ))}
        </div>
      )}

      {ready && !session && (
        <CandidateState
          icon={Mail}
          title="Lời mời ứng tuyển từ doanh nghiệp"
          detail="Đăng nhập để xem và phản hồi lời mời ứng tuyển phù hợp với hồ sơ của bạn."
          href="/login?next=/notifications"
          action="Đăng nhập"
        />
      )}

      {ready && session && !isCandidate && (
        <CandidateState
          icon={Mail}
          title="Khu vực dành cho ứng viên"
          detail="Tài khoản hiện tại không phải vai trò Ứng viên."
          href="/"
          action="Về trang chủ"
        />
      )}

      {ready && isCandidate && (
        <div className="space-y-4">
          {/* Clear distinction banner: Invitations vs Interviews vs Offers */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/90 bg-white px-4 py-3 text-xs text-slate-600 shadow-xs">
            <span>Bạn đang xem <strong>Lời mời ứng tuyển</strong>. Muốn xem buổi hẹn hoặc đề nghị tuyển dụng?</span>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/my-jobs/interviews"
                className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-3 py-1 font-bold text-[#0369A1] hover:bg-sky-100"
              >
                <CalendarClock size={13} aria-hidden="true" />
                Lịch phỏng vấn
              </Link>
              <Link
                href="/my-jobs/offers"
                className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-bold text-emerald-700 hover:bg-emerald-100"
              >
                <Award size={13} aria-hidden="true" />
                Thư mời nhận việc
              </Link>
            </div>
          </div>

          {!invitations?.length ? (
            <CandidateState
              icon={Mail}
              title="Chưa có lời mời ứng tuyển"
              detail="Khi bạn bật chế độ cho phép nhà tuyển dụng tìm thấy hồ sơ và có vị trí phù hợp, lời mời ứng tuyển sẽ xuất hiện tại đây."
              href="/profile?tab=privacy"
              action="Kiểm tra quyền riêng tư"
            />
          ) : (
            <div className="space-y-3">
              {invitations.map((item) => {
                const status = String(item.status || "SENT").toUpperCase();
                const meta = INVITATION_STATUS_META[status] || { label: "Đang cập nhật", tone: "neutral" };
                const canRespond = status === "SENT";
                const isBusy = busyId === item.id;

                return (
                  <article
                    key={item.id}
                    className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${TONE_CLASSES[meta.tone]}`}
                        >
                          {meta.label}
                        </span>
                        <h2 className="mt-2 text-base font-extrabold text-[#12263F] sm:text-lg [overflow-wrap:anywhere]">
                          {item.jobTitle || "Vị trí được mời ứng tuyển"}
                        </h2>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-slate-600">
                          <span className="inline-flex items-center gap-1">
                            <Building2 size={13} className="text-slate-400" aria-hidden="true" />
                            {item.companyName || "Doanh nghiệp"}
                          </span>
                          {item.createdAt && (
                            <span className="inline-flex items-center gap-1 font-normal text-slate-500">
                              <Clock size={12} aria-hidden="true" />
                              Gửi ngày {formatDateVn(item.createdAt)}
                            </span>
                          )}
                        </p>
                      </div>
                    </div>

                    {item.message && (
                      <p className="mt-3 whitespace-pre-line rounded-xl bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-700">
                        {item.message}
                      </p>
                    )}

                    {status === "CANCELLED" && (
                      <p className="mt-3 rounded-xl border border-red-100 bg-red-50/70 px-3.5 py-2.5 text-xs font-medium text-red-700">
                        Nhà tuyển dụng đã thu hồi lời mời ứng tuyển này nên bạn không cần phản hồi thêm.
                      </p>
                    )}

                    {canRespond && (
                      <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-3.5 sm:flex-row sm:items-center sm:justify-between">
                        <p className="flex items-center gap-1.5 text-xs text-slate-500">
                          <ShieldCheck size={14} className="shrink-0 text-[#0284C7]" aria-hidden="true" />
                          <span>Khi bạn chấp nhận, doanh nghiệp mới được phép xem thông tin liên hệ của bạn.</span>
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={Boolean(busyId)}
                            onClick={() => handleRespond(item.id, false)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                          >
                            <XCircle size={14} aria-hidden="true" />
                            Từ chối
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(busyId)}
                            onClick={() => handleRespond(item.id, true)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#0284C7] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#0369A1] disabled:opacity-50 cursor-pointer"
                          >
                            {isBusy ? (
                              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                            ) : (
                              <CheckCircle2 size={14} aria-hidden="true" />
                            )}
                            Chấp nhận lời mời
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </CandidatePage>
  );
}
