"use client";

import { useMemo, useState } from "react";
import { Users, FileText, Eye, CalendarCheck, Gift, X } from "lucide-react";
import { Avatar, Button, Card, EmptyState, PageHeader, Select, StatusBadge, Tabs } from "@/components/ui";
import { useStore, updateApplicationStatus } from "@/lib/store";
import { useSession } from "@/lib/hooks";
import { APP_STATUS, formatDate } from "@/lib/format";

const NEXT = {
  PENDING: [["REVIEWED", "Đánh dấu đã xem", Eye, "soft"], ["REJECTED", "Từ chối", X, "dangerSoft"]],
  REVIEWED: [["INTERVIEWING", "Mời phỏng vấn", CalendarCheck, "soft"], ["REJECTED", "Từ chối", X, "dangerSoft"]],
  INTERVIEWING: [["OFFERED", "Gửi offer", Gift, "primary"], ["REJECTED", "Từ chối", X, "dangerSoft"]],
};

export default function RecruiterApplications() {
  const session = useSession();
  const jobs = useStore((s) => s.jobs);
  const apps = useStore((s) => s.applications);
  const cvs = useStore((s) => s.cvs);
  const [jobId, setJobId] = useState("");
  const [tab, setTab] = useState("ALL");
  const myJobs = useMemo(() => jobs.filter((j) => j.companyId === session.companyId), [jobs, session.companyId]);
  const ids = myJobs.map((j) => j.id);
  const mine = apps.filter((a) => ids.includes(a.jobId) && a.status !== "WITHDRAWN");
  const shown = mine.filter((a) => (!jobId || String(a.jobId) === jobId) && (tab === "ALL" || a.status === tab));

  return (
    <>
      <PageHeader eyebrow="Tuyển dụng" title="Ứng viên ứng tuyển" description="Luồng: Chờ xem xét → Đã xem → Phỏng vấn → Offer / Từ chối. Quyết định tuyển dụng thuộc về bạn, AI chỉ hỗ trợ." />
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <Tabs value={tab} onChange={setTab} tabs={[{ key: "ALL", label: "Tất cả", count: mine.length }, ...["PENDING", "REVIEWED", "INTERVIEWING", "OFFERED", "REJECTED"].map((k) => ({ key: k, label: APP_STATUS[k].label }))]} />
        <Select wrapperClassName="w-64 max-w-full" aria-label="Lọc theo tin" value={jobId} onChange={(e) => setJobId(e.target.value)}>
          <option value="">Tất cả tin tuyển dụng</option>{myJobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
        </Select>
      </div>
      {shown.length === 0 ? <EmptyState icon={Users} title="Không có đơn ứng tuyển" description="Thử đổi bộ lọc trạng thái hoặc tin tuyển dụng." /> : (
        <div className="space-y-3">
          {shown.map((a) => {
            const job = jobs.find((j) => j.id === a.jobId); const cv = cvs.find((c) => c.id === a.cvId);
            return (
              <Card key={a.id} className="p-5">
                <div className="flex flex-wrap items-start gap-4">
                  <Avatar name={a.candidateName} size="lg" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold text-slate-900">{a.candidateName}</h3><StatusBadge map={APP_STATUS} value={a.status} /></div>
                    <p className="mt-0.5 text-sm text-slate-500">Ứng tuyển: {job?.title} · {formatDate(a.appliedAt)}</p>
                    {a.coverLetter && <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm leading-relaxed text-slate-700">“{a.coverLetter}”</p>}
                    <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-slate-500"><FileText className="size-3.5" />CV đính kèm: {cv?.title || `CV #${a.cvId}`}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(NEXT[a.status] || []).map(([st, label, Icon, v]) => <Button key={st} size="sm" variant={v} icon={Icon} onClick={() => updateApplicationStatus(a.id, st)}>{label}</Button>)}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
