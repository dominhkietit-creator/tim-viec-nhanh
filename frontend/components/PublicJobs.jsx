import JobBookmark from "./JobBookmark";
import Link from "next/link";
import { ArrowRight, BriefcaseBusiness, MapPin, Search, Wallet } from "lucide-react";

export const workTypes = {
  FULL_TIME: "Toàn thời gian", PART_TIME: "Bán thời gian", INTERNSHIP: "Thực tập",
  REMOTE: "Từ xa", HYBRID: "Kết hợp",
};

export const jobLevels = { INTERN: "Thực tập sinh", FRESHER: "Mới tốt nghiệp", JUNIOR: "Junior", MIDDLE: "Middle", SENIOR: "Senior" };
export const jobSorts = { latest: "Mới nhất", salaryDesc: "Lương cao trước", expiringSoon: "Sắp hết hạn" };

export function salaryLabel(job) {
  const amount = (value) => Number(value / 1_000_000).toLocaleString("vi-VN");
  if (job.salaryNegotiable) return "Lương thỏa thuận";
  if (job.salaryMin != null && job.salaryMax != null) return `${amount(job.salaryMin)}–${amount(job.salaryMax)} triệu ₫/tháng`;
  if (job.salaryMin != null) return `Từ ${amount(job.salaryMin)} triệu ₫/tháng`;
  if (job.salaryMax != null) return `Đến ${amount(job.salaryMax)} triệu ₫/tháng`;
  return "Chưa công bố lương";
}


export function JobSearch({ keyword, location, retainedFilters }) {
  return <form action="/jobs" className="st-search">
    {Object.entries(retainedFilters ?? {}).filter(([, value]) => value).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
    <label><Search size={19} aria-hidden="true" /><input aria-label="Vị trí, kỹ năng hoặc công ty" name="q" defaultValue={keyword} placeholder="Vị trí, kỹ năng hoặc công ty" /></label>
    <label><MapPin size={19} aria-hidden="true" /><input aria-label="Địa điểm" name="loc" defaultValue={location} placeholder="Tất cả địa điểm" /></label>
    <button className="st-primary"><Search size={17} aria-hidden="true" />Tìm việc</button>
  </form>;
}

export function PublicJobList({ jobs, stacked = false }) {
  return <ul className={stacked ? "st-jobs st-jobs-stacked" : "st-jobs"}>
    {jobs.map((job) => <li key={job.id} className="st-card st-job">
      <div className="st-job-top">
        <span className="st-company-icon" aria-hidden="true">{job.companyName?.match(/[\p{L}\p{N}]+/gu)?.slice(0, 2).map((word) => word[0]).join("").toLocaleUpperCase("vi") || "TV"}</span>
        <div><h3><Link href={`/jobs/${job.slug}`}>{job.title}</Link></h3><p>{job.companyName}</p></div>
        <JobBookmark job={job} />
      </div>
      <div className="st-job-meta">
        <span><MapPin size={16} aria-hidden="true" />{job.location}</span>
        {workTypes[job.workType] && <span><BriefcaseBusiness size={16} aria-hidden="true" />{workTypes[job.workType]}</span>}
      </div>
      <div className="st-job-bottom">
        <span><Wallet size={17} aria-hidden="true" />{salaryLabel(job)}</span>
        <Link href={`/jobs/${job.slug}`} aria-label={`Xem chi tiết ${job.title}`}>Xem chi tiết <ArrowRight size={16} aria-hidden="true" /></Link>
      </div>
    </li>)}
  </ul>;
}

