import Link from "next/link";
import { notFound } from "next/navigation";
import { publicJob } from "@/lib/public-data";
import { salaryLabel, workTypes } from "@/components/PublicJobs";
import { ArrowLeft, BriefcaseBusiness, Building2, CalendarDays, MapPin, Wallet } from "lucide-react";
import JobActions, { DetailActions } from "@/components/JobActions";
import { EDUCATION, LEVELS, formatVND } from "@/lib/format";

export const instant = false;

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const job = await publicJob(slug);
  if (!job) return { title: "Không tìm thấy tin tuyển dụng", robots: { index: false } };
  const description = job.description.replace(/\s+/g, " ").trim().slice(0, 158);
  const path = `/jobs/${job.slug}`;
  return { title: job.title, description, alternates: { canonical: path },
    openGraph: { type: "website", title: job.title, description, url: path, locale: "vi_VN", siteName: "Tìm Việc Nhanh" } };
}

export default async function JobDetailsPage({ params }) {
  const { slug } = await params;
  const job = await publicJob(slug);
  if (!job) notFound();
  return <main id="main" className="st-root">
    <div className="st-wrap st-detail">
      <Link className="st-link" href="/jobs"><ArrowLeft size={17} /> Việc làm <span>/ {job.title}</span></Link>
      <header className="st-card st-detail-heading">
        <span className="st-company-icon"><Building2 size={30} aria-hidden="true" /></span>
        <div className="st-detail-title">
          <h1>{job.title}</h1><p>{job.companyName}</p>
          <div className="st-job-meta">
            <span><MapPin size={17} />{job.location}</span>
            {workTypes[job.workType] && <span><BriefcaseBusiness size={17} />{workTypes[job.workType]}</span>}
            <span><Wallet size={17} />{salaryLabel(job)}</span>
            {job.expiresAt && <span><CalendarDays size={17} />Hạn ứng tuyển <time dateTime={job.expiresAt}>{new Date(job.expiresAt).toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}</time></span>}
          </div>
        </div>
        <DetailActions job={job} />
      </header>
      <div className="st-detail-grid">
        <article className="st-card st-description">
          {[["Mô tả công việc", job.description], ["Yêu cầu", job.requirements], ["Quyền lợi", job.benefits]].filter(([, value]) => value).map(([label, value]) =>
            <section key={label}><h2>{label}</h2><p className="whitespace-pre-line">{value}</p></section>)}
          {!!job.skills?.length && <section><h2>Kỹ năng</h2><ul className="st-chips">{job.skills.map((skill) => <li key={skill.skillId}>{skill.skillName}</li>)}</ul></section>}
          {!!job.salaryTiers?.length && <section>
            <h2>Khung lương theo bậc</h2>
            <ul className="grid gap-3 sm:grid-cols-2">
              {job.salaryTiers.map((tier, index) => <li key={`${tier.level}-${tier.education}-${index}`} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 transition duration-200 hover:-translate-y-0.5 hover:border-primary-200 hover:bg-white hover:shadow-sm motion-reduce:transition-none motion-reduce:hover:transform-none">
                <h3 className="font-semibold text-slate-900">{LEVELS[tier.level] || tier.level} · {EDUCATION[tier.education] || tier.education}</h3>
                <p className="mt-1 text-sm font-medium text-primary-800">{tier.salaryMin != null ? formatVND(tier.salaryMin) : "Thỏa thuận"}{tier.salaryMax != null ? ` – ${formatVND(tier.salaryMax)}` : ""} / tháng</p>
                {tier.minExperienceMonths > 0 && <p className="mt-1 text-xs text-slate-600">Từ {tier.minExperienceMonths} tháng kinh nghiệm</p>}
                {tier.requirementNote && <p className="mt-2 text-sm leading-relaxed text-slate-600">{tier.requirementNote}</p>}
              </li>)}
            </ul>
          </section>}
        </article>
        <section className="st-card st-company"><h2>Thông tin công ty</h2><p>{job.companyName}</p><Link className="st-link" href="/companies">Xem danh sách công ty</Link></section>
        <JobActions job={job} />
      </div>
    </div>
  </main>;
}
