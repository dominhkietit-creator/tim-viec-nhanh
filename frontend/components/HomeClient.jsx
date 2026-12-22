"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  INDUSTRY_OPTIONS,
  JOBS,
  LOCATION_OPTIONS,
  SALARY_OPTIONS,
  SORT_OPTIONS,
  matchesJobQuery,
} from "@/lib/mockData";
import { useSavedJobs } from "@/lib/useSavedJobs";
import ApplyModal from "./ApplyModal";
import {
  SearchIcon,
  MapPinIcon,
  BriefcaseIcon,
  BriefcaseFilledIcon,
  SparklesIcon,
  FlameIcon,
  GradCapIcon,
  LaptopIcon,
  ChartBarIcon,
  FunnelIcon,
  HeartIcon,
  StarIcon,
  CrownIcon,
  RefreshIcon,
  HeadphonesIcon,
  ArrowRightIcon,
  ChevronDownIcon,
  FileTextIcon,
  ChatIcon,
  ShieldCheckIcon,
  BoltIcon,
  BulbIcon,
  TargetIcon,
  DollarIcon,
  CompanyLogo,
} from "./Icons";

const WORK_TYPES = ["Toàn thời gian", "Bán thời gian", "Thực tập", "Hybrid", "Remote"];

export default function HomeClient() {
  const [keyword, setKeyword] = useState("");
  const [heroLocation, setHeroLocation] = useState("Tất cả địa điểm");
  const [industry, setIndustry] = useState("Tất cả ngành nghề");
  const [salaryFilter, setSalaryFilter] = useState("Tất cả mức lương");
  const [selectedWorkTypes, setSelectedWorkTypes] = useState([]);
  const [quickTag, setQuickTag] = useState("all");
  const [sortBy, setSortBy] = useState("latest");
  const { savedIds, toggleSave } = useSavedJobs();
  const [applyingJob, setApplyingJob] = useState(null);
  const openGlobalChat = () => {
    window.dispatchEvent(new CustomEvent("tim-viec-nhanh:open-chat"));
  };

  const toggleWorkType = (type) => {
    setSelectedWorkTypes((prev) =>
      prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]
    );
  };

  const resetFilters = () => {
    setKeyword("");
    setHeroLocation("Tất cả địa điểm");
    setIndustry("Tất cả ngành nghề");
    setSalaryFilter("Tất cả mức lương");
    setSelectedWorkTypes([]);
    setQuickTag("all");
    setSortBy("latest");
  };

  const filteredJobs = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    const list = JOBS.filter((job) => {
      if (quickTag === "hot" && job.badgeType !== "hot") return false;
      if (quickTag === "intern" && job.workType !== "Thực tập" && job.category !== "Thực tập sinh") {
        return false;
      }
      if (quickTag === "it" && job.category !== "CNTT") return false;
      if (quickTag === "marketing" && job.category !== "Marketing") return false;

      if (industry !== "Tất cả ngành nghề" && job.category !== industry) return false;
      if (heroLocation !== "Tất cả địa điểm" && job.location !== heroLocation) return false;
      if (salaryFilter !== "Tất cả mức lương" && job.salaryRange !== salaryFilter) return false;
      if (selectedWorkTypes.length > 0 && !selectedWorkTypes.includes(job.workType)) return false;

      if (q && !matchesJobQuery(job, q)) return false;
      return true;
    });

    if (sortBy === "salary-desc" || sortBy === "salary") {
      return [...list].sort((a, b) => b.salaryMin - a.salaryMin);
    }
    if (sortBy === "salary-asc") {
      return [...list].sort((a, b) => a.salaryMin - b.salaryMin);
    }
    if (sortBy === "urgent") {
      return [...list].sort((a, b) => Number(b.urgent) - Number(a.urgent));
    }
    if (sortBy === "verified") {
      return [...list].sort((a, b) => Number(b.verified) - Number(a.verified));
    }
    if (sortBy === "match") {
      return [...list].sort((a, b) => b.matchScore - a.matchScore);
    }
    return list;
  }, [keyword, heroLocation, industry, salaryFilter, selectedWorkTypes, quickTag, sortBy]);

  const isFiltering =
    keyword.trim() !== "" ||
    heroLocation !== "Tất cả địa điểm" ||
    industry !== "Tất cả ngành nghề" ||
    salaryFilter !== "Tất cả mức lương" ||
    selectedWorkTypes.length > 0 ||
    quickTag !== "all";

  const displayedTotal = isFiltering ? filteredJobs.length : 156;

  return (
    <main className="flex-1 bg-canvas">
      {/* ==================== HERO BANNER MATCHING MOCKUP ==================== */}
      <section className="relative overflow-hidden border-b border-brand-blue-border/70 bg-gradient-to-r from-[#EBF6FC] via-[#E4F3FB] to-[#D4ECF9]">
        {/* Generated Mascot & Campus Artwork Background */}
        <div className="pointer-events-none absolute inset-0 mx-auto max-w-[1440px]">
          <Image
            src="/images/hero-banner-bg.jpg"
            alt="Trợ lý AI sinh viên Tìm Việc Nhanh"
            fill
            priority
            sizes="100vw"
            className="object-cover object-[72%_center] opacity-95 lg:object-[64%_center]"
          />
          {/* Left soft readability gradient */}
          <div className="absolute inset-0 bg-gradient-to-r from-[#EFF8FD] via-[#EFF8FD]/90 via-42% to-transparent" />
        </div>

        <div className="relative mx-auto max-w-[1320px] px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
          <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
            {/* LEFT HERO COPY + SEARCH PILL (7 cols) */}
            <div className="lg:col-span-6 xl:col-span-6">
              {/* Big Title: TÌM VIỆC NHANH + red sparklines */}
              <div className="flex items-start gap-2">
                <h1 className="text-4xl font-black uppercase tracking-tight sm:text-5xl lg:text-[52px] lg:leading-[1.06]">
                  <span className="text-[#0F2540]">TÌM VIỆC </span>
                  <span className="text-brand-red">NHANH</span>
                </h1>
                {/* 3 Red Burst Lines matching mockup */}
                <svg
                  viewBox="0 0 32 38"
                  className="-mt-1 h-9 w-8 shrink-0 text-brand-red"
                  fill="none"
                  aria-hidden="true"
                >
                  <path d="M4 10L16 3" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
                  <path d="M7 19L24 16" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
                  <path d="M5 29L18 33" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
                </svg>
              </div>

              <p className="mt-2.5 text-lg font-extrabold text-[#12263F] sm:text-xl">
                Trợ lý nghề nghiệp AI toàn diện cho sinh viên
              </p>
              <p className="mt-1.5 max-w-xl text-sm leading-6 font-medium text-[#3C5571]">
                Phân tích CV, đối sánh việc làm có giải thích, luyện phỏng vấn theo JD
                và kết nối doanh nghiệp hai chiều an toàn.
              </p>

              {/* Pill Search Bar matching mockup */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  document
                    .getElementById("job-results")
                    ?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
                className="mt-5 flex flex-col gap-2 rounded-3xl border border-white/90 bg-surface p-1.5 shadow-lg shadow-brand-blue/15 sm:flex-row sm:items-center sm:rounded-full"
              >
                <div className="flex flex-1 items-center gap-2.5 px-3.5 py-2">
                  <SearchIcon className="h-4 w-4 shrink-0 text-ink-muted" />
                  <input
                    type="text"
                    value={keyword}
                    onChange={(e) => setKeyword(e.target.value)}
                    placeholder="Tìm kiếm việc làm, kỹ năng, ngành nghề..."
                    className="w-full bg-transparent text-sm font-medium text-ink placeholder:text-ink-muted outline-none"
                  />
                </div>

                <div className="hidden h-6 w-px bg-line sm:block" />

                <div className="flex items-center gap-2 px-3.5 py-2 sm:w-44">
                  <MapPinIcon className="h-4 w-4 shrink-0 text-ink-secondary" />
                  <select
                    value={heroLocation}
                    onChange={(e) => setHeroLocation(e.target.value)}
                    aria-label="Chọn địa điểm"
                    className="w-full bg-transparent text-sm font-semibold text-ink outline-none cursor-pointer"
                  >
                    <option value="Tất cả địa điểm">Chọn địa điểm</option>
                    {LOCATION_OPTIONS.filter((l) => l !== "Tất cả địa điểm").map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="submit"
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-brand-red px-6 py-2.5 text-sm font-bold text-white shadow-md shadow-brand-red/30 transition-all hover:bg-brand-red-hover active:scale-[0.98] cursor-pointer"
                >
                  <SearchIcon className="h-4 w-4" />
                  Tìm kiếm
                </button>
              </form>

              {/* Quick Filter Chips matching mockup */}
              <div className="mt-3.5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setQuickTag(quickTag === "hot" ? "all" : "hot")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold shadow-2xs transition-all cursor-pointer ${
                    quickTag === "hot"
                      ? "bg-brand-red text-white"
                      : "border border-white bg-surface/95 text-[#1B314B] hover:border-brand-red-border hover:text-brand-red"
                  }`}
                >
                  <FlameIcon className={`h-3.5 w-3.5 ${quickTag === "hot" ? "text-white" : "text-brand-red"}`} />
                  Việc làm hot
                </button>

                <button
                  type="button"
                  onClick={() => setQuickTag(quickTag === "intern" ? "all" : "intern")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold shadow-2xs transition-all cursor-pointer ${
                    quickTag === "intern"
                      ? "bg-brand-blue text-white"
                      : "border border-white bg-surface/95 text-[#1B314B] hover:border-brand-blue-border hover:text-brand-blue-dark"
                  }`}
                >
                  <GradCapIcon className={`h-3.5 w-3.5 ${quickTag === "intern" ? "text-white" : "text-brand-blue"}`} />
                  Thực tập sinh
                </button>

                <button
                  type="button"
                  onClick={() => setQuickTag(quickTag === "it" ? "all" : "it")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold shadow-2xs transition-all cursor-pointer ${
                    quickTag === "it"
                      ? "bg-brand-blue text-white"
                      : "border border-white bg-surface/95 text-[#1B314B] hover:border-brand-blue-border hover:text-brand-blue-dark"
                  }`}
                >
                  <LaptopIcon className={`h-3.5 w-3.5 ${quickTag === "it" ? "text-white" : "text-brand-blue"}`} />
                  CNTT
                </button>

                <button
                  type="button"
                  onClick={() => setQuickTag(quickTag === "marketing" ? "all" : "marketing")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold shadow-2xs transition-all cursor-pointer ${
                    quickTag === "marketing"
                      ? "bg-brand-blue text-white"
                      : "border border-white bg-surface/95 text-[#1B314B] hover:border-brand-blue-border hover:text-brand-blue-dark"
                  }`}
                >
                  <ChartBarIcon className={`h-3.5 w-3.5 ${quickTag === "marketing" ? "text-white" : "text-brand-blue"}`} />
                  Marketing
                </button>

                <Link
                  href="/jobs"
                  className="inline-flex items-center gap-1 rounded-full border border-white bg-surface/95 px-3.5 py-1.5 text-xs font-bold text-[#1B314B] shadow-2xs transition-colors hover:border-brand-blue-border hover:text-brand-blue-dark"
                >
                  + Xem thêm
                </Link>
              </div>
            </div>

            {/* CENTER MASCOT SPEECH BUBBLE SPACE (3 cols on lg) */}
            <div className="hidden lg:flex lg:col-span-3 flex-col items-start justify-start self-start pt-1">
              <div className="relative max-w-[235px] rounded-2xl border border-white bg-surface/95 px-4 py-3 text-center shadow-lg shadow-brand-blue/15">
                <p className="text-xs font-bold leading-5 text-[#16304E]">
                  Để mình phân tích CV và gợi ý công việc phù hợp nhất cho bạn nhé!
                </p>
                {/* Speech bubble tail */}
                <span className="absolute -bottom-2 right-8 h-4 w-4 rotate-45 border-b border-r border-white bg-surface/95" />
              </div>
            </div>

            {/* FAR-RIGHT FLOATING "TRỢ LÝ AI" CARD (3 cols on lg) */}
            <div className="lg:col-span-3">
              <div className="rounded-3xl border border-white bg-surface/92 p-4 shadow-xl shadow-brand-blue/15 backdrop-blur-md">
                <div className="flex items-center justify-between border-b border-line/70 pb-3">
                  <div className="flex items-center gap-2">
                    <SparklesIcon className="h-5 w-5 text-brand-blue" />
                    <h2 className="text-base font-extrabold text-[#12263F]">Trợ lý AI</h2>
                  </div>
                  <span className="rounded-full bg-brand-red px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                    Mới
                  </span>
                </div>

                <div className="mt-3 space-y-2.5">
                  <Link
                    href="/ai-studio?tab=cv"
                    className="group flex items-start gap-3 rounded-2xl p-2 transition-colors hover:bg-brand-blue-soft/70"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-blue-soft text-brand-blue group-hover:bg-brand-blue group-hover:text-white transition-colors">
                      <FileTextIcon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#12263F]">
                        Phân tích CV thông minh
                      </p>
                      <p className="mt-0.5 text-[11px] text-ink-secondary">
                        Nhận xét điểm mạnh, gợi ý cải thiện
                      </p>
                    </div>
                  </Link>

                  <Link
                    href="/ai-studio?tab=match"
                    className="group flex items-start gap-3 rounded-2xl p-2 transition-colors hover:bg-brand-blue-soft/70"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-blue-soft text-brand-blue group-hover:bg-brand-blue group-hover:text-white transition-colors">
                      <BriefcaseIcon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#12263F]">
                        Đối sánh việc làm
                      </p>
                      <p className="mt-0.5 text-[11px] text-ink-secondary">
                        Tìm việc phù hợp kèm giải thích
                      </p>
                    </div>
                  </Link>

                  <Link
                    href="/ai-studio?tab=interview"
                    className="group flex items-start gap-3 rounded-2xl p-2 transition-colors hover:bg-brand-blue-soft/70"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-blue-soft text-brand-blue group-hover:bg-brand-blue group-hover:text-white transition-colors">
                      <ChatIcon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#12263F]">
                        Luyện phỏng vấn
                      </p>
                      <p className="mt-0.5 text-[11px] text-ink-secondary">
                        Câu hỏi mẫu theo JD
                      </p>
                    </div>
                  </Link>
                </div>

                <button
                  type="button"
                  onClick={openGlobalChat}
                  className="mt-3.5 flex w-full items-center justify-center gap-2 rounded-full bg-brand-blue py-2.5 text-sm font-bold text-white shadow-md shadow-brand-blue/30 transition-all hover:bg-brand-blue-hover active:scale-[0.98] cursor-pointer"
                >
                  <ChatIcon className="h-4 w-4" />
                  Chat ngay
                  <ArrowRightIcon className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== MAIN 3-COLUMN WORKSPACE ==================== */}
      <section
        id="job-results"
        className="mx-auto max-w-[1320px] px-4 py-7 sm:px-6 lg:px-8"
      >
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[245px_minmax(0,1fr)_295px]">
          {/* COLUMN 1: LEFT FILTER SIDEBAR */}
          <aside className="rounded-3xl border border-line bg-surface p-5 shadow-xs">
            <div className="flex items-center gap-2 border-b border-line pb-3.5">
              <FunnelIcon className="h-5 w-5 text-brand-blue" />
              <h2 className="text-base font-extrabold text-[#12263F]">
                Bộ lọc tìm kiếm
              </h2>
            </div>

            <div className="mt-4 space-y-4">
              {/* Industry */}
              <div>
                <label className="flex items-center gap-1.5 text-xs font-bold text-[#1B314B]">
                  <BriefcaseIcon className="h-3.5 w-3.5 text-ink-secondary" />
                  Ngành nghề
                </label>
                <div className="relative mt-1.5">
                  <select
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    className="w-full appearance-none rounded-xl border border-line bg-canvas px-3.5 py-2.5 pr-8 text-xs font-semibold text-ink outline-none focus:border-brand-blue focus:bg-surface cursor-pointer"
                  >
                    <option value="Tất cả ngành nghề">Tất cả ngành nghề</option>
                    {INDUSTRY_OPTIONS.filter((c) => c !== "Tất cả ngành").map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                  <ChevronDownIcon className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                </div>
              </div>

              {/* Location */}
              <div>
                <label className="flex items-center gap-1.5 text-xs font-bold text-[#1B314B]">
                  <MapPinIcon className="h-3.5 w-3.5 text-brand-red" />
                  Địa điểm
                </label>
                <div className="relative mt-1.5">
                  <select
                    value={heroLocation}
                    onChange={(e) => setHeroLocation(e.target.value)}
                    className="w-full appearance-none rounded-xl border border-line bg-canvas px-3.5 py-2.5 pr-8 text-xs font-semibold text-ink outline-none focus:border-brand-blue focus:bg-surface cursor-pointer"
                  >
                    {LOCATION_OPTIONS.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                  <ChevronDownIcon className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                </div>
              </div>

              {/* Salary */}
              <div>
                <label className="flex items-center gap-1.5 text-xs font-bold text-[#1B314B]">
                  <DollarIcon className="h-3.5 w-3.5 text-brand-blue" />
                  Mức lương
                </label>
                <div className="relative mt-1.5">
                  <select
                    value={salaryFilter}
                    onChange={(e) => setSalaryFilter(e.target.value)}
                    className="w-full appearance-none rounded-xl border border-line bg-canvas px-3.5 py-2.5 pr-8 text-xs font-semibold text-ink outline-none focus:border-brand-blue focus:bg-surface cursor-pointer"
                  >
                    <option value="Tất cả mức lương">Tất cả mức lương</option>
                    {SALARY_OPTIONS.filter((s) => s.value !== "all").map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDownIcon className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                </div>
              </div>

              {/* Work Type Checkboxes */}
              <div>
                <p className="flex items-center gap-1.5 text-xs font-bold text-[#1B314B]">
                  <BriefcaseIcon className="h-3.5 w-3.5 text-ink-secondary" />
                  Hình thức làm việc
                </p>
                <div className="mt-2.5 space-y-2">
                  {WORK_TYPES.map((type) => (
                    <label
                      key={type}
                      className="flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-ink-secondary hover:text-ink"
                    >
                      <input
                        type="checkbox"
                        checked={selectedWorkTypes.includes(type)}
                        onChange={() => toggleWorkType(type)}
                        className="h-4 w-4 rounded border-line accent-brand-blue cursor-pointer"
                      />
                      <span>{type}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Reset Button */}
              <button
                type="button"
                onClick={resetFilters}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-full bg-brand-blue py-2.5 text-xs font-bold text-white shadow-sm shadow-brand-blue/25 transition-colors hover:bg-brand-blue-hover cursor-pointer"
              >
                <RefreshIcon className="h-3.5 w-3.5" />
                Đặt lại
              </button>
            </div>
          </aside>

          {/* COLUMN 2: CENTER SEARCH RESULTS LIST */}
          <div className="min-w-0">
            {/* Header Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
              <div className="flex items-center gap-2.5">
                <BriefcaseFilledIcon className="h-5 w-5 text-brand-red" />
                <h2 className="text-lg font-extrabold text-[#12263F]">
                  Kết quả tìm kiếm{" "}
                  <span className="font-extrabold">
                    (<span className="text-brand-red">{displayedTotal}</span> việc làm)
                  </span>
                </h2>
              </div>

              <div className="relative">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  aria-label="Sắp xếp kết quả"
                  className="appearance-none rounded-full border border-line bg-surface py-1.5 pl-4 pr-9 text-xs font-semibold text-[#1B314B] shadow-2xs outline-none focus:border-brand-blue cursor-pointer"
                >
                  {SORT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      Sắp xếp: {opt.label}
                    </option>
                  ))}
                </select>
                <ChevronDownIcon className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
              </div>
            </div>

            {/* Job Cards List matching Mockup Horizontal Cards */}
            {filteredJobs.length === 0 ? (
              <div className="rounded-3xl border border-line bg-surface p-10 text-center">
                <p className="text-base font-extrabold text-ink">
                  Không có việc làm phù hợp bộ lọc hiện tại
                </p>
                <p className="mt-1 text-xs text-ink-secondary">
                  Hãy bấm Đặt lại để xem toàn bộ việc làm gợi ý từ AI nhé!
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-4 rounded-full bg-brand-blue px-5 py-2 text-xs font-bold text-white hover:bg-brand-blue-hover cursor-pointer"
                >
                  Đặt lại bộ lọc
                </button>
              </div>
            ) : (
              <div className="space-y-3.5">
                {filteredJobs.map((job) => {
                  const isSaved = savedIds.includes(job.id);
                  return (
                    <article
                      key={job.id}
                      className="card-surface card-surface-hover rounded-2xl p-4 sm:p-5"
                    >
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        {/* Left Logo + Info */}
                        <div className="flex items-start gap-4 min-w-0">
                          <CompanyLogo brand={job.companyBrand} code={job.companyCode} />

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <Link
                                href={`/jobs?q=${encodeURIComponent(job.title)}`}
                                className="text-base font-extrabold text-[#12263F] hover:text-brand-blue transition-colors"
                              >
                                {job.title}
                              </Link>
                              <span className="rounded-full bg-brand-blue-soft px-2 py-0.5 font-mono text-[10px] font-bold text-brand-blue-dark">
                                AI {job.matchScore}%
                              </span>
                            </div>

                            <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-ink-secondary">
                              <span>{job.company}</span>
                              {job.riskLevel === "LOW" ? (
                                <span className="inline-flex items-center gap-0.5 rounded-full bg-[#E8F8F0] px-2 py-0.5 text-[10px] font-bold text-[#168A5C]">
                                  <ShieldCheckIcon className="h-3 w-3" />
                                  An toàn
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800 border border-amber-200">
                                  Cần kiểm chứng
                                </span>
                              )}
                            </p>

                            {/* Inline meta row */}
                            <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-medium text-[#3C5571]">
                              <span className="inline-flex items-center gap-1">
                                <MapPinIcon className="h-3.5 w-3.5 text-ink-muted" />
                                {job.location}
                              </span>
                              <span className="inline-flex items-center gap-1 font-bold text-[#12263F]">
                                <DollarIcon className="h-3.5 w-3.5 text-brand-blue" />
                                {job.salary}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <BriefcaseIcon className="h-3.5 w-3.5 text-ink-muted" />
                                {job.workType}
                              </span>
                            </div>

                            {/* Skill chips */}
                            <div className="mt-2.5 flex flex-wrap gap-1.5">
                              {job.skills.map((skill) => (
                                <span
                                  key={skill}
                                  className="rounded-full bg-brand-blue-soft px-2.5 py-0.5 text-[11px] font-semibold text-brand-blue-dark"
                                >
                                  {skill}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>

                        {/* Right Column: Badge + Apply Red Pill + Heart */}
                        <div className="flex flex-row items-center justify-between gap-3 border-t border-line/70 pt-3 sm:flex-col sm:items-end sm:justify-between sm:self-stretch sm:border-t-0 sm:pt-0">
                          {/* Top Badge matching mockup */}
                          <div className="flex items-center gap-1.5">
                            {job.badgeType === "hot" && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-brand-red-soft px-3 py-1 text-xs font-extrabold text-brand-red border border-brand-red-border/60">
                                <FlameIcon className="h-3.5 w-3.5" />
                                {job.badgeLabel}
                              </span>
                            )}
                            {job.badgeType === "new" && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F8F0] px-3 py-1 text-xs font-extrabold text-[#168A5C] border border-[#BEEAD4]">
                                <StarIcon className="h-3.5 w-3.5" />
                                {job.badgeLabel}
                              </span>
                            )}
                            {job.badgeType === "top" && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-brand-blue-soft px-3 py-1 text-xs font-extrabold text-brand-blue-dark border border-brand-blue-border">
                                <CrownIcon className="h-3.5 w-3.5 text-[#F59E0B]" />
                                {job.badgeLabel}
                              </span>
                            )}
                          </div>

                          {/* Bottom CTA + Save Heart */}
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setApplyingJob(job)}
                              className="inline-flex items-center gap-1.5 rounded-full bg-brand-red px-4 py-2 text-xs font-bold text-white shadow-sm shadow-brand-red/25 transition-all hover:bg-brand-red-hover active:scale-[0.98] cursor-pointer"
                            >
                              Ứng tuyển ngay
                              <ArrowRightIcon className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleSave(job.id)}
                              aria-label={isSaved ? "Bỏ lưu việc làm" : "Lưu việc làm"}
                              className={`flex h-8 w-8 items-center justify-center rounded-full border transition-colors cursor-pointer ${
                                isSaved
                                  ? "border-brand-red-border bg-brand-red-soft text-brand-red"
                                  : "border-line bg-canvas text-ink-muted hover:border-brand-red-border hover:text-brand-red"
                              }`}
                            >
                              <HeartIcon filled={isSaved} className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          {/* COLUMN 3: RIGHT SIDEBAR (Việc làm nổi bật + Hỗ trợ 24/7) */}
          <aside className="space-y-5">
            {/* Featured Jobs Promo Card */}
            <div className="rounded-3xl border border-line bg-surface p-4 shadow-xs">
              <div className="flex items-center justify-between pb-3">
                <div className="flex items-center gap-1.5">
                  <StarIcon className="h-4 w-4 text-[#F59E0B]" />
                  <h2 className="text-sm font-extrabold text-[#12263F]">
                    Việc làm nổi bật
                  </h2>
                </div>
                <Link
                  href="/jobs"
                  className="inline-flex items-center gap-1 text-xs font-bold text-brand-blue hover:underline"
                >
                  Xem tất cả
                  <ArrowRightIcon className="h-3 w-3" />
                </Link>
              </div>

              {/* Split Banner with Office Building Photo */}
              <div className="relative overflow-hidden rounded-2xl border border-brand-blue-border/70 bg-gradient-to-br from-[#DDF1FB] via-[#EDF7FD] to-[#F8FAFC]">
                <div className="grid grid-cols-12 items-stretch">
                  <div className="relative col-span-5 min-h-[155px]">
                    <Image
                      src="/images/office-building.jpg"
                      alt="Văn phòng công nghệ đối tác Tìm Việc Nhanh"
                      fill
                      sizes="160px"
                      className="object-cover"
                    />
                  </div>
                  <div className="col-span-7 flex flex-col justify-between p-3.5">
                    <div>
                      <p className="text-[13px] font-extrabold leading-snug text-[#12263F]">
                        Cơ hội nghề nghiệp cùng{" "}
                        <span>Tìm Việc</span>{" "}
                        <span className="text-brand-red">Nhanh</span>
                      </p>
                      <p className="mt-1 text-[11px] font-medium leading-4 text-ink-secondary">
                        Gia nhập đội ngũ công nghệ hàng đầu!
                      </p>
                    </div>
                    <Link
                      href="/jobs"
                      className="mt-3 inline-flex w-fit items-center gap-1 rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-extrabold text-[#12263F] shadow-2xs transition-colors hover:border-brand-blue hover:text-brand-blue-dark"
                    >
                      Khám phá ngay
                      <ArrowRightIcon className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>

            {/* 24/7 AI Support Card matching mockup */}
            <div className="relative overflow-hidden rounded-3xl border border-brand-blue-border bg-gradient-to-br from-[#EBF6FC] via-[#F2F9FE] to-[#D9EFFB] p-5 shadow-xs">
              <div className="relative z-10 max-w-[66%]">
                <div className="flex items-center gap-2">
                  <HeadphonesIcon className="h-5 w-5 text-brand-blue" />
                  <h2 className="text-base font-extrabold text-[#12263F]">Hỗ trợ 24/7</h2>
                </div>
                <p className="mt-2 text-xs font-medium leading-5 text-[#344E6B]">
                  Bạn cần hỗ trợ? Chat ngay với trợ lý AI của Tìm Việc Nhanh!
                </p>
                <button
                  type="button"
                  onClick={openGlobalChat}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-brand-blue px-4 py-2 text-xs font-bold text-white shadow-md shadow-brand-blue/25 transition-all hover:bg-brand-blue-hover cursor-pointer"
                >
                  Bắt đầu chat
                  <ArrowRightIcon className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Peeking Support Bot Illustration */}
              <div className="pointer-events-none absolute -bottom-1 -right-2 h-32 w-32">
                <Image
                  src="/images/support-bot.jpg"
                  alt="Trợ lý AI hỗ trợ 24/7"
                  fill
                  sizes="128px"
                  className="object-contain object-bottom mix-blend-multiply"
                />
              </div>
            </div>
          </aside>
        </div>

        {/* ==================== BOTTOM 4-PILLAR TRUST BAR ==================== */}
        <div className="mt-8 rounded-3xl border border-line bg-surface px-5 py-4 shadow-xs">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-line">
            <div className="flex items-center gap-3 lg:pr-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#E8F8F3] text-[#169C72]">
                <ShieldCheckIcon className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-extrabold text-[#12263F]">An toàn & Bảo mật</p>
                <p className="mt-0.5 text-[11px] text-ink-secondary">
                  Thông tin của bạn luôn được bảo vệ
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 lg:px-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-brand-red-soft text-brand-red">
                <BoltIcon className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-extrabold text-[#12263F]">Kết nối nhanh chóng</p>
                <p className="mt-0.5 text-[11px] text-ink-secondary">
                  Giữa ứng viên và nhà tuyển dụng
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 lg:px-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-brand-blue-soft text-brand-blue">
                <BulbIcon className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-extrabold text-[#12263F]">Cá nhân hóa thông minh</p>
                <p className="mt-0.5 text-[11px] text-ink-secondary">
                  Gợi ý việc làm phù hợp với bạn
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 lg:pl-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-brand-blue-soft text-brand-blue-dark">
                <TargetIcon className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-extrabold text-[#12263F]">Đồng hành cùng bạn</p>
                <p className="mt-0.5 text-[11px] text-ink-secondary">
                  Trên hành trình phát triển sự nghiệp
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <ApplyModal job={applyingJob} onClose={() => setApplyingJob(null)} />
    </main>
  );
}
