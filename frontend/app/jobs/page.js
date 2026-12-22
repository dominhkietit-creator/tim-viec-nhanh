import { Suspense } from "react";
import Link from "next/link";
import JobFilters from "@/components/JobFilters";
import { JobSearch, PublicJobList, jobLevels, jobSorts, workTypes } from "@/components/PublicJobs";
import { publicJobs } from "@/lib/public-data";

export const metadata = {
  title: "Tìm việc làm",
  description: "Tìm tin tuyển dụng theo chức danh, địa điểm và hình thức làm việc trên Tìm Việc Nhanh.",
  alternates: { canonical: "/jobs" },
};

async function Results({ searchParams }) {
  const query = await searchParams;
  const keyword = typeof query.q === "string" ? query.q.trim() : "";
  const location = typeof query.loc === "string" ? query.loc.trim() : "";
  const workType = Object.hasOwn(workTypes, query.type) ? query.type : "";
  const level = Object.hasOwn(jobLevels, query.level) ? query.level : "";
  const sortBy = Object.hasOwn(jobSorts, query.sort) ? query.sort : "";
  const salary = typeof query.salary === "string" && /^\d{1,4}$/.test(query.salary) && Number(query.salary) <= 1000 ? Number(query.salary) : 0;
  const page = Math.min(500, Math.max(0, Number.parseInt(query.page, 10) || 0));
  const filters = Object.fromEntries(Object.entries({ keyword, location, workType, level, sortBy, salaryMin: salary * 1_000_000 }).filter(([, value]) => value));
  let results;
  try { results = await publicJobs({ ...filters, page: String(page), size: "18" }); } catch {}
  const link = (number) => `/jobs?${new URLSearchParams(Object.fromEntries(Object.entries({ q: keyword, loc: location, type: workType, level, sort: sortBy, salary, page: String(number) }).filter(([, v]) => v)))}`;
  const active = [
    ["loc", location, location], ["type", workType, workTypes[workType]],
    ["level", level, jobLevels[level]], ["salary", salary, `Từ ${salary} triệu ₫`],
  ].filter(([, value]) => value);
  const remove = (key) => {
    const params = new URLSearchParams(link(0).split("?")[1]);
    params.delete(key);
    params.delete("page");
    return `/jobs?${params}`;
  };
  return <>
    <div className="st-wrap st-list-search"><div className="career-search-panel">
      <h1>Khám phá việc làm</h1>
      <JobSearch key={JSON.stringify([keyword, location, workType, level, sortBy, salary])} retainedFilters={{ type: workType, level, sort: sortBy, salary }} keyword={keyword} location={location} />
    </div></div>
    <div className="st-wrap st-results">
      <JobFilters key={JSON.stringify([keyword, location, workType, level, sortBy, salary])}>
        <label>Địa điểm<input name="loc" form="job-filter-form" defaultValue={location} placeholder="Tất cả địa điểm" /></label>
        <label>Mức lương tối thiểu (triệu ₫)<input name="salary" form="job-filter-form" type="number" min="1" max="1000" defaultValue={salary || ""} /></label>
        {[["level", "Kinh nghiệm", level, jobLevels], ["type", "Hình thức làm việc", workType, workTypes], ["sort", "Sắp xếp", sortBy, jobSorts]].map(([name, label, value, options]) =>
          <label key={name}>{label}<select name={name} defaultValue={value} form="job-filter-form">
            <option value="">Tất cả</option>
            {Object.entries(options).map(([key, title]) => <option key={key} value={key}>{title}</option>)}
          </select></label>)}
        <form action="/jobs" id="job-filter-form" className="st-row">
          <input type="hidden" name="q" value={keyword} />
          <Link href="/jobs" className="st-link">Xóa bộ lọc</Link><button className="st-primary">Áp dụng</button>
        </form>
      </JobFilters>
      <section className="st-results-list" aria-labelledby="results-heading">
        <h2 id="results-heading">{results ? `${results.totalElements} việc làm phù hợp` : "Kết quả tìm kiếm"}</h2>
        {!!active.length && <div className="st-chips">{active.map(([key, , label]) => <Link key={key} href={remove(key)} aria-label={`Bỏ lọc ${label}`}>{label} ×</Link>)}</div>}
        {!results ? <p role="alert" className="st-card">Chưa thể tải kết quả. Vui lòng thử lại.</p> :
          results.content.length ? <PublicJobList jobs={results.content} stacked /> : <div className="st-card st-empty">
            <h2>Không tìm thấy việc làm phù hợp</h2><Link href="/jobs" className="st-outline">Xóa bộ lọc</Link>
          </div>}
        {results?.totalPages > 1 && <nav aria-label="Phân trang việc làm" className="flex items-center gap-4">
          {page > 0 && <Link href={link(page - 1)} className="st-outline">Trang trước</Link>}
          <span>Trang {page + 1} / {results.totalPages}</span>
          {page + 1 < results.totalPages && <Link href={link(page + 1)} className="st-outline">Trang sau</Link>}
        </nav>}
      </section>
    </div>
  </>;
}

export default function JobsPage({ searchParams }) {
  return <main id="main" className="st-root">
    <Suspense fallback={<p className="st-wrap st-section" role="status">Đang tải việc làm…</p>}><Results searchParams={searchParams} /></Suspense>
  </main>;
}
