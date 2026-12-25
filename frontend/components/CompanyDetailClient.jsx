"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Briefcase,
  ExternalLink,
  Globe,
  MapPin,
  Users,
  Wallet,
} from "lucide-react";
import { apiRequest } from "@/lib/apiClient";
import CompanyCoverPattern from "./CompanyCoverPattern";
import { formatDate, formatSalary, LEVELS, WORK_TYPES } from "@/lib/format";
import JobBookmark from "./JobBookmark";

function companyInitials(name = "") {
  return (
    name
      .match(/[\p{L}\p{N}]+/gu)
      ?.slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toLocaleUpperCase("vi") || "DN"
  );
}

export default function CompanyDetailClient({ companyId }) {
  const [page, setPage] = useState(0);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    apiRequest(`/api/companies/public/${encodeURIComponent(companyId)}?page=${page}&size=12`, {
      signal: controller.signal,
    })
      .then((res) => {
        if (!active) return;
        setData(res);
        setError("");
      })
      .catch((err) => {
        if (!active || err?.name === "AbortError") return;
        setError(err?.message || "Không tìm thấy thông tin doanh nghiệp hoặc doanh nghiệp hiện chưa có tin đang tuyển.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [companyId, page]);

  if (loading) {
    return (
      <main className="mx-auto w-full max-w-[1240px] flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <div className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <div className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          <div className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        </div>
      </main>
    );
  }

  if (error || !data?.company) {
    return (
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-16 text-center">
        <h1 className="text-xl font-bold text-slate-900">Không tìm thấy doanh nghiệp</h1>
        <p className="mt-2 text-sm text-slate-600">{error || "Doanh nghiệp này hiện chưa có tin tuyển dụng công khai."}</p>
        <Link
          href="/companies"
          className="mt-5 inline-flex items-center gap-2 rounded-full bg-brand-blue px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-blue-hover"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Quay lại danh bạ doanh nghiệp
        </Link>
      </main>
    );
  }

  const { company } = data;
  const jobsPage = data.jobs || { content: [], totalElements: 0, totalPages: 0 };
  const openJobs = Array.isArray(jobsPage.content) ? jobsPage.content : [];

  return (
    <main id="main" className="flex-1 bg-canvas pb-14">
      <div className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-[1240px] items-center gap-2 px-4 py-3 text-xs font-medium text-slate-500 sm:px-6 lg:px-8">
          <Link href="/companies" className="inline-flex items-center gap-1.5 text-brand-blue-dark hover:underline">
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Danh bạ doanh nghiệp
          </Link>
          <span aria-hidden="true">/</span>
          <span className="truncate text-slate-700">{company.name}</span>
        </div>
      </div>

      <div className="mx-auto max-w-[1240px] px-4 pt-6 sm:px-6 lg:px-8">
        {/* Company Header Banner */}
        <header className="tvn-fade-up overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <CompanyCoverPattern
            companyId={company.id}
            industry={company.industry}
            coverUrl={company.coverUrl}
            className="h-24 sm:h-32"
          />
          <div className="relative z-10 px-5 pb-6 sm:px-8">
            <div className="flex flex-col gap-4 pt-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex items-start gap-4 sm:items-end">
                <div className="-mt-12 flex size-20 shrink-0 items-center justify-center rounded-2xl border-4 border-white bg-brand-blue text-xl font-extrabold text-white shadow-sm sm:-mt-14">
                  {companyInitials(company.name)}
                </div>
                <div className="min-w-0 pb-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-xl font-extrabold tracking-tight text-[#12263F] sm:text-2xl">
                      {company.name}
                    </h1>
                    {company.verified ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                        <BadgeCheck className="size-3.5" aria-hidden="true" />
                        Đã xác minh
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600 ring-1 ring-slate-200">
                        Chưa xác minh
                      </span>
                    )}
                    <Link
                      href="/help#trust-center"
                      className="text-xs font-semibold text-[#0369A1] hover:underline"
                    >
                      Tìm hiểu quy trình xác minh
                    </Link>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs font-medium text-slate-600">
                    {company.industry && (
                      <span className="inline-flex items-center gap-1 text-brand-blue-dark">
                        <Briefcase className="size-3.5" aria-hidden="true" />
                        {company.industry}
                      </span>
                    )}
                    {company.location && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="size-3.5 text-slate-400" aria-hidden="true" />
                        {company.location}
                      </span>
                    )}
                    {company.companySize && (
                      <span className="inline-flex items-center gap-1">
                        <Users className="size-3.5 text-slate-400" aria-hidden="true" />
                        {company.companySize}
                      </span>
                    )}
                    {company.website && /^https?:\/\//i.test(company.website) && (
                      <a
                        href={company.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-brand-blue-dark hover:underline"
                      >
                        <Globe className="size-3.5" aria-hidden="true" />
                        Website
                        <ExternalLink className="size-3" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
              <div className="text-xs font-bold text-brand-blue-dark">
                {jobsPage.totalElements} vị trí đang tuyển
              </div>
            </div>
          </div>
        </header>

        <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* About, Culture & Benefits */}
          <div className="space-y-4 lg:col-span-4">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
              <h2 className="text-sm font-extrabold uppercase tracking-wide text-slate-500">
                Giới thiệu doanh nghiệp
              </h2>
              <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">
                {company.description || "Doanh nghiệp chưa cập nhật mô tả chi tiết."}
              </p>
              {company.cultureDescription && (
                <div className="border-t border-slate-100 pt-4">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">Văn hóa làm việc</h3>
                  <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                    {company.cultureDescription}
                  </p>
                </div>
              )}
              {company.benefitsDescription && (
                <div className="border-t border-slate-100 pt-4">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">Phúc lợi nổi bật</h3>
                  <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                    {company.benefitsDescription}
                  </p>
                </div>
              )}
            </section>
          </div>

          {/* Open Jobs List */}
          <section className="space-y-4 lg:col-span-8">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-[#12263F]">
                Vị trí đang tuyển ({jobsPage.totalElements})
              </h2>
            </div>

            {openJobs.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                Hiện doanh nghiệp chưa có vị trí nào đang mở.
              </div>
            ) : (
              <div className="tvn-stagger space-y-3">
                {openJobs.map((job) => (
                  <article
                    key={job.id}
                    className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-[border-color,box-shadow,transform] duration-150 hover:-translate-y-0.5 hover:border-brand-blue hover:shadow-sm motion-reduce:hover:translate-y-0"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          href={`/jobs/${job.slug}`}
                          className="text-base font-bold text-[#12263F] transition-colors group-hover:text-brand-blue-dark"
                        >
                          {job.title}
                        </Link>
                        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1 font-bold tabular-nums text-brand-red">
                            <Wallet className="size-3.5" aria-hidden="true" />
                            {formatSalary(job)}
                          </span>
                          {job.location && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5">
                              <MapPin className="size-3 text-slate-400" aria-hidden="true" />
                              {job.location}
                            </span>
                          )}
                          {job.workType && (
                            <span className="rounded-md bg-brand-blue-soft/70 px-2 py-0.5 font-medium text-brand-blue-dark">
                              {WORK_TYPES[job.workType] || job.workType}
                            </span>
                          )}
                          {job.level && (
                            <span className="rounded-md bg-slate-100 px-2 py-0.5">
                              {LEVELS[job.level] || job.level}
                            </span>
                          )}
                          {job.expiresAt && (
                            <span className="text-slate-400">Hạn {formatDate(job.expiresAt)}</span>
                          )}
                        </div>
                      </div>
                      <JobBookmark job={job} />
                    </div>
                    <div className="mt-3.5 flex justify-end border-t border-slate-100 pt-3">
                      <Link
                        href={`/jobs/${job.slug}`}
                        className="inline-flex items-center gap-1 text-xs font-bold text-brand-blue-dark hover:text-brand-blue"
                      >
                        Xem chi tiết & ứng tuyển
                        <ArrowRight className="size-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            )}

            {jobsPage.totalPages > 1 && (
              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
                <span>Trang {page + 1} / {jobsPage.totalPages}</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={page <= 0}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                  >
                    Trước
                  </button>
                  <button
                    type="button"
                    disabled={page + 1 >= jobsPage.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                  >
                    Sau
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
