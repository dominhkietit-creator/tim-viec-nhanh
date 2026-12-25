"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Briefcase,
  Building2,
  CalendarClock,
  ExternalLink,
  Loader2,
  MapPin,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Wallet,
  X,
} from "lucide-react";
import { apiRequest } from "@/lib/apiClient";
import {
  buildPublicJobsApiQuery,
  parseJobSearchParams,
  saveRecentSearch,
  serializeJobSearchParams,
} from "@/lib/candidate-search";
import { formatDate, formatSalary, LEVELS, WORK_TYPES } from "@/lib/format";
import JobBookmark from "./JobBookmark";
import { JobRiskBadge } from "./JobSafetyPanel";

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

export default function JobsExplorer() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const initialParsed = parseJobSearchParams(searchParams);
  const [keywordInput, setKeywordInput] = useState(initialParsed.q);
  const [keyword, setKeyword] = useState(initialParsed.q);
  const [location, setLocation] = useState(initialParsed.loc);
  const [workType, setWorkType] = useState(initialParsed.workType);
  const [level, setLevel] = useState(initialParsed.level);
  const [postedWithinDays, setPostedWithinDays] = useState(String(initialParsed.postedWithinDays || ""));
  const [salaryMin, setSalaryMin] = useState(String(initialParsed.salaryMin || ""));
  const [sort, setSort] = useState(initialParsed.sort);
  const [page, setPage] = useState(initialParsed.page);
  const [retryTick, setRetryTick] = useState(0);

  const [jobs, setJobs] = useState([]);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [detailJob, setDetailJob] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Mobile Filter Bottom Sheet (draft values so closing without Apply doesn't mutate filters)
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [draftLocation, setDraftLocation] = useState(location);
  const [draftWorkType, setDraftWorkType] = useState(workType);
  const [draftLevel, setDraftLevel] = useState(level);
  const [draftPostedWithinDays, setDraftPostedWithinDays] = useState(postedWithinDays);
  const [draftSalaryMin, setDraftSalaryMin] = useState(salaryMin);

  useEffect(() => {
    if (!mobileFilterOpen) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => {
      if (e.key === "Escape") setMobileFilterOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [mobileFilterOpen]);

  const openMobileFilters = () => {
    setDraftLocation(location);
    setDraftWorkType(workType);
    setDraftLevel(level);
    setDraftPostedWithinDays(postedWithinDays);
    setDraftSalaryMin(salaryMin);
    setMobileFilterOpen(true);
  };

  const applyMobileFilters = () => {
    setLocation(draftLocation);
    setWorkType(draftWorkType);
    setLevel(draftLevel);
    setPostedWithinDays(draftPostedWithinDays);
    setSalaryMin(draftSalaryMin);
    setPage(0);
    setMobileFilterOpen(false);
  };

  const advancedFilterCount = [location.trim(), workType, level, postedWithinDays, salaryMin].filter(Boolean).length;

  const hasLoadedOnceRef = useRef(false);

  // Debounce keyword input (260ms)
  useEffect(() => {
    const t = window.setTimeout(() => {
      if (keywordInput !== keyword) {
        setKeyword(keywordInput);
        setPage(0);
      }
    }, 260);
    return () => window.clearTimeout(t);
  }, [keywordInput, keyword]);

  // Sync filters to URL without full page reload
  useEffect(() => {
    const qs = serializeJobSearchParams({
      q: keyword,
      loc: location,
      workType,
      level,
      postedWithinDays,
      salaryMin,
      sort,
      page,
    });
    const target = qs ? `${pathname}?${qs}` : pathname;
    const current = searchParams.toString() ? `${pathname}?${searchParams.toString()}` : pathname;
    if (target !== current) {
      router.replace(target, { scroll: false });
    }
  }, [keyword, location, workType, level, postedWithinDays, salaryMin, sort, page, pathname, router, searchParams]);

  const buildApiQuery = useCallback(
    () =>
      buildPublicJobsApiQuery(
        {
          q: keyword,
          loc: location,
          workType,
          level,
          postedWithinDays,
          salaryMin,
          sort,
          page,
        },
        12
      ),
    [page, keyword, location, workType, level, postedWithinDays, salaryMin, sort]
  );

  // Fetch jobs with AbortController to prevent stale responses overwriting newer results
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const t = window.setTimeout(() => {
      if (hasLoadedOnceRef.current) setRefreshing(true);
    }, 0);

    apiRequest(`/api/jobs?${buildApiQuery()}`, { signal: controller.signal })
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res?.content) ? res.content : Array.isArray(res) ? res : [];
        hasLoadedOnceRef.current = true;
        setJobs(list);
        setTotalElements(Number(res?.totalElements ?? list.length));
        setTotalPages(Number(res?.totalPages ?? 1));
        setError("");
        setSelectedId((prev) => (list.some((j) => j.id === prev) ? prev : null));
      })
      .catch((err) => {
        if (!active || err?.name === "AbortError") return;
        setError(err?.message || "Không thể tải danh sách việc làm.");
      })
      .finally(() => {
        window.clearTimeout(t);
        if (active) {
          setInitialLoading(false);
          setRefreshing(false);
        }
      });

    return () => {
      active = false;
      window.clearTimeout(t);
      controller.abort();
    };
  }, [buildApiQuery, retryTick]);

  const selectedSummary = jobs.find((j) => j.id === selectedId) || jobs[0] || null;

  useEffect(() => {
    if (!selectedSummary?.slug) return undefined;
    const controller = new AbortController();
    let active = true;
    const t = window.setTimeout(() => setDetailLoading(true), 0);

    apiRequest(`/api/jobs/${encodeURIComponent(selectedSummary.slug)}`, { signal: controller.signal })
      .then((res) => {
        if (active) setDetailJob(res || selectedSummary);
      })
      .catch((err) => {
        if (active && err?.name !== "AbortError") setDetailJob(selectedSummary);
      })
      .finally(() => {
        window.clearTimeout(t);
        if (active) setDetailLoading(false);
      });

    return () => {
      active = false;
      window.clearTimeout(t);
      controller.abort();
    };
  }, [selectedSummary]);

  const activeDetail = detailJob && detailJob.id === selectedSummary?.id ? detailJob : selectedSummary;

  const activeChips = [
    keyword.trim() && { key: "q", label: `Từ khóa: ${keyword.trim()}`, clear: () => { setKeywordInput(""); setKeyword(""); setPage(0); } },
    location.trim() && { key: "loc", label: `Địa điểm: ${location.trim()}`, clear: () => { setLocation(""); setPage(0); } },
    workType && { key: "workType", label: WORK_TYPES[workType] || workType, clear: () => { setWorkType(""); setPage(0); } },
    level && { key: "level", label: LEVELS[level] || level, clear: () => { setLevel(""); setPage(0); } },
    salaryMin && { key: "salaryMin", label: `Lương từ ${(Number(salaryMin) / 1_000_000).toFixed(0)} triệu`, clear: () => { setSalaryMin(""); setPage(0); } },
    postedWithinDays && { key: "postedWithinDays", label: `Đăng trong ${postedWithinDays} ngày`, clear: () => { setPostedWithinDays(""); setPage(0); } },
  ].filter(Boolean);

  const hasFilters = activeChips.length > 0 || sort !== "latest";

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(0);
    setKeyword(keywordInput);
    if (keywordInput.trim()) saveRecentSearch(keywordInput.trim());
  };

  const resetFilters = () => {
    setKeywordInput("");
    setKeyword("");
    setLocation("");
    setWorkType("");
    setLevel("");
    setPostedWithinDays("");
    setSalaryMin("");
    setSort("latest");
    setPage(0);
  };

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
      {/* Search & Filter Header */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Tìm việc làm phù hợp
            </h1>
            <p className="mt-0.5 flex items-center gap-2 text-sm text-slate-600">
              <span>
                {initialLoading
                  ? "Đang tải tin tuyển dụng đang mở…"
                  : `${totalElements.toLocaleString("vi-VN")} vị trí đang tuyển dụng`}
              </span>
              {refreshing && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-primary-700">
                  <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                  Đang cập nhật…
                </span>
              )}
            </p>
          </div>
          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 transition-colors duration-150 hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              Đặt lại bộ lọc
            </button>
          )}
        </div>

        {/* Mobile & Tablet (< lg) Compact Search + Filter Drawer Trigger (prevents cramped wrapped selects on 768px tablet!) */}
        <div className="flex items-center gap-2 lg:hidden">
          <form onSubmit={handleSearchSubmit} className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              value={keywordInput}
              onChange={(e) => setKeywordInput(e.target.value)}
              placeholder="Tìm vị trí, kỹ năng hoặc công ty…"
              aria-label="Từ khóa tìm việc"
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-3 text-sm text-slate-900 placeholder:text-slate-400 transition-[border-color,background-color] duration-150 focus:border-[#0284C7] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0284C7]/15"
            />
          </form>
          <button
            type="button"
            onClick={openMobileFilters}
            aria-label="Mở bộ lọc nâng cao"
            className={`inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl border px-4 text-xs font-bold transition-colors cursor-pointer ${
              advancedFilterCount > 0
                ? "border-[#0284C7] bg-sky-50 text-[#0369A1]"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            <SlidersHorizontal className="size-4" aria-hidden="true" />
            <span>Bộ lọc</span>
            {advancedFilterCount > 0 && (
              <span className="inline-flex size-4 items-center justify-center rounded-full bg-[#0284C7] text-[10px] font-extrabold text-white">
                {advancedFilterCount}
              </span>
            )}
          </button>
        </div>

        {/* Desktop (lg+) Clean Single-Row Search Bar + Dedicated Filter Pill Row (zero 2-line wrapped selects) */}
        <form onSubmit={handleSearchSubmit} className="hidden items-center gap-2.5 lg:flex">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#0284C7]" aria-hidden="true" />
            <input
              type="search"
              value={keywordInput}
              onChange={(e) => setKeywordInput(e.target.value)}
              placeholder="Chức danh, kỹ năng hoặc công ty…"
              aria-label="Từ khóa tìm việc"
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-[border-color,background-color,box-shadow] duration-150 focus:border-[#0284C7] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0284C7]/15"
            />
          </div>

          <div className="relative w-56 shrink-0">
            <MapPin className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              type="text"
              value={location}
              onChange={(e) => {
                setLocation(e.target.value);
                setPage(0);
              }}
              placeholder="Địa điểm làm việc"
              aria-label="Lọc theo địa điểm"
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-3 text-sm text-slate-900 placeholder:text-slate-400 transition-[border-color,background-color,box-shadow] duration-150 focus:border-[#0284C7] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0284C7]/15"
            />
          </div>

          <button
            type="submit"
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0284C7] px-6 text-sm font-bold text-white shadow-sm shadow-sky-600/20 transition-[background-color,transform] duration-150 hover:bg-[#0369A1] active:scale-[0.98] cursor-pointer"
          >
            <Search className="size-4" aria-hidden="true" />
            <span>Tìm việc</span>
          </button>
        </form>

        {/* Desktop (lg+) Secondary Single-Line Filter Row */}
        <div className="mt-3 hidden flex-wrap items-center gap-2 border-t border-slate-100 pt-3 lg:flex">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 mr-1">
            <SlidersHorizontal className="size-3.5" aria-hidden="true" />
            Bộ lọc:
          </span>
          <select
            aria-label="Hình thức làm việc"
            value={workType}
            onChange={(e) => {
              setWorkType(e.target.value);
              setPage(0);
            }}
            className="h-9 whitespace-nowrap rounded-full border border-slate-200 bg-slate-50/70 px-3.5 text-xs font-semibold text-slate-700 transition-colors duration-150 hover:border-slate-300 focus:border-[#0284C7] focus:bg-white focus:outline-none cursor-pointer"
          >
            <option value="">Tất cả hình thức</option>
            {Object.entries(WORK_TYPES).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>

          <select
            aria-label="Cấp bậc"
            value={level}
            onChange={(e) => {
              setLevel(e.target.value);
              setPage(0);
            }}
            className="h-9 whitespace-nowrap rounded-full border border-slate-200 bg-slate-50/70 px-3.5 text-xs font-semibold text-slate-700 transition-colors duration-150 hover:border-slate-300 focus:border-[#0284C7] focus:bg-white focus:outline-none cursor-pointer"
          >
            <option value="">Tất cả cấp bậc</option>
            {Object.entries(LEVELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>

          <select
            aria-label="Mức lương tối thiểu"
            value={salaryMin}
            onChange={(e) => { setSalaryMin(e.target.value); setPage(0); }}
            className="h-9 whitespace-nowrap rounded-full border border-slate-200 bg-slate-50/70 px-3.5 text-xs font-semibold text-slate-700 transition-colors duration-150 hover:border-slate-300 focus:border-[#0284C7] focus:bg-white focus:outline-none cursor-pointer"
          >
            <option value="">Mọi mức lương</option>
            <option value="10000000">Từ 10 triệu</option>
            <option value="15000000">Từ 15 triệu</option>
            <option value="20000000">Từ 20 triệu</option>
            <option value="30000000">Từ 30 triệu</option>
          </select>

          <select
            aria-label="Thời gian đăng tin"
            value={postedWithinDays}
            onChange={(e) => { setPostedWithinDays(e.target.value); setPage(0); }}
            className="h-9 whitespace-nowrap rounded-full border border-slate-200 bg-slate-50/70 px-3.5 text-xs font-semibold text-slate-700 transition-colors duration-150 hover:border-slate-300 focus:border-[#0284C7] focus:bg-white focus:outline-none cursor-pointer"
          >
            <option value="">Mọi thời điểm đăng</option>
            <option value="3">3 ngày gần đây</option>
            <option value="7">7 ngày gần đây</option>
            <option value="14">14 ngày gần đây</option>
            <option value="30">30 ngày gần đây</option>
          </select>
        </div>

        {/* Active Filter Chips */}
        {activeChips.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 pt-1">
            {activeChips.map((chip) => (
              <span
                key={chip.key}
                className="tvn-scale-in inline-flex items-center gap-1 rounded-full border border-primary-200 bg-primary-50/80 px-2.5 py-1 text-xs font-medium text-primary-800"
              >
                {chip.label}
                <button
                  type="button"
                  onClick={chip.clear}
                  aria-label={`Bỏ lọc ${chip.label}`}
                  className="rounded-full p-0.5 text-primary-600 transition-colors hover:bg-primary-100 hover:text-primary-900 cursor-pointer"
                >
                  <X className="size-3" aria-hidden="true" />
                </button>
              </span>
            ))}
          </div>
        )}
      </section>

      {/* Main Split-Pane Content */}
      {error ? (
        <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
          <p className="text-sm font-semibold text-red-700">{error}</p>
          <button
            type="button"
            onClick={() => setRetryTick((n) => n + 1)}
            className="mt-3 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50 cursor-pointer"
          >
            Thử lại
          </button>
        </div>
      ) : initialLoading ? (
        <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div key={idx} className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white" />
            ))}
          </div>
          <div className="hidden h-[520px] animate-pulse rounded-2xl border border-slate-200 bg-white lg:col-span-7 lg:block" />
        </div>
      ) : jobs.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center">
          <Briefcase className="mx-auto size-10 text-slate-300" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-slate-900">Không tìm thấy tin tuyển dụng phù hợp</h2>
          <p className="mt-1 text-sm text-slate-500">Thử thay đổi từ khóa, địa điểm hoặc đặt lại bộ lọc để xem thêm cơ hội mới.</p>
          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 rounded-xl bg-primary-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-700 cursor-pointer"
            >
              Xem tất cả việc làm
            </button>
          )}
        </div>
      ) : (
        <div className={`mt-6 grid grid-cols-1 items-start gap-5 transition-opacity duration-150 lg:grid-cols-12 ${refreshing ? "opacity-75" : "opacity-100"}`}>
          {/* Left Column: Job List */}
          <div className="space-y-3 lg:col-span-5">
            <div className="flex items-center justify-between px-1 text-xs text-slate-500">
              <span>Hiển thị {jobs.length} / {totalElements} tin</span>
              <select
                aria-label="Sắp xếp kết quả"
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  setPage(0);
                }}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 focus:border-primary-500 focus:outline-none"
              >
                <option value="latest">Mới nhất</option>
                <option value="salaryDesc">Lương cao nhất</option>
                <option value="salaryAsc">Lương thấp đến cao</option>
                <option value="expiringSoon">Sắp hết hạn</option>
              </select>
            </div>

            <div className="tvn-stagger space-y-3">
            {jobs.map((job) => {
              const active = selectedId != null && selectedId === job.id;
              return (
                <article
                  key={job.id}
                  onClick={() => setSelectedId(job.id)}
                  data-selected={active ? "true" : "false"}
                  className={`group rounded-2xl border bg-white p-4 transition-[border-color,box-shadow,transform] duration-150 hover:-translate-y-0.5 motion-reduce:hover:translate-y-0 cursor-pointer ${
                    active
                      ? "border-slate-200 lg:border-[#0284C7] lg:ring-2 lg:ring-[#0284C7]/15 lg:shadow-md lg:shadow-sky-600/10"
                      : "border-slate-200 hover:border-sky-300 hover:shadow-sm"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-xs font-bold text-primary-700 ring-1 ring-primary-100">
                      {companyInitials(job.companyName)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/jobs/${job.slug}`}
                          onClick={(e) => e.stopPropagation()}
                          className="line-clamp-2 text-sm font-bold text-slate-900 transition-colors group-hover:text-primary-700"
                        >
                          {job.title}
                        </Link>
                        <div onClick={(e) => e.stopPropagation()}>
                          <JobBookmark job={job} />
                        </div>
                      </div>
                      <p className="mt-0.5 truncate text-xs font-medium text-slate-600">{job.companyName}</p>

                      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1 font-semibold tabular-nums text-primary-700">
                          <Wallet className="size-3.5" aria-hidden="true" />
                          {formatSalary(job)}
                        </span>
                        {job.location && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="size-3.5 text-slate-400" aria-hidden="true" />
                            {job.location}
                          </span>
                        )}
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        {job.workType && (
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                            {WORK_TYPES[job.workType] || job.workType}
                          </span>
                        )}
                        {job.level && (
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                            {LEVELS[job.level] || job.level}
                          </span>
                        )}
                        <JobRiskBadge level={job.riskLevel} signals={job.riskSignals} compact />
                        {job.expiresAt && (
                          <span className="ml-auto text-[11px] text-slate-400">
                            Hạn {formatDate(job.expiresAt)}
                          </span>
                        )}
                      </div>

                      {Array.isArray(job.skills) && job.skills.length > 0 && (
                        <div className="mt-2 flex flex-wrap items-center gap-1.5" data-testid="job-card-skills">
                          {job.skills.slice(0, 4).map((skill, idx) => {
                            const label = typeof skill === "string" ? skill : skill?.name || skill?.skillName;
                            if (!label) return null;
                            return (
                              <span
                                key={`${job.id}-sk-${idx}`}
                                className="rounded-md border border-sky-200/70 bg-sky-50/70 px-2 py-0.5 text-[11px] font-semibold text-[#0369A1]"
                              >
                                {label}
                              </span>
                            );
                          })}
                          {job.skills.length > 4 && (
                            <span className="text-[11px] font-medium text-slate-400">
                              +{job.skills.length - 4}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
                <span>Trang {page + 1} / {totalPages}</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={page <= 0}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                  >
                    Trước
                  </button>
                  <button
                    type="button"
                    disabled={page + 1 >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                  >
                    Sau
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Sticky Job Detail Panel (Desktop) */}
          {activeDetail && (
            <aside
              key={activeDetail.id}
              className="tvn-panel-swap hidden rounded-2xl border border-slate-200 bg-white shadow-xs lg:sticky lg:top-20 lg:col-span-7 lg:block"
            >
              <div className="border-b border-slate-100 p-6">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-sm font-bold text-primary-700 ring-1 ring-primary-100">
                      {companyInitials(activeDetail.companyName)}
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">{activeDetail.title}</h2>
                      <p className="mt-0.5 flex items-center gap-1.5 text-sm font-medium text-slate-600">
                        <Building2 className="size-4 text-slate-400" aria-hidden="true" />
                        {activeDetail.companyName}
                      </p>
                    </div>
                  </div>
                  <JobBookmark job={activeDetail} />
                </div>

                <div className="mt-4 flex flex-wrap gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-primary-50 px-3 py-1.5 font-semibold tabular-nums text-primary-700">
                    <Wallet className="size-3.5" aria-hidden="true" />
                    {formatSalary(activeDetail)}
                  </span>
                  {activeDetail.location && (
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 font-medium text-slate-700">
                      <MapPin className="size-3.5 text-slate-500" aria-hidden="true" />
                      {activeDetail.location}
                    </span>
                  )}
                  {activeDetail.workType && (
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 font-medium text-slate-700">
                      <Briefcase className="size-3.5 text-slate-500" aria-hidden="true" />
                      {WORK_TYPES[activeDetail.workType] || activeDetail.workType}
                    </span>
                  )}
                  {activeDetail.expiresAt && (
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 font-medium text-slate-700">
                      <CalendarClock className="size-3.5 text-slate-500" aria-hidden="true" />
                      Hạn nộp: {formatDate(activeDetail.expiresAt)}
                    </span>
                  )}
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-2.5">
                  <Link
                    href={`/jobs/${activeDetail.slug}/apply`}
                    className="inline-flex items-center gap-2 rounded-full bg-brand-red px-5 py-2.5 text-sm font-bold text-white shadow-sm shadow-brand-red/25 transition-[background-color,transform] duration-150 hover:bg-brand-red-hover active:scale-[0.97]"
                  >
                    Ứng tuyển ngay
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                  <Link
                    href={`/jobs/${activeDetail.slug}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors duration-150 hover:bg-slate-50"
                  >
                    Xem đầy đủ
                    <ExternalLink className="size-3.5" aria-hidden="true" />
                  </Link>
                  <Link
                    href={`/ai-studio?jobId=${activeDetail.id}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50/70 px-4 py-2.5 text-sm font-semibold text-violet-700 transition-colors duration-150 hover:bg-violet-100/70"
                  >
                    <Sparkles className="size-3.5" aria-hidden="true" />
                    So khớp AI
                  </Link>
                </div>
              </div>

              <div className="max-h-[calc(100vh-22rem)] space-y-5 overflow-y-auto p-6 text-sm leading-relaxed text-slate-700">
                {detailLoading && (
                  <p className="text-xs text-slate-400">Đang tải chi tiết công việc…</p>
                )}

                {Array.isArray(activeDetail.skills) && activeDetail.skills.length > 0 && (
                  <div>
                    <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">Kỹ năng yêu cầu</h3>
                    <div className="flex flex-wrap gap-1.5">
                      {activeDetail.skills.map((s, idx) => (
                        <span
                          key={s.id || s.skillId || s.skillName || s.name || idx}
                          className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700"
                        >
                          {typeof s === "string" ? s : s.skillName || s.name || "Kỹ năng"}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {activeDetail.description && (
                  <div>
                    <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">Mô tả công việc</h3>
                    <p className="whitespace-pre-line text-slate-700">{activeDetail.description}</p>
                  </div>
                )}

                {activeDetail.requirements && (
                  <div>
                    <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">Yêu cầu ứng viên</h3>
                    <p className="whitespace-pre-line text-slate-700">{activeDetail.requirements}</p>
                  </div>
                )}

                {activeDetail.benefits && (
                  <div>
                    <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">Quyền lợi</h3>
                    <p className="whitespace-pre-line text-slate-700">{activeDetail.benefits}</p>
                  </div>
                )}
              </div>
            </aside>
          )}
        </div>
      )}

      {/* Mobile Filter Bottom Sheet */}
      {mobileFilterOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 backdrop-blur-[1.5px] md:items-center md:p-4 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Bộ lọc tìm kiếm việc làm"
        >
          <button
            type="button"
            tabIndex={-1}
            aria-label="Đóng bộ lọc"
            className="absolute inset-0"
            onClick={() => setMobileFilterOpen(false)}
          />
          <div
            className="tvn-fade-up relative z-10 w-full rounded-t-3xl border-t border-slate-200 bg-white p-5 shadow-2xl"
            style={{ paddingBottom: "max(1.25rem, env(safe-area-inset-bottom))" }}
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-slate-200" aria-hidden="true" />
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-extrabold text-[#12263F]">Bộ lọc việc làm</h2>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                aria-label="Đóng"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
            <div className="space-y-4">
              <label className="block">
                <span className="mb-1.5 block text-xs font-bold text-slate-700">Địa điểm làm việc</span>
                <input
                  type="text"
                  value={draftLocation}
                  onChange={(e) => setDraftLocation(e.target.value)}
                  placeholder="TP. Hồ Chí Minh, Hà Nội, Remote…"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-brand-blue focus:bg-white focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-bold text-slate-700">Hình thức làm việc</span>
                <select
                  value={draftWorkType}
                  onChange={(e) => setDraftWorkType(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-brand-blue focus:bg-white focus:outline-none"
                >
                  <option value="">Tất cả hình thức</option>
                  {Object.entries(WORK_TYPES).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-bold text-slate-700">Cấp bậc</span>
                <select
                  value={draftLevel}
                  onChange={(e) => setDraftLevel(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-brand-blue focus:bg-white focus:outline-none"
                >
                  <option value="">Tất cả cấp bậc</option>
                  {Object.entries(LEVELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold text-slate-700">Mức lương tối thiểu</span>
                  <select
                    value={draftSalaryMin}
                    onChange={(e) => setDraftSalaryMin(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2.5 text-sm text-slate-900 focus:border-brand-blue focus:bg-white focus:outline-none"
                  >
                    <option value="">Mọi mức</option>
                    <option value="10000000">Từ 10tr</option>
                    <option value="15000000">Từ 15tr</option>
                    <option value="20000000">Từ 20tr</option>
                    <option value="30000000">Từ 30tr</option>
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold text-slate-700">Ngày đăng</span>
                  <select
                    value={draftPostedWithinDays}
                    onChange={(e) => setDraftPostedWithinDays(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2.5 text-sm text-slate-900 focus:border-brand-blue focus:bg-white focus:outline-none"
                  >
                    <option value="">Mọi thời điểm</option>
                    <option value="3">3 ngày qua</option>
                    <option value="7">7 ngày qua</option>
                    <option value="14">14 ngày qua</option>
                    <option value="30">30 ngày qua</option>
                  </select>
                </label>
              </div>
            </div>
            <div className="mt-6 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setDraftLocation("");
                  setDraftWorkType("");
                  setDraftLevel("");
                  setDraftSalaryMin("");
                  setDraftPostedWithinDays("");
                }}
                className="flex-1 rounded-full border border-slate-200 bg-white py-2.5 text-sm font-semibold text-slate-700"
              >
                Đặt lại
              </button>
              <button
                type="button"
                onClick={applyMobileFilters}
                className="flex-1 rounded-full bg-brand-blue py-2.5 text-sm font-bold text-white shadow-sm shadow-brand-blue/25"
              >
                Áp dụng
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
