import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Briefcase,
  Building2,
  CalendarClock,
  Clock,
  GraduationCap,
  Layers,
  MapPin,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
import { publicJob } from "@/lib/public-data";
import { EDUCATION, formatDate, formatSalary, formatVND, LEVELS, WORK_TYPES } from "@/lib/format";
import JobBookmark from "@/components/JobBookmark";
import JobSafetyPanel from "@/components/JobSafetyPanel";
import { JobApplyCta, JobShareButton, MobileStickyApplyBar } from "@/components/JobDetailClient";

export const instant = false;

function companyInitials(name = "") {
  return (
    name
      .match(/[\p{L}\p{N}]+/gu)
      ?.slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toLocaleUpperCase("vi") || "TV"
  );
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const job = await publicJob(slug);
  if (!job) return { title: "Không tìm thấy tin tuyển dụng", robots: { index: false } };
  const description = (job.description || "").replace(/\s+/g, " ").trim().slice(0, 158);
  const path = `/jobs/${job.slug}`;
  return {
    title: `${job.title} — ${job.companyName} | Tìm Việc Nhanh`,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      title: job.title,
      description,
      url: path,
      locale: "vi_VN",
      siteName: "Tìm Việc Nhanh",
    },
  };
}

export default async function JobDetailsPage({ params }) {
  const { slug } = await params;
  const job = await publicJob(slug);
  if (!job) notFound();

  const requiredSkills = (job.skills || []).filter((s) => s.required !== false);
  const preferredSkills = (job.skills || []).filter((s) => s.required === false);

  return (
    <main id="main" className="flex-1 bg-canvas pb-24 lg:pb-14">
      {/* Top Breadcrumb Bar */}
      <div className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-[1240px] items-center gap-2 px-4 py-3 text-xs font-medium text-slate-500 sm:px-6 lg:px-8">
          <Link href="/jobs" className="inline-flex items-center gap-1.5 text-brand-blue-dark hover:underline">
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Tìm việc làm
          </Link>
          <span aria-hidden="true">/</span>
          <span className="truncate text-slate-700">{job.title}</span>
        </div>
      </div>

      <div className="mx-auto max-w-[1240px] px-4 pt-6 sm:px-6 lg:px-8">
        {/* Job Overview Header */}
        <header className="tvn-fade-up rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-brand-blue-soft text-base font-extrabold text-brand-blue-dark ring-1 ring-brand-blue-border">
                {companyInitials(job.companyName)}
              </div>
              <div className="min-w-0">
                <h1 className="text-xl font-extrabold tracking-tight text-[#12263F] sm:text-2xl lg:text-[26px]">
                  {job.title}
                </h1>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm">
                  {job.companyId ? (
                    <Link
                      href={`/companies/${job.companyId}`}
                      className="inline-flex items-center gap-1.5 font-semibold text-slate-700 transition-colors hover:text-brand-blue-dark"
                    >
                      <Building2 className="size-4 text-slate-400" aria-hidden="true" />
                      {job.companyName}
                    </Link>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                      <Building2 className="size-4 text-slate-400" aria-hidden="true" />
                      {job.companyName}
                    </span>
                  )}
                  {(job.companyVerified || job.companyVerificationStatus === "VERIFIED") && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200/70">
                      <BadgeCheck className="size-3.5" aria-hidden="true" />
                      Doanh nghiệp xác thực
                    </span>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-brand-red-soft px-3 py-1.5 font-extrabold tabular-nums text-brand-red">
                    <Wallet className="size-3.5" aria-hidden="true" />
                    {formatSalary(job)}
                  </span>
                  {job.location && (
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 font-semibold text-slate-700">
                      <MapPin className="size-3.5 text-brand-blue" aria-hidden="true" />
                      {job.location}
                    </span>
                  )}
                  {job.workType && (
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-brand-blue-soft/70 px-3 py-1.5 font-semibold text-brand-blue-dark">
                      <Briefcase className="size-3.5" aria-hidden="true" />
                      {WORK_TYPES[job.workType] || job.workType}
                    </span>
                  )}
                  {job.level && (
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 font-semibold text-slate-700">
                      <Layers className="size-3.5 text-slate-500" aria-hidden="true" />
                      {LEVELS[job.level] || job.level}
                    </span>
                  )}
                  {job.expiresAt && (
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 font-medium text-slate-600">
                      <CalendarClock className="size-3.5 text-slate-400" aria-hidden="true" />
                      Hạn nộp: {formatDate(job.expiresAt)}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="hidden shrink-0 items-center gap-2 lg:flex">
              <JobShareButton title={job.title} />
              <JobBookmark job={job} />
              <JobApplyCta job={job} />
            </div>
          </div>
        </header>

        {/* 2-Column Body: Main Content + Sticky Right Sidebar */}
        <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Main Reading Column */}
          <article className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-8 lg:col-span-8">
            {job.description && (
              <section>
                <h2 className="text-base font-extrabold text-[#12263F]">Mô tả công việc</h2>
                <p className="mt-2.5 whitespace-pre-line text-sm leading-7 text-slate-700">
                  {job.description}
                </p>
              </section>
            )}

            {job.requirements && (
              <section className="border-t border-slate-100 pt-6">
                <h2 className="text-base font-extrabold text-[#12263F]">Yêu cầu ứng viên</h2>
                <p className="mt-2.5 whitespace-pre-line text-sm leading-7 text-slate-700">
                  {job.requirements}
                </p>
              </section>
            )}

            {job.benefits && (
              <section className="border-t border-slate-100 pt-6">
                <h2 className="text-base font-extrabold text-[#12263F]">Quyền lợi & đãi ngộ</h2>
                <p className="mt-2.5 whitespace-pre-line text-sm leading-7 text-slate-700">
                  {job.benefits}
                </p>
              </section>
            )}

            {(requiredSkills.length > 0 || preferredSkills.length > 0) && (
              <section className="border-t border-slate-100 pt-6 space-y-4">
                {requiredSkills.length > 0 && (
                  <div>
                    <h2 className="text-sm font-extrabold uppercase tracking-wide text-slate-500">
                      Kỹ năng chuyên môn
                    </h2>
                    <ul className="mt-2.5 flex flex-wrap gap-2">
                      {requiredSkills.map((skill, idx) => (
                        <li
                          key={skill.skillId || skill.id || idx}
                          className="rounded-lg border border-brand-blue-border bg-brand-blue-soft/60 px-3 py-1.5 text-xs font-semibold text-brand-blue-dark"
                        >
                          {skill.skillName || skill.name}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {preferredSkills.length > 0 && (
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                      Kỹ năng ưu tiên (Điểm cộng)
                    </h3>
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {preferredSkills.map((skill, idx) => (
                        <li
                          key={skill.skillId || skill.id || idx}
                          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700"
                        >
                          {skill.skillName || skill.name}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            )}

            {Array.isArray(job.salaryTiers) && job.salaryTiers.length > 0 && (
              <section className="border-t border-slate-100 pt-6">
                <h2 className="text-base font-extrabold text-[#12263F]">Khung lương theo cấp bậc</h2>
                <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                  {job.salaryTiers.map((tier, index) => (
                    <li
                      key={`${tier.level}-${tier.education}-${index}`}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 transition-[border-color,background-color] duration-150 hover:border-brand-blue-border hover:bg-white"
                    >
                      <h3 className="text-sm font-bold text-slate-900">
                        {LEVELS[tier.level] || tier.level} · {EDUCATION[tier.education] || tier.education}
                      </h3>
                      <p className="mt-1 text-sm font-bold tabular-nums text-brand-blue-dark">
                        {tier.salaryMin != null ? formatVND(tier.salaryMin) : "Thỏa thuận"}
                        {tier.salaryMax != null ? ` – ${formatVND(tier.salaryMax)}` : ""} / tháng
                      </p>
                      {tier.minExperienceMonths > 0 && (
                        <p className="mt-1 text-xs text-slate-600">
                          Từ {tier.minExperienceMonths} tháng kinh nghiệm
                        </p>
                      )}
                      {tier.requirementNote && (
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{tier.requirementNote}</p>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </article>

          {/* Sticky Right Sidebar */}
          <aside className="space-y-4 lg:sticky lg:top-20 lg:col-span-4">
            {/* Summary & Primary CTA Card */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
              <h2 className="text-sm font-extrabold uppercase tracking-wide text-slate-500">
                Thông tin tuyển dụng
              </h2>
              <dl className="space-y-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <dt className="flex items-center gap-2 text-slate-500">
                    <Wallet className="size-4 text-slate-400" aria-hidden="true" />
                    Mức lương
                  </dt>
                  <dd className="font-bold tabular-nums text-slate-900">{formatSalary(job)}</dd>
                </div>
                {job.industry && (
                  <div className="flex items-center justify-between gap-2">
                    <dt className="flex items-center gap-2 text-slate-500">
                      <Briefcase className="size-4 text-slate-400" aria-hidden="true" />
                      Ngành nghề
                    </dt>
                    <dd className="font-semibold text-slate-900">{job.industry}</dd>
                  </div>
                )}
                {job.minExperienceMonths != null && (
                  <div className="flex items-center justify-between gap-2">
                    <dt className="flex items-center gap-2 text-slate-500">
                      <Clock className="size-4 text-slate-400" aria-hidden="true" />
                      Kinh nghiệm
                    </dt>
                    <dd className="font-semibold text-slate-900">
                      {job.minExperienceMonths > 0 ? `Từ ${job.minExperienceMonths} tháng` : "Không yêu cầu"}
                    </dd>
                  </div>
                )}
                {job.educationLevel && (
                  <div className="flex items-center justify-between gap-2">
                    <dt className="flex items-center gap-2 text-slate-500">
                      <GraduationCap className="size-4 text-slate-400" aria-hidden="true" />
                      Học vấn
                    </dt>
                    <dd className="font-semibold text-slate-900">
                      {EDUCATION[job.educationLevel] || job.educationLevel}
                    </dd>
                  </div>
                )}
                {job.headcount != null && job.headcount > 0 && (
                  <div className="flex items-center justify-between gap-2">
                    <dt className="flex items-center gap-2 text-slate-500">
                      <Users className="size-4 text-slate-400" aria-hidden="true" />
                      Số lượng tuyển
                    </dt>
                    <dd className="font-semibold tabular-nums text-slate-900">{job.headcount} người</dd>
                  </div>
                )}
                {job.publishedAt && (
                  <div className="flex items-center justify-between gap-2">
                    <dt className="flex items-center gap-2 text-slate-500">
                      <CalendarClock className="size-4 text-slate-400" aria-hidden="true" />
                      Ngày đăng
                    </dt>
                    <dd className="font-medium text-slate-700">{formatDate(job.publishedAt)}</dd>
                  </div>
                )}
              </dl>

              <div className="space-y-2.5 border-t border-slate-100 pt-4">
                <JobApplyCta job={job} fullWidth />
                <Link
                  href={`/ai-studio?jobId=${job.id}`}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-violet-200 bg-violet-50/80 px-4 py-2.5 text-sm font-bold text-violet-700 transition-colors duration-150 hover:bg-violet-100"
                >
                  <Sparkles className="size-4" aria-hidden="true" />
                  So khớp CV & luyện phỏng vấn AI
                </Link>
              </div>
            </div>

            {/* Company Profile Card */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="text-sm font-extrabold uppercase tracking-wide text-slate-500">
                Doanh nghiệp tuyển dụng
              </h2>
              <div className="mt-3 flex items-center gap-3">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-blue-soft text-xs font-extrabold text-brand-blue-dark ring-1 ring-brand-blue-border">
                  {companyInitials(job.companyName)}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[#12263F]">{job.companyName}</p>
                  {job.location && <p className="truncate text-xs text-slate-500">{job.location}</p>}
                </div>
              </div>
              <Link
                href={job.companyId ? `/companies/${job.companyId}` : "/companies"}
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-brand-blue-dark hover:text-brand-blue hover:underline"
              >
                Xem trang doanh nghiệp & tin đang tuyển
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>

            {/* Candidate Job Safety & Verification Panel (backend-driven) */}
            <JobSafetyPanel job={job} mode="detail" />
          </aside>
        </div>
      </div>

      {/* Mobile Sticky Bottom Apply Bar */}
      <MobileStickyApplyBar job={job} />
    </main>
  );
}
