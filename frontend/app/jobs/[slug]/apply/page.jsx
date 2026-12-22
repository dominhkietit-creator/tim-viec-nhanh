import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Building2, MapPin } from "lucide-react";
import { publicJob } from "@/lib/public-data";
import JobApplication from "@/components/JobApplication";

export const instant = false;

export const metadata = { title: "Nộp hồ sơ", robots: { index: false, follow: false } };

export default async function ApplyPage({ params }) {
  const { slug } = await params;
  const job = await publicJob(slug);
  if (!job) notFound();
  return <main id="main" className="st-root">
    <div className="st-wrap st-narrow st-section">
      <Link className="st-link" href={`/jobs/${slug}`}><ArrowLeft size={17} /> Quay lại chi tiết việc làm</Link>
      <section className="st-card st-context">
        <span className="st-company-icon"><Building2 size={22} /></span>
        <div><p>Nộp hồ sơ ứng tuyển</p><h1>{job.title} — {job.companyName}</h1>
          <span className="st-job-meta"><MapPin size={16} />{job.location}</span></div>
      </section>
      <JobApplication job={job} />
    </div>
  </main>;
}

