"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  MapPin,
  RotateCcw,
  Search,
  Users,
} from "lucide-react";
import { apiRequest } from "@/lib/apiClient";
import CompanyCoverPattern from "./CompanyCoverPattern";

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

export default function CompaniesDirectoryClient() {
  const searchParams = useSearchParams();
  const [keywordInput, setKeywordInput] = useState(searchParams.get("q") || "");
  const [keyword, setKeyword] = useState(searchParams.get("q") || "");
  const [industry, setIndustry] = useState(searchParams.get("industry") || "");
  const [page, setPage] = useState(0);

  const [companies, setCompanies] = useState([]);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const t = window.setTimeout(() => {
      if (keywordInput !== keyword) {
        setKeyword(keywordInput);
        setPage(0);
      }
    }, 250);
    return () => window.clearTimeout(t);
  }, [keywordInput, keyword]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const sp = new URLSearchParams({ page: String(page), size: "12" });
    if (keyword.trim()) sp.set("keyword", keyword.trim());
    if (industry.trim()) sp.set("industry", industry.trim());

    apiRequest(`/api/companies/public?${sp.toString()}`, { signal: controller.signal })
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res?.content) ? res.content : Array.isArray(res) ? res : [];
        setCompanies(list);
        setTotalElements(Number(res?.totalElements ?? list.length));
        setTotalPages(Number(res?.totalPages ?? 1));
        setError("");
      })
      .catch((err) => {
        if (!active || err?.name === "AbortError") return;
        setError(err?.message || "Không thể tải danh bạ doanh nghiệp.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [page, keyword, industry]);

  const hasFilters = Boolean(keyword.trim() || industry.trim());

  const resetFilters = () => {
    setKeywordInput("");
    setKeyword("");
    setIndustry("");
    setPage(0);
  };

  return (
    <main id="main" className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-8 sm:px-6 lg:px-8">
      <section className="tvn-fade-up rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-brand-blue-dark">
              <Building2 className="size-3.5 text-brand-blue" aria-hidden="true" />
              Danh bạ doanh nghiệp công khai
            </span>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#12263F] sm:text-3xl">
              Doanh nghiệp đang tuyển dụng
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {loading
                ? "Đang tải danh sách doanh nghiệp…"
                : `${totalElements.toLocaleString("vi-VN")} doanh nghiệp có tin tuyển dụng đang mở`}
            </p>
          </div>
          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              Đặt lại bộ lọc
            </button>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setKeyword(keywordInput);
            setPage(0);
          }}
          className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-12"
        >
          <div className="relative sm:col-span-7">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              value={keywordInput}
              onChange={(e) => setKeywordInput(e.target.value)}
              placeholder="Tìm theo tên doanh nghiệp hoặc lĩnh vực…"
              aria-label="Tìm kiếm doanh nghiệp"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pl-10 pr-3 text-sm text-slate-900 placeholder:text-slate-400 transition-[border-color,background-color,box-shadow] duration-150 focus:border-brand-blue focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-blue/20"
            />
          </div>
          <div className="sm:col-span-3">
            <input
              type="text"
              value={industry}
              onChange={(e) => {
                setIndustry(e.target.value);
                setPage(0);
              }}
              placeholder="Lọc theo ngành nghề…"
              aria-label="Lọc theo ngành nghề"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-[border-color,background-color,box-shadow] duration-150 focus:border-brand-blue focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-blue/20"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center rounded-xl bg-brand-blue px-4 py-2.5 text-sm font-bold text-white transition-[background-color,transform] duration-150 hover:bg-brand-blue-hover active:scale-[0.98] cursor-pointer sm:col-span-2"
          >
            Tìm kiếm
          </button>
        </form>
      </section>

      {error ? (
        <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
          <p className="text-sm font-semibold text-red-700">{error}</p>
        </div>
      ) : loading ? (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          ))}
        </div>
      ) : companies.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center">
          <Building2 className="mx-auto size-10 text-slate-300" aria-hidden="true" />
          <h2 className="mt-3 text-base font-bold text-slate-900">Không tìm thấy doanh nghiệp phù hợp</h2>
          <p className="mt-1 text-sm text-slate-500">Thử tìm với từ khóa khác hoặc đặt lại bộ lọc.</p>
        </div>
      ) : (
        <>
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {companies.map((company) => (
              <Link
                key={company.id}
                href={`/companies/${company.id}`}
                className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-1 hover:border-brand-blue hover:shadow-md hover:shadow-brand-blue/10 motion-reduce:hover:translate-y-0"
              >
                <div>
                  <CompanyCoverPattern
                    companyId={company.id}
                    industry={company.industry}
                    coverUrl={company.coverUrl}
                    className="h-16"
                  />
                  <div className="relative z-10 px-5 pb-4">
                  <div className="flex items-start gap-3 pt-3">
                    <div className="-mt-9 flex size-12 shrink-0 items-center justify-center rounded-xl border-2 border-white bg-brand-blue text-sm font-extrabold text-white shadow-xs">
                      {companyInitials(company.name)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <h2 className="truncate text-base font-bold text-[#12263F] transition-colors group-hover:text-brand-blue-dark">
                          {company.name}
                        </h2>
                        {company.verified && (
                          <BadgeCheck
                            className="size-4 shrink-0 text-emerald-600"
                            aria-label="Doanh nghiệp đã xác thực"
                          />
                        )}
                      </div>
                      {company.industry && (
                        <p className="mt-0.5 truncate text-xs font-semibold text-brand-blue-dark">
                          {company.industry}
                        </p>
                      )}
                    </div>
                  </div>

                  {company.description && (
                    <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-slate-600">
                      {company.description}
                    </p>
                  )}

                  <div className="mt-3.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-500">
                    {company.verified || company.verificationStatus === "VERIFIED" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200/70">
                        <BadgeCheck className="size-3" aria-hidden="true" />
                        Đã xác minh
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                        Chưa xác minh
                      </span>
                    )}
                    {typeof (company.openJobsCount ?? company.publishedJobCount) === "number" &&
                      (company.openJobsCount ?? company.publishedJobCount) > 0 && (
                        <span className="font-semibold text-[#0369A1]">
                          {company.openJobsCount ?? company.publishedJobCount} vị trí đang mở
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
                  </div>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/40 px-5 py-3 text-xs font-bold text-brand-blue-dark">
                  <span>Xem hồ sơ & tin tuyển dụng</span>
                  <ArrowRight className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
                </div>
              </Link>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="mt-6 flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
              <span>Trang {page + 1} / {totalPages} · Tổng {totalElements} doanh nghiệp</span>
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
                  disabled={page + 1 >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  Sau
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </main>
  );
}
