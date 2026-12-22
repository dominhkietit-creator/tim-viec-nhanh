import { cache } from "react";

const backend = () => process.env.JOB_SERVICE_URL || "http://localhost:8083";
export const siteUrl = process.env.SITE_URL || "http://localhost:3000";

export async function publicJobs(query = {}) {
  const params = new URLSearchParams(query);
  const response = await fetch(`${backend()}/api/jobs?${params}`, {
    cache: "no-store", signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error("Không tải được tin tuyển dụng.");
  return (await response.json()).data;
}

export const publicJob = cache(async (slug) => {
  const response = await fetch(`${backend()}/api/jobs/${encodeURIComponent(slug)}`, {
    cache: "no-store", signal: AbortSignal.timeout(5000),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("Không tải được tin tuyển dụng.");
  return (await response.json()).data;
});


export const publicCompanies = cache(async () => {
  const companies = new Map();
  for (let page = 0; ; page++) {
    const result = await publicJobs({ size: "50", page: String(page) });
    for (const job of result.content) {
      if (!job.companyId || !job.companyName) continue;
      let company = companies.get(job.companyId);
      if (!company) {
        company = { id: job.companyId, name: job.companyName, jobs: [] };
        companies.set(company.id, company);
      }
      company.jobs.push(job);
    }
    if (page + 1 >= result.totalPages || !result.content.length) break;
  }
  return [...companies.values()].sort((left, right) =>
    right.jobs.length - left.jobs.length || left.name.localeCompare(right.name, "vi"));
});

export async function publicCvTemplates() {
  const service = process.env.CV_SERVICE_URL || "http://localhost:8082";
  const response = await fetch(service + "/api/cv-templates", {
    cache: "no-store", signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error("Không tải được mẫu CV.");
  return (await response.json()).data;
}
