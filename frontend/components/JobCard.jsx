"use client";

import {
  MapPinIcon,
  DollarIcon,
  BriefcaseIcon,
  GradCapIcon,
  ShieldCheckIcon,
  AlertTriangleIcon,
  FlameIcon,
  StarIcon,
  CrownIcon,
  HeartIcon,
  ArrowRightIcon,
  CompanyLogo,
} from "./Icons";

export default function JobCard({
  job,
  saved = false,
  selected = false,
  onToggleSave,
  onSelect,
  onApply,
}) {
  return (
    <article
      onClick={() => onSelect?.(job)}
      className={`card-surface card-surface-hover rounded-2xl p-4 ${
        onSelect ? "cursor-pointer" : ""
      } ${selected ? "border-brand-blue ring-2 ring-brand-blue/20" : ""}`}
    >
      <div className="flex items-start gap-3.5">
        <CompanyLogo brand={job.companyBrand} code={job.companyCode} />

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                {job.badgeType === "hot" && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-brand-red-soft px-2 py-0.5 text-[11px] font-bold text-brand-red border border-brand-red-border/60">
                    <FlameIcon className="h-3 w-3" />
                    {job.badgeLabel}
                  </span>
                )}
                {job.badgeType === "new" && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F8F0] px-2 py-0.5 text-[11px] font-bold text-[#168A5C] border border-[#BEEAD4]">
                    <StarIcon className="h-3 w-3" />
                    {job.badgeLabel}
                  </span>
                )}
                {job.badgeType === "top" && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-brand-blue-soft px-2 py-0.5 text-[11px] font-bold text-brand-blue-dark border border-brand-blue-border">
                    <CrownIcon className="h-3 w-3 text-[#F59E0B]" />
                    {job.badgeLabel}
                  </span>
                )}
                <span className="rounded-full bg-brand-blue-soft px-2 py-0.5 font-mono text-[10px] font-bold text-brand-blue-dark">
                  AI {job.matchScore}%
                </span>
                {job.riskLevel === "LOW" ? (
                  <span
                    className="inline-flex items-center gap-1 rounded-full border border-[#BEEAD4] bg-[#E8F8F0] px-2 py-0.5 text-[10px] font-bold text-[#168A5C]"
                    title="Doanh nghiệp đã xác minh & công khai khung lương"
                  >
                    <ShieldCheckIcon className="h-3 w-3" />
                    An toàn
                  </span>
                ) : (
                  <span
                    className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800"
                    title="Doanh nghiệp chưa xác minh đầy đủ, cần kiểm chứng trước khi phỏng vấn"
                  >
                    <AlertTriangleIcon className="h-3 w-3" />
                    Cần kiểm chứng
                  </span>
                )}
              </div>
              <h3 className="mt-1.5 truncate text-base font-extrabold text-[#12263F]">
                {job.title}
              </h3>
              <p className="text-xs font-semibold text-ink-secondary">{job.company}</p>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleSave?.(job.id);
              }}
              aria-label={saved ? "Bỏ lưu việc làm" : "Lưu việc làm"}
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-colors cursor-pointer ${
                saved
                  ? "border-brand-red-border bg-brand-red-soft text-brand-red"
                  : "border-line bg-canvas text-ink-muted hover:border-brand-red-border hover:text-brand-red"
              }`}
            >
              <HeartIcon filled={saved} className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs font-medium text-[#3C5571]">
            <span className="inline-flex items-center gap-1">
              <MapPinIcon className="h-3.5 w-3.5 text-ink-muted" />
              {job.location}
            </span>
            <span className="inline-flex items-center gap-1 font-bold text-[#12263F]">
              <DollarIcon className="h-3.5 w-3.5 text-brand-blue" />
              {job.salary}
            </span>
            <span className="inline-flex items-center gap-1">
              <BriefcaseIcon className="h-3.5 w-3.5 text-ink-muted" />
              {job.workType}
            </span>
            {job.minEducationLabel && (
              <span className="inline-flex items-center gap-1 text-brand-blue-dark font-semibold">
                <GradCapIcon className="h-3.5 w-3.5 text-brand-blue" />
                {job.minEducationLabel}
                {job.salaryTiers?.length > 1 ? ` · ${job.salaryTiers.length} bậc lương` : ""}
              </span>
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {job.skills.map((skill) => (
                <span
                  key={skill}
                  className="rounded-full bg-brand-blue-soft px-2.5 py-0.5 text-[11px] font-semibold text-brand-blue-dark"
                >
                  {skill}
                </span>
              ))}
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onApply?.(job);
              }}
              className="inline-flex items-center gap-1 rounded-full bg-brand-red px-3.5 py-1.5 text-xs font-bold text-white hover:bg-brand-red-hover cursor-pointer"
            >
              Ứng tuyển ngay
              <ArrowRightIcon className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
