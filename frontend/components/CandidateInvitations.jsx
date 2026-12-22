"use client";
import { Mail } from "lucide-react";
import { respondInvitation, useStore } from "@/lib/store";
import { INVITE_STATUS } from "@/lib/format";
import CandidatePage, { CandidateState } from "./CandidatePage";

export default function CandidateInvitations() {
  const { ready, session, invitations } = useStore((s) => s);
  return <CandidatePage title="Lời mời ứng tuyển" current="/notifications" navigation={session?.role === "CANDIDATE"}>
    {!ready ? <p role="status">Đang tải phiên…</p> : !session ? <CandidateState icon={Mail} title="Lời mời từ nhà tuyển dụng" detail="Đăng nhập để xem và phản hồi lời mời ứng tuyển." href="/login?next=/notifications" action="Đăng nhập" /> :
      session.role !== "CANDIDATE" ? <p>Trang này dành cho ứng viên.</p> :
      !invitations.length ? <CandidateState icon={Mail} title="Chưa có lời mời ứng tuyển" detail="Lời mời từ nhà tuyển dụng sẽ xuất hiện tại đây." /> :
      <div className="candidate-invitations">{invitations.map((item) => <article key={item.id} className="candidate-panel candidate-invitation">
        <h2>{item.jobTitle}</h2>
        <div className="candidate-meta"><span>{item.companyName}</span><span className="candidate-status" data-tone={INVITE_STATUS[item.status]?.tone}>{INVITE_STATUS[item.status]?.label || item.status}</span></div>
        <p>{item.message}</p>
        {item.status === "SENT" && <>
          <p className="text-sm text-slate-600">Khi chấp nhận, doanh nghiệp sẽ được xem thông tin liên hệ của bạn.</p>
          <div className="flex gap-2"><button className="tvn-primary" onClick={() => respondInvitation(item.id, true)}>Chấp nhận</button><button className="tvn-secondary" onClick={() => respondInvitation(item.id, false)}>Từ chối</button></div>
        </>}
      </article>)}</div>}
  </CandidatePage>;
}

