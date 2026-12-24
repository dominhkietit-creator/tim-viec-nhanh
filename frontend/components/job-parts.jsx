"use client";

import Link from "next/link";
import { MapPin, Briefcase, Clock, BadgeCheck, ShieldAlert, ShieldCheck, AlertTriangle, Banknote } from "lucide-react";
import { Badge, Card, SkillChip } from "@/components/ui";
import { RISK, LEVELS, WORK_TYPES, formatSalary, formatDate, cx } from "@/lib/format";
import { useStore } from "@/lib/store";

export function RiskBadge({ level }) {
  if (!level || !RISK[level]) return null;
  const r = RISK[level];
  const Icon = level === "LOW" ? ShieldCheck : level === "HIGH_CAUTION" ? ShieldAlert : AlertTriangle;
  return <Badge tone={r.tone} icon={Icon}>{r.label}</Badge>;
}

export function CompanyName({ company, className }) {
  return (
    <span className={cx("inline-flex items-center gap-1", className)}>
      {company?.name || "—"}
      {company?.verificationStatus === "VERIFIED" && <BadgeCheck className="size-4 text-primary-500" aria-label="Doanh nghiệp đã xác minh" />}
    </span>
  );
}

export function useSkillName() {
  const skills = useStore((s) => s.skills);
  return (id) => skills.find((k) => k.id === id)?.name || `#${id}`;
}

export function JobCard({ job, company, href, footer, skillKinds }) {
  const skillName = useSkillName();
  return (
    <Card className="p-5 transition hover:shadow-pop">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href={href || `/jobs?job=${job.id}`} className="line-clamp-2 text-base font-semibold text-slate-900 hover:text-primary-600">{job.title}</Link>
          <p className="mt-1 text-sm text-slate-600"><CompanyName company={company} /></p>
        </div>
        <RiskBadge level={job.riskLevel} />
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-slate-500">
        <span className="inline-flex items-center gap-1.5"><MapPin className="size-4" />{job.location}</span>
        <span className="inline-flex items-center gap-1.5"><Briefcase className="size-4" />{LEVELS[job.level]} · {WORK_TYPES[job.workType]}</span>
        <span className="inline-flex items-center gap-1.5 font-medium text-slate-700"><Banknote className="size-4 text-slate-400" />{formatSalary(job)}</span>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {job.skills.slice(0, 5).map((s) => (
          <SkillChip key={s.skillId} name={skillName(s.skillId)} kind={skillKinds ? skillKinds(s.skillId) : "neutral"} />
        ))}
      </div>
      <div className="mt-4 flex items-center justify-between text-xs text-slate-400">
        <span className="inline-flex items-center gap-1"><Clock className="size-3.5" />Đăng {formatDate(job.postedAt)}</span>
        {footer}
      </div>
    </Card>
  );
}
