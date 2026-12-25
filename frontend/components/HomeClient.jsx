"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Building2,
  Bookmark,
  Briefcase,
  CheckCircle2,
  Clock,
  FileText,
  Flame,
  GraduationCap,
  Laptop,
  MapPin,
  Mic,
  Search,
  ShieldCheck,
  Sparkles,
  Target,
  UserCheck,
  Wallet,
  X,
} from "lucide-react";
import { apiRequest } from "@/lib/apiClient";
import {
  clearRecentSearches,
  readRecentSearches,
  removeRecentSearch,
  saveRecentSearch,
} from "@/lib/candidate-search";
import { formatSalary, LEVELS, WORK_TYPES } from "@/lib/format";
import { useStore } from "@/lib/store";
import CareerHeroVisual, { CareerHeroBackdrop } from "./CareerHeroVisual";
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

const QUICK_TAGS = [
  { label: "Mới nhất", href: "/jobs", icon: Flame, tone: "red" },
  { label: "Thực tập", href: "/jobs?q=Th%E1%BB%B1c%20t%E1%BA%ADp", icon: GraduationCap, tone: "blue" },
  { label: "Remote", href: "/jobs?workType=REMOTE", icon: Laptop, tone: "blue" },
  { label: "React / FE", href: "/jobs?q=Frontend", icon: Laptop, tone: "blue" },
  { label: "Java / BE", href: "/jobs?q=Backend", icon: Laptop, tone: "blue" },
  { label: "Data & AI", href: "/jobs?q=Data", icon: Sparkles, tone: "violet" },
];

export default function HomeClient() {
  const router = useRouter();
  const session = useStore((s) => s.session);
  const savedJobIds = useStore((s) => s.savedJobIds);
  const applications = useStore((s) => s.applications);
  const [keyword, setKeyword] = useState("");
  const [location, setLocation] = useState("");
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [activeSuggestIdx, setActiveSuggestIdx] = useState(-1);
  const [recentSearches, setRecentSearches] = useState(() => readRecentSearches());
  const searchBoxRef = useRef(null);

  const [jobs, setJobs] = useState([]);
  const [totalJobs, setTotalJobs] = useState(null);
  const [loading, setLoading] = useState(true);
  const [heroMotionPaused, setHeroMotionPaused] = useState(false);

  useEffect(() => {
    const abort = new AbortController();
    apiRequest("/api/jobs?page=0&size=12&sortBy=latest", { signal: abort.signal })
      .then((res) => {
        if (abort.signal.aborted) return;
        const list = Array.isArray(res?.content) ? res.content : Array.isArray(res) ? res : [];
        setJobs(list);
        setTotalJobs(Number(res?.totalElements ?? list.length));
      })
      .catch(() => {
        if (!abort.signal.aborted) setJobs([]);
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoading(false);
      });
    return () => abort.abort();
  }, []);

  useEffect(() => {
    if (!suggestOpen) return undefined;
    const onOutside = (e) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
        setSuggestOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === "Escape") setSuggestOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [suggestOpen]);

  const suggestions = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    const titles = Array.from(new Set(jobs.map((j) => j.title).filter(Boolean)));
    if (!q) return titles.slice(0, 5);
    return titles.filter((t) => t.toLowerCase().includes(q)).slice(0, 5);
  }, [jobs, keyword]);

  const hiringCompanies = useMemo(() => {
    const map = new Map();
    for (const j of jobs) {
      if (!j.companyName) continue;
      const key = j.companyId || j.companyName;
      if (!map.has(key)) {
        map.set(key, {
          id: j.companyId,
          name: j.companyName,
          location: j.location,
          count: 0,
        });
      }
      map.get(key).count += 1;
    }
    return Array.from(map.values()).slice(0, 6);
  }, [jobs]);

  const handleSearch = (e) => {
    e.preventDefault();
    setSuggestOpen(false);
    setActiveSuggestIdx(-1);
    const sp = new URLSearchParams();
    if (keyword.trim()) {
      sp.set("q", keyword.trim());
      setRecentSearches(saveRecentSearch(keyword.trim()));
    }
    if (location.trim()) sp.set("loc", location.trim());
    const qs = sp.toString();
    router.push(qs ? `/jobs?${qs}` : "/jobs");
  };

  const pickSuggestion = (term) => {
    setKeyword(term);
    setSuggestOpen(false);
    setActiveSuggestIdx(-1);
    setRecentSearches(saveRecentSearch(term));
    const sp = new URLSearchParams({ q: term });
    if (location.trim()) sp.set("loc", location.trim());
    router.push(`/jobs?${sp.toString()}`);
  };

  const handleSearchKeyDown = (e) => {
    if (!suggestOpen || suggestions.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveSuggestIdx((i) => (i + 1) % suggestions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveSuggestIdx((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
    } else if (e.key === "Enter" && activeSuggestIdx >= 0 && suggestions[activeSuggestIdx]) {
      e.preventDefault();
      pickSuggestion(suggestions[activeSuggestIdx]);
    }
  };

  return (
    <main className="flex-1 bg-canvas">
      {/* ==================== INTERACTIVE CAREER HERO WITH SEAMLESS AI MASCOT ==================== */}
      <section className="relative z-10 overflow-x-clip bg-gradient-to-b from-[#F2F9FF] via-[#ECF6FD] via-60% to-[#F8FAFC]">
        <CareerHeroBackdrop paused={heroMotionPaused} />

        <div className="relative mx-auto max-w-[1320px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
          <div className="grid grid-cols-1 items-center gap-7 lg:grid-cols-12 lg:gap-10">
            {/* LEFT (~58%): Headline + Search Bar + Quick Search */}
            <div className="tvn-fade-up lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-sky-200/90 bg-white/95 px-3.5 py-1 text-xs font-bold text-[#0369A1] shadow-2xs">
                <span className="size-1.5 rounded-full bg-[#0284C7]" aria-hidden="true" />
                <span>
                  {totalJobs != null
                    ? `${totalJobs.toLocaleString("vi-VN")} vị trí đang mở trên hệ thống`
                    : "Nền tảng tuyển dụng & hồ sơ nghề nghiệp tích hợp AI"}
                </span>
              </div>

              <h1
                className="mt-3 font-black tracking-tight text-[#0F172A]"
                style={{ fontSize: "clamp(1.85rem, 3.6vw, 3.1rem)", lineHeight: 1.12 }}
              >
                <span className="block">Tìm đúng việc.</span>{" "}
                <span className="block text-[#0284C7]">Mở lối tương lai.</span>
              </h1>

              <p className="mt-3 max-w-xl text-sm font-medium leading-6 text-slate-600 sm:text-[15px]">
                Khám phá cơ hội nghề nghiệp, xây dựng CV chuyên nghiệp và tự tin ứng tuyển cùng trợ lý AI.
              </p>

              {/* Prominent Search Bar with Recent Searches & Live Suggestions */}
              <div ref={searchBoxRef} className="relative mt-5">
                <form
                  onSubmit={handleSearch}
                  className="flex flex-col gap-1.5 rounded-2xl border border-slate-200/95 bg-white p-1.5 shadow-lg shadow-slate-900/5 transition-[border-color,box-shadow] duration-200 focus-within:border-[#0284C7] focus-within:ring-4 focus-within:ring-[#0284C7]/15 sm:flex-row sm:items-center sm:rounded-full"
                >
                  <div className="flex flex-1 items-center gap-2.5 px-3.5 py-2">
                    <Search className="size-4 shrink-0 text-[#0284C7]" aria-hidden="true" />
                    <input
                      type="search"
                      value={keyword}
                      onFocus={() => setSuggestOpen(true)}
                      onKeyDown={handleSearchKeyDown}
                      onChange={(e) => {
                        setKeyword(e.target.value);
                        setActiveSuggestIdx(-1);
                        setSuggestOpen(true);
                      }}
                      placeholder="Vị trí ứng tuyển, kỹ năng hoặc công ty..."
                      aria-label="Tìm kiếm việc làm"
                      className="w-full bg-transparent text-sm font-medium text-ink placeholder:text-ink-muted outline-none"
                    />
                  </div>

                  <div className="hidden h-6 w-px bg-slate-200 sm:block" />

                  <div className="flex items-center gap-2 border-t border-slate-100 px-3.5 py-2 sm:w-44 sm:border-t-0">
                    <MapPin className="size-4 shrink-0 text-slate-400" aria-hidden="true" />
                    <input
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="Địa điểm"
                      aria-label="Địa điểm"
                      className="w-full bg-transparent text-sm font-semibold text-ink placeholder:text-ink-muted outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    className="group inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0284C7] px-6 py-2.5 text-sm font-bold text-white shadow-sm shadow-[#0284C7]/25 transition-[background-color,transform,box-shadow] duration-150 hover:bg-[#0369A1] hover:shadow-md active:scale-[0.98] sm:rounded-full cursor-pointer"
                  >
                    <Search className="size-4 transition-transform duration-150 group-hover:scale-110" aria-hidden="true" />
                    <span>Tìm việc</span>
                  </button>
                </form>

                {suggestOpen && (recentSearches.length > 0 || suggestions.length > 0) && (
                  <div
                    role="listbox"
                    aria-label="Gợi ý vị trí và tìm kiếm gần đây"
                    className="tvn-dropdown-in absolute left-0 right-0 top-full z-20 mt-2 overflow-hidden rounded-2xl border border-slate-200 bg-white py-1.5 shadow-xl shadow-slate-900/10"
                  >
                    {recentSearches.length > 0 && !keyword.trim() && (
                      <div className="border-b border-slate-100 pb-1.5 mb-1">
                        <div className="flex items-center justify-between px-4 py-1">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            Tìm kiếm gần đây
                          </p>
                          <button
                            type="button"
                            onClick={() => setRecentSearches(clearRecentSearches())}
                            className="text-[11px] font-semibold text-slate-500 hover:text-[#EB2F33] cursor-pointer"
                          >
                            Xóa lịch sử
                          </button>
                        </div>
                        {recentSearches.map((term) => (
                          <div key={term} className="flex items-center justify-between px-4 py-1.5 hover:bg-slate-50">
                            <button
                              type="button"
                              onClick={() => pickSuggestion(term)}
                              className="flex min-w-0 flex-1 items-center gap-2.5 text-left text-sm font-medium text-slate-700 cursor-pointer"
                            >
                              <Clock className="size-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                              <span className="truncate">{term}</span>
                            </button>
                            <button
                              type="button"
                              aria-label={`Xóa ${term} khỏi lịch sử`}
                              onClick={() => setRecentSearches(removeRecentSearch(term))}
                              className="ml-2 rounded p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 cursor-pointer"
                            >
                              <X className="size-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    {suggestions.length > 0 && (
                      <>
                        <p className="px-4 py-1 text-[11px] font-bold uppercase tracking-wider text-[#1A73A8]">
                          Vị trí đang tuyển trong hệ thống
                        </p>
                        {suggestions.map((title, idx) => (
                          <button
                            key={title}
                            type="button"
                            role="option"
                            aria-selected={idx === activeSuggestIdx || keyword === title}
                            onClick={() => pickSuggestion(title)}
                            className={`flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm font-medium transition-colors duration-150 cursor-pointer ${
                              idx === activeSuggestIdx
                                ? "bg-sky-50 text-[#12263F]"
                                : "text-slate-700 hover:bg-sky-50 hover:text-[#12263F]"
                            }`}
                          >
                            <Search className="size-3.5 shrink-0 text-[#329DD2]" aria-hidden="true" />
                            <span className="truncate">{title}</span>
                          </button>
                        ))}
                      </>
                    )}
                  </div>
                )}
              </div>

              {session?.role === "CANDIDATE" && (
                <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-sky-200/80 bg-white/90 px-3.5 py-2.5 text-xs shadow-2xs">
                  <span className="font-semibold text-[#12263F]">Không gian của bạn:</span>
                  <Link href="/saved" className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-1 font-semibold text-[#1A73A8] hover:bg-sky-100">
                    <Bookmark className="size-3.5" aria-hidden="true" />
                    Đã lưu ({Array.isArray(savedJobIds) ? savedJobIds.length : 0})
                  </Link>
                  <Link href="/my-jobs" className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-200">
                    <Briefcase className="size-3.5" aria-hidden="true" />
                    Ứng tuyển ({Array.isArray(applications) ? applications.length : 0})
                  </Link>
                  <Link href="/profile" className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-200">
                    <UserCheck className="size-3.5" aria-hidden="true" />
                    Hồ sơ cá nhân
                  </Link>
                  <Link href="/cv-templates/builder" className="inline-flex items-center gap-1 rounded-full bg-[#329DD2]/10 px-2.5 py-1 font-semibold text-[#1A73A8] hover:bg-[#329DD2]/20">
                    <FileText className="size-3.5" aria-hidden="true" />
                    Tiếp tục tạo CV
                  </Link>
                </div>
              )}

              {/* Quick Search — clean wrapping chips, zero ugly mobile scrollbar */}
              <div className="mt-4 flex flex-wrap items-center gap-1.5 sm:gap-2">
                <span className="mr-1 text-xs font-semibold text-slate-500">Khám phá nhanh:</span>
                {QUICK_TAGS.map((item) => (
                  <Link
                    key={item.label}
                    href={item.href}
                    className="inline-flex items-center rounded-full border border-slate-200/90 bg-white/95 px-3 py-1 text-xs font-semibold text-slate-700 transition-[background-color,color,border-color] duration-150 hover:border-[#0284C7] hover:bg-sky-50 hover:text-[#0369A1]"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            </div>

            {/* RIGHT (~42%, Desktop): Floating Core-Value Overlay over Seamless Mascot */}
            <div className="hidden lg:col-span-5 lg:block">
              <CareerHeroVisual onPauseChange={setHeroMotionPaused} />
            </div>
          </div>
        </div>
      </section>

      {/* ==================== LATEST REAL DB JOBS ==================== */}
      <section className="mx-auto max-w-[1320px] px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-brand-blue-dark">
              <span className="h-2 w-2 rounded-full bg-brand-red" />
              Cơ hội việc làm thực tế
            </span>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[#12263F]">
              Việc làm mới nhất
            </h2>
          </div>
          <Link
            href="/jobs"
            className="group inline-flex items-center gap-1.5 rounded-full border border-brand-blue-border bg-brand-blue-soft/60 px-4 py-2 text-xs font-bold text-brand-blue-dark transition-[background-color,color,transform] duration-150 hover:bg-brand-blue hover:text-white active:scale-[0.98]"
          >
            Xem tất cả {totalJobs != null ? `(${totalJobs} vị trí)` : ""}
            <ArrowRight className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        </div>

        {loading ? (
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="h-44 animate-pulse rounded-2xl border border-line bg-white" />
            ))}
          </div>
        ) : (
          <div className="tvn-stagger mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {jobs.slice(0, 6).map((job) => (
              <article
                key={job.id}
                className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-line bg-white p-5 shadow-xs transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-1 hover:border-brand-blue hover:shadow-md hover:shadow-brand-blue/10 motion-reduce:hover:translate-y-0"
              >
                <div className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-[#0284C7] to-[#38BDF8] opacity-0 transition-opacity duration-200 group-hover:opacity-100" />
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-blue-soft text-xs font-extrabold text-brand-blue-dark ring-1 ring-brand-blue-border">
                        {companyInitials(job.companyName)}
                      </div>
                      <div className="min-w-0">
                        <Link
                          href={`/jobs/${job.slug}`}
                          className="line-clamp-2 text-sm font-extrabold text-[#12263F] transition-colors group-hover:text-brand-blue-dark"
                        >
                          {job.title}
                        </Link>
                        <p className="mt-0.5 truncate text-xs font-semibold text-ink-secondary">{job.companyName}</p>
                      </div>
                    </div>
                    <JobBookmark job={job} />
                  </div>

                  <div className="mt-3.5 flex flex-wrap gap-1.5 text-[11px] font-semibold text-ink-secondary">
                    {job.location && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5">
                        <MapPin className="size-3 text-brand-blue" aria-hidden="true" />
                        {job.location}
                      </span>
                    )}
                    {job.workType && (
                      <span className="rounded-md bg-brand-blue-soft/70 px-2 py-0.5 text-brand-blue-dark">
                        {WORK_TYPES[job.workType] || job.workType}
                      </span>
                    )}
                    {job.level && !(job.workType === "INTERNSHIP" && job.level === "INTERN") && (
                      <span className="rounded-md bg-slate-100 px-2 py-0.5">
                        {LEVELS[job.level] || job.level}
                      </span>
                    )}
                    <JobRiskBadge level={job.riskLevel} signals={job.riskSignals} compact />
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3.5">
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-sky-50/90 px-2.5 py-1 text-xs font-extrabold tabular-nums text-[#0284C7]">
                    <Wallet className="size-3.5" aria-hidden="true" />
                    {formatSalary(job)}
                  </span>
                  <Link
                    href={`/jobs/${job.slug}`}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#0369A1] transition-colors group-hover:text-[#0284C7]"
                  >
                    Xem chi tiết
                    <ArrowRight className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* ==================== REAL HIRING COMPANIES ==================== */}
      {hiringCompanies.length > 0 && (
        <section className="border-y border-line bg-white">
          <div className="mx-auto max-w-[1320px] px-4 py-12 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-xl font-extrabold tracking-tight text-[#12263F] sm:text-2xl">
                  Doanh nghiệp đang tuyển dụng
                </h2>
                <p className="mt-1 text-sm text-ink-secondary">
                  Khám phá doanh nghiệp đang tuyển dụng và theo dõi trạng thái xác minh minh bạch trên hệ thống.
                </p>
              </div>
              <Link
                href="/companies"
                className="group inline-flex items-center gap-1 text-sm font-bold text-brand-blue-dark hover:text-brand-blue"
              >
                Xem tất cả doanh nghiệp
                <ArrowRight className="size-4 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
            </div>
            <div className={`tvn-stagger mt-6 grid grid-cols-1 gap-3.5 sm:grid-cols-2 ${hiringCompanies.length === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
              {hiringCompanies.map((c) => (
                <Link
                  key={c.id || c.name}
                  href={c.id ? `/companies?company=${c.id}` : "/companies"}
                  className="group flex items-center gap-3.5 rounded-2xl border border-line bg-canvas/60 p-4 transition-[border-color,background-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-brand-blue hover:bg-white hover:shadow-sm motion-reduce:hover:translate-y-0"
                >
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-blue-soft text-xs font-extrabold text-brand-blue-dark ring-1 ring-brand-blue-border">
                    {companyInitials(c.name)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-[#12263F] transition-colors group-hover:text-brand-blue-dark">
                      {c.name}
                    </p>
                    <p className="mt-0.5 text-xs font-medium text-ink-secondary">
                      {c.count} vị trí gần nhất{c.location ? ` · ${c.location}` : ""}
                    </p>
                  </div>
                  <Building2 className="size-4 shrink-0 text-slate-300 transition-colors group-hover:text-brand-blue" aria-hidden="true" />
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ==================== AI STUDIO & CV BUILDER PRODUCT SHOWCASE ==================== */}
      <section className="mx-auto max-w-[1320px] px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* AI Studio Card — Lavender Surface + Product UI Visual Mockup */}
          <div className="flex flex-col justify-between overflow-hidden rounded-2xl border border-violet-200/90 bg-gradient-to-br from-[#F5F3FF] via-white to-[#EDE9FE]/70 p-6 shadow-xs transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-md sm:p-7 motion-reduce:hover:translate-y-0">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-100 px-3 py-1 text-xs font-bold text-violet-800">
                <Sparkles className="size-3.5" aria-hidden="true" />
                AI Studio cho ứng viên
              </span>
              <h2 className="mt-4 text-xl font-extrabold tracking-tight text-[#12263F] sm:text-2xl">
                Luyện phỏng vấn & tối ưu hồ sơ tự tin hơn
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                Nhận gợi ý cải thiện CV sát yêu cầu tuyển dụng và luyện trả lời phỏng vấn trực tiếp bằng văn bản hoặc giọng nói.
              </p>

              {/* Illustrative Product UI Preview (Voice Waveform + Coaching Hints) */}
              <div className="mt-5 rounded-xl border border-violet-200/80 bg-white/95 p-4 shadow-xs" aria-hidden="true">
                <div className="flex items-center justify-between border-b border-violet-100 pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="flex size-7 items-center justify-center rounded-lg bg-violet-600 text-white">
                      <Mic className="size-3.5" />
                    </span>
                    <span className="text-xs font-bold text-slate-800">Phỏng vấn mô phỏng theo JD</span>
                  </div>
                  <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-bold text-violet-700">
                    Văn bản & Giọng nói
                  </span>
                </div>
                <div className="mt-3 flex items-center gap-1.5 px-1">
                  {[14, 24, 18, 30, 22, 28, 16, 26, 20, 12, 24, 18, 28, 14].map((h, i) => (
                    <span
                      key={i}
                      style={{ height: `${h}px` }}
                      className="w-1.5 flex-1 rounded-full bg-gradient-to-t from-violet-500 to-indigo-400 opacity-85"
                    />
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-semibold text-slate-600">
                  <span className="inline-flex items-center gap-1 rounded-md bg-violet-50 px-2 py-1 text-violet-800">
                    <Target className="size-3" /> Gợi ý kỹ năng còn thiếu
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1">
                    <CheckCircle2 className="size-3 text-emerald-600" /> Nhận xét cấu trúc câu trả lời
                  </span>
                </div>
              </div>
            </div>
            <div className="mt-6 pt-1">
              <Link
                href="/ai-studio"
                className="group inline-flex items-center gap-2 rounded-full bg-violet-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm shadow-violet-600/25 transition-[background-color,transform] duration-150 hover:bg-violet-700 active:scale-[0.97]"
              >
                Khám phá AI Studio
                <ArrowRight className="size-4 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* CV Builder Card — Ocean Surface + Miniature ATS CV Document Preview */}
          <div className="flex flex-col justify-between overflow-hidden rounded-2xl border border-brand-blue-border bg-gradient-to-br from-[#EFF8FD] via-white to-[#E0F2FE]/60 p-6 shadow-xs transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-md sm:p-7 motion-reduce:hover:translate-y-0">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-blue-soft px-3 py-1 text-xs font-bold text-brand-blue-dark">
                <FileText className="size-3.5 text-brand-blue" aria-hidden="true" />
                Mẫu CV chuẩn ATS
              </span>
              <h2 className="mt-4 text-xl font-extrabold tracking-tight text-[#12263F] sm:text-2xl">
                Tạo CV chuyên nghiệp, sẵn sàng nộp ngay
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                Trình bày kinh nghiệm, dự án và kỹ năng mạch lạc theo chuẩn nhà tuyển dụng, xuất PDF sắc nét chỉ với vài bước.
              </p>

              {/* Layered A4 Document Preview (Visual Depth) */}
              <div className="relative mt-5 pt-2" aria-hidden="true">
                <div className="mx-3 h-3 rounded-t-xl border border-b-0 border-sky-200/70 bg-sky-100/50" />
                <div className="overflow-hidden rounded-xl border border-sky-200/90 bg-white shadow-md shadow-slate-900/5">
                  <div className="grid grid-cols-12">
                    {/* Miniature Navy Sidebar */}
                    <div className="col-span-4 bg-[#12263F] p-3 text-white">
                      <div className="size-7 rounded-lg bg-[#329DD2]/90" />
                      <div className="mt-2.5 h-2 w-14 rounded-full bg-white/85" />
                      <div className="mt-1 h-1.5 w-10 rounded-full bg-sky-300/70" />
                      <div className="mt-3 space-y-1">
                        <div className="h-1.5 w-full rounded-full bg-white/25" />
                        <div className="h-1.5 w-4/5 rounded-full bg-white/25" />
                        <div className="h-1.5 w-3/4 rounded-full bg-white/25" />
                      </div>
                    </div>
                    {/* Miniature Content Column */}
                    <div className="col-span-8 p-3.5">
                      <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                        <div>
                          <p className="text-xs font-extrabold text-[#12263F]">Mẫu CV Lập trình viên</p>
                          <p className="text-[10px] text-slate-500">Bố cục 2 cột chuẩn ATS · Xuất PDF</p>
                        </div>
                        <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          Sẵn sàng
                        </span>
                      </div>
                      <div className="mt-2.5 space-y-1.5">
                        <div className="h-1.5 w-20 rounded-full bg-[#329DD2]/80" />
                        <div className="h-1.5 w-full rounded-full bg-slate-200" />
                        <div className="h-1.5 w-11/12 rounded-full bg-slate-200" />
                        <div className="h-1.5 w-4/5 rounded-full bg-slate-100" />
                      </div>
                      <div className="mt-2.5 flex flex-wrap gap-1">
                        <span className="rounded bg-sky-50 px-1.5 py-0.5 text-[9px] font-bold text-[#1A73A8]">React</span>
                        <span className="rounded bg-sky-50 px-1.5 py-0.5 text-[9px] font-bold text-[#1A73A8]">Java</span>
                        <span className="rounded bg-sky-50 px-1.5 py-0.5 text-[9px] font-bold text-[#1A73A8]">SQL</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div className="mt-6 flex flex-wrap gap-2.5 pt-1">
              <Link
                href="/cv-templates/builder?template=modern-developer"
                className="group inline-flex items-center gap-2 rounded-full bg-brand-blue px-5 py-2.5 text-sm font-bold text-white shadow-sm shadow-brand-blue/25 transition-[background-color,transform] duration-150 hover:bg-brand-blue-hover active:scale-[0.97]"
              >
                Tạo CV ngay
                <ArrowRight className="size-4 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
              <Link
                href="/cv-templates"
                className="inline-flex items-center gap-1.5 rounded-full border border-brand-blue-border bg-white px-4 py-2.5 text-sm font-bold text-brand-blue-dark transition-colors duration-150 hover:bg-brand-blue-soft"
              >
                Xem thư viện mẫu
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
