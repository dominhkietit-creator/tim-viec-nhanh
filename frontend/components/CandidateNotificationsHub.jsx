"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Bell, Mail } from "lucide-react";
import { useStore } from "@/lib/store";
import CandidateInvitations from "./CandidateInvitations";
import CandidatePage, { CandidateState } from "./CandidatePage";
import NotificationCenter from "./NotificationCenter";

export default function CandidateNotificationsHub() {
  const params = useSearchParams();
  const tab = params.get("tab");
  const session = useStore((s) => s.session);
  const ready = useStore((s) => s.ready);
  const isCandidate = session?.role === "CANDIDATE" && Boolean(session?.accessToken);

  if (tab === "invitations") {
    return <CandidateInvitations />;
  }

  return (
    <CandidatePage
      title="Trung tâm thông báo"
      current="/notifications"
      description="Theo dõi các cập nhật mới nhất về đơn ứng tuyển, lịch phỏng vấn, thư mời nhận việc và lời mời từ doanh nghiệp."
      navigation={isCandidate}
      actions={
        isCandidate ? (
          <Link
            href="/notifications?tab=invitations"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-bold text-[#12263F] hover:bg-slate-50"
          >
            <Mail size={14} aria-hidden="true" />
            Xem lời mời ứng tuyển
          </Link>
        ) : null
      }
    >
      {!ready && (
        <div className="space-y-3" aria-busy="true">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          ))}
        </div>
      )}
      {ready && !session && (
        <CandidateState
          icon={Bell}
          title="Trung tâm thông báo"
          detail="Đăng nhập tài khoản ứng viên để xem toàn bộ thông báo về hồ sơ, lịch phỏng vấn và thư mời nhận việc."
          href="/login?next=/notifications"
          action="Đăng nhập"
        />
      )}
      {ready && session && !isCandidate && (
        <CandidateState
          icon={Bell}
          title="Khu vực dành cho ứng viên"
          detail="Tài khoản hiện tại không phải vai trò Ứng viên."
          href={session.role === "RECRUITER" ? "/recruiter/notifications" : "/"}
          action={session.role === "RECRUITER" ? "Mở thông báo nhà tuyển dụng" : "Về trang chủ"}
        />
      )}
      {ready && isCandidate && <NotificationCenter key={session.id} role="CANDIDATE" />}
    </CandidatePage>
  );
}
