"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Briefcase, Users, SearchCheck, Inbox, BadgeCheck, ArrowRight } from "lucide-react";
import { Alert, Button, Card, CardHeader, PageHeader, ProgressBar, StatCard, StatusBadge } from "@/components/ui";
import { useStore, recruiterQuota } from "@/lib/store";
import { useSession, useMyCompany } from "@/lib/hooks";
import { APP_STATUS, JOB_STATUS, VERIFY_STATUS, formatDate } from "@/lib/format";

export default function RecruiterDashboard() {
  const session = useSession();
  const company = useMyCompany();
  const jobs = useStore((s) => s.jobs);
  const apps = useStore((s) => s.applications);
  const invites = useStore((s) => s.invitations);
  useStore((s) => s.subscriptions);
  const myJobs = useMemo(() => jobs.filter((j) => j.companyId === session.companyId), [jobs, session.companyId]);
  const ids = myJobs.map((j) => j.id);
  const myApps = apps.filter((a) => ids.includes(a.jobId));
  const myInv = invites.filter((i) => i.recruiterId === session.id);
  const q = recruiterQuota(session.id);
  const verified = company?.verificationStatus === "VERIFIED";

  return (
    <>
      <PageHeader eyebrow="Nhà tuyển dụng" title={company?.name || "Doanh nghiệp của bạn"} description="Đăng JD hợp lệ, nhận đơn ứng tuyển và khám phá ứng viên đã đồng ý." actions={<Button href="/recruiter/jobs/new" icon={Briefcase}>Đăng tin mới</Button>} />

      {!verified && (
        <Alert tone={company?.verificationStatus === "PENDING" ? "info" : "warning"} className="mb-6" title={`Trạng thái xác minh: ${VERIFY_STATUS[company?.verificationStatus]?.label}`} action={<Button size="sm" variant="secondary" href="/recruiter/company">Hoàn tất hồ sơ</Button>}>
          Doanh nghiệp cần được xác minh trước khi dùng Candidate Discovery và gửi lời mời. Tin tuyển dụng của DN chưa xác minh sẽ có chỉ báo “cần xác minh”.
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Briefcase} label="Tin đang đăng" value={myJobs.filter((j) => j.status === "PUBLISHED").length} hint={`${myJobs.length} tin tổng cộng`} href="/recruiter/jobs" />
        <StatCard icon={Users} label="Đơn chờ xem xét" value={myApps.filter((a) => a.status === "PENDING").length} hint={`${myApps.length} đơn tổng cộng`} tone="danger" href="/recruiter/applications" />
        <StatCard icon={Inbox} label="Lời mời đã gửi" value={myInv.length} hint={`${myInv.filter((i) => i.status === "ACCEPTED").length} được chấp nhận`} tone="success" href="/recruiter/invitations" />
        <StatCard icon={SearchCheck} label="Lượt xem hồ sơ" value={`${q.used}/${q.max}`} hint="Chu kỳ hiện tại" tone="neutral" href="/recruiter/discovery" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Đơn ứng tuyển mới nhất" action={<Button href="/recruiter/applications" size="sm" variant="soft" iconRight={ArrowRight}>Xem tất cả</Button>} />
          <ul className="divide-y divide-slate-100">
            {myApps.slice(0, 5).map((a) => (
              <li key={a.id} className="flex items-center gap-3 px-5 py-3.5 text-sm">
                <div className="min-w-0 flex-1"><p className="truncate font-medium text-slate-900">{a.candidateName}</p><p className="truncate text-xs text-slate-500">{jobs.find((j) => j.id === a.jobId)?.title} · {formatDate(a.appliedAt)}</p></div>
                <StatusBadge map={APP_STATUS} value={a.status} />
              </li>
            ))}
            {myApps.length === 0 && <li className="p-6 text-center text-sm text-slate-500">Chưa có đơn ứng tuyển.</li>}
          </ul>
        </Card>
        <div className="space-y-6">
          <Card className="p-5">
            <h3 className="text-sm font-semibold text-slate-900">Hạn mức Candidate Discovery</h3>
            <p className="mt-2 text-2xl font-bold text-slate-900">{q.used}<span className="text-base font-medium text-slate-400"> / {q.max}</span></p>
            <ProgressBar className="mt-3" value={q.used} max={q.max || 1} tone={q.max && q.used >= q.max ? "danger" : "primary"} label="Lượt xem hồ sơ" />
            <Link href="/recruiter/subscription" className="mt-3 inline-block text-sm font-medium text-primary-600 hover:underline">Quản lý gói →</Link>
          </Card>
          <Card>
            <CardHeader title="Tin của bạn" />
            <ul className="divide-y divide-slate-100">{myJobs.slice(0, 4).map((j) => <li key={j.id} className="flex items-center justify-between gap-2 px-5 py-3 text-sm"><span className="truncate text-slate-700">{j.title}</span><StatusBadge map={JOB_STATUS} value={j.status} /></li>)}</ul>
          </Card>
        </div>
      </div>
    </>
  );
}
