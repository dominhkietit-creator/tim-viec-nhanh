"use client";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { reportJob, useStore } from "@/lib/store";
import JobBookmark from "./JobBookmark";

export function DetailActions({ job }) {
  return <div className="st-detail-actions">
    <JobBookmark job={job} />
    <Link className="st-primary" href={`/jobs/${job.slug}/apply`}>Ứng tuyển ngay</Link>
  </div>;
}

export default function JobActions({ job }) {
  const session = useStore((state) => state.session);
  const candidate = session?.role === "CANDIDATE";
  return <section className="st-card st-ai-prep">
    <h2><Sparkles size={20} aria-hidden="true" /> Chuẩn bị ứng tuyển</h2>
    <p>Kiểm tra CV và luyện phỏng vấn theo vị trí này cùng trợ lý AI.</p>
    <Link href={`/ai-studio?job=${job.id}&tool=interview#interview`} className="st-outline">Luyện phỏng vấn với AI</Link>
    <Link href={`/ai-studio?job=${job.id}&tool=match#match`} className="st-link">Góp ý CV</Link>

    {candidate && <details className="border-t border-slate-200 pt-3">
      <summary className="cursor-pointer text-sm font-semibold">Báo cáo tin tuyển dụng</summary>
      <form className="mt-3 grid gap-2" onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        reportJob(job.id, session.id, data.get("reason"), data.get("details"));
      }}>
        <label className="grid gap-1 text-sm">Lý do<select className="tvn-input" name="reason">
          <option value="ASKING_FOR_MONEY">Yêu cầu nộp tiền</option><option value="FAKE_COMPANY">Doanh nghiệp giả mạo</option>
          <option value="MISLEADING_SALARY">Thông tin lương gây hiểu nhầm</option>
          <option value="UNVERIFIED_CONTACT">Thông tin liên hệ đáng ngờ</option><option value="OTHER">Lý do khác</option>
        </select></label>
        <label className="grid gap-1 text-sm">Nội dung<textarea className="tvn-input" name="details" rows={2} maxLength={1000} /></label>
        <button className="tvn-secondary justify-self-start">Gửi báo cáo</button>
      </form>
    </details>}
  </section>;
}


