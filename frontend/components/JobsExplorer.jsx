"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  EDUCATION_OPTIONS,
  EDUCATION_RANK,
  INDUSTRY_OPTIONS,
  JOBS,
  LEVEL_OPTIONS,
  LOCATION_OPTIONS,
  SALARY_OPTIONS,
  SORT_OPTIONS,
  WORK_TYPE_OPTIONS,
  matchesJobQuery,
} from "@/lib/mockData";
import { useSavedJobs } from "@/lib/useSavedJobs";
import JobCard from "./JobCard";
import ApplyModal from "./ApplyModal";
import {
  SearchIcon,
  MapPinIcon,
  FlameIcon,
  SparklesIcon,
  ShieldCheckIcon,
  CheckCircleIcon,
  AlertTriangleIcon,
  ChatIcon,
  DollarIcon,
  BriefcaseIcon,
  GradCapIcon,
  RefreshIcon,
} from "./Icons";

export default function JobsExplorer() {
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(searchParams.get("q") || "");
  const [location, setLocation] = useState(searchParams.get("loc") || "Tất cả địa điểm");
  const [category, setCategory] = useState("Tất cả ngành");
  const [salaryFilter, setSalaryFilter] = useState("all");
  const [workType, setWorkType] = useState("Tất cả hình thức");
  const [levelFilter, setLevelFilter] = useState("Tất cả cấp bậc");
  const [educationFilter, setEducationFilter] = useState("all");
  const [onlyUrgent, setOnlyUrgent] = useState(false);
  const [sortBy, setSortBy] = useState("match");
  const { savedIds, toggleSave } = useSavedJobs();
  const [selectedId, setSelectedId] = useState(null);
  const [applyingJob, setApplyingJob] = useState(null);
  const [applyingTierId, setApplyingTierId] = useState(null);
  const [reportingJobId, setReportingJobId] = useState(null);
  const [reportedIds, setReportedIds] = useState([]);
  const [reportReason, setReportReason] = useState("Thông tin lương chưa rõ ràng");

  const hasActiveFilters =
    query.trim() !== "" ||
    location !== "Tất cả địa điểm" ||
    category !== "Tất cả ngành" ||
    salaryFilter !== "all" ||
    workType !== "Tất cả hình thức" ||
    levelFilter !== "Tất cả cấp bậc" ||
    educationFilter !== "all" ||
    onlyUrgent;

  const resetAll = () => {
    setQuery("");
    setLocation("Tất cả địa điểm");
    setCategory("Tất cả ngành");
    setSalaryFilter("all");
    setWorkType("Tất cả hình thức");
    setLevelFilter("Tất cả cấp bậc");
    setEducationFilter("all");
    setOnlyUrgent(false);
    setSortBy("match");
    setSelectedId(null);
  };

  const filteredJobs = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = JOBS.filter((job) => {
      if (onlyUrgent && !job.urgent) return false;
      if (location !== "Tất cả địa điểm" && job.location !== location && job.workType !== location) {
        return false;
      }
      if (category !== "Tất cả ngành") {
        if (category === "Thực tập sinh") {
          if (job.category !== "Thực tập sinh" && job.workType !== "Thực tập" && !job.level.includes("Intern")) {
            return false;
          }
        } else if (job.category !== category) {
          return false;
        }
      }
      if (salaryFilter !== "all" && job.salaryRange !== salaryFilter) return false;
      if (workType !== "Tất cả hình thức" && job.workType !== workType) return false;
      if (levelFilter !== "Tất cả cấp bậc" && !job.level.toLowerCase().includes(levelFilter.toLowerCase())) {
        return false;
      }
      if (educationFilter !== "all") {
        const userRank = EDUCATION_RANK[educationFilter] ?? 0;
        const jobMinRank = EDUCATION_RANK[job.minEducation] ?? 0;
        const hasExactTier = job.salaryTiers?.some((t) => t.education === educationFilter);
        if (educationFilter === "NONE") {
          if (job.minEducation !== "NONE") return false;
        } else if (!hasExactTier && jobMinRank > userRank) {
          return false;
        }
      }
      if (q && !matchesJobQuery(job, q)) return false;
      return true;
    });

    if (sortBy === "match") {
      return [...list].sort((a, b) => b.matchScore - a.matchScore);
    }
    if (sortBy === "salary-desc") {
      return [...list].sort((a, b) => b.salaryMin - a.salaryMin);
    }
    if (sortBy === "salary-asc") {
      return [...list].sort((a, b) => a.salaryMin - b.salaryMin);
    }
    if (sortBy === "urgent") {
      return [...list].sort((a, b) => Number(b.urgent) - Number(a.urgent) || b.matchScore - a.matchScore);
    }
    if (sortBy === "verified") {
      return [...list].sort((a, b) => Number(b.verified) - Number(a.verified) || b.matchScore - a.matchScore);
    }
    return [...list].sort((a, b) => (a.postedOrder ?? 99) - (b.postedOrder ?? 99));
  }, [query, location, category, salaryFilter, workType, levelFilter, educationFilter, onlyUrgent, sortBy]);

  const activeJob =
    filteredJobs.find((j) => j.id === selectedId) || filteredJobs[0] || null;

  return (
    <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header Filter Card */}
      <div className="rounded-3xl border border-line bg-surface p-5 shadow-xs sm:p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#12263F]">
              Tìm việc nhanh cùng AI
            </h1>
            <p className="mt-1 text-sm text-ink-secondary">
              Hiển thị <strong className="text-brand-red">{filteredJobs.length}</strong> /{" "}
              {JOBS.length} vị trí — hỗ trợ lọc đa tiêu chí toàn quốc và đối sánh CV - JD trực tiếp.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAll}
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-canvas px-3.5 py-2 text-xs font-bold text-ink-secondary hover:border-brand-blue hover:text-brand-blue-dark cursor-pointer"
              >
                <RefreshIcon className="h-3.5 w-3.5" />
                Đặt lại bộ lọc
              </button>
            )}
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-brand-red-border bg-brand-red-soft px-3.5 py-2 text-xs font-bold text-brand-red">
              <input
                type="checkbox"
                checked={onlyUrgent}
                onChange={(e) => {
                  setOnlyUrgent(e.target.checked);
                  setSelectedId(null);
                }}
                className="accent-brand-red"
              />
              <FlameIcon className="h-3.5 w-3.5" />
              Chỉ xem việc làm Hot
            </label>
          </div>
        </div>

        {/* Row 1: Search + Expanded Location + Expanded Industry + Expanded Sort */}
        <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="flex items-center gap-2.5 rounded-full border border-line bg-canvas px-4 py-2.5 md:col-span-4 focus-within:border-brand-blue focus-within:bg-surface">
            <SearchIcon className="h-4 w-4 shrink-0 text-brand-blue" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelectedId(null);
              }}
              placeholder="Tìm chức danh, công ty, kỹ năng..."
              className="w-full bg-transparent text-sm font-medium text-ink outline-none placeholder:text-ink-muted"
            />
          </div>

          <div className="flex items-center gap-2 rounded-full border border-line bg-canvas px-4 py-2.5 md:col-span-3 focus-within:border-brand-blue">
            <MapPinIcon className="h-4 w-4 shrink-0 text-brand-red" />
            <select
              value={location}
              onChange={(e) => {
                setLocation(e.target.value);
                setSelectedId(null);
              }}
              aria-label="Lọc địa điểm"
              className="w-full bg-transparent text-sm font-semibold text-ink outline-none cursor-pointer"
            >
              {LOCATION_OPTIONS.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-line bg-canvas px-4 py-2.5 md:col-span-3 focus-within:border-brand-blue">
            <BriefcaseIcon className="h-4 w-4 shrink-0 text-brand-blue" />
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setSelectedId(null);
              }}
              aria-label="Lọc ngành nghề"
              className="w-full bg-transparent text-sm font-semibold text-ink outline-none cursor-pointer"
            >
              {INDUSTRY_OPTIONS.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-line bg-canvas px-4 py-2.5 md:col-span-2 focus-within:border-brand-blue">
            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setSelectedId(null);
              }}
              aria-label="Sắp xếp"
              className="w-full bg-transparent text-sm font-semibold text-ink outline-none cursor-pointer"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Row 2: Additional Filters (Salary, Work Type, Level, Education) */}
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex items-center gap-2 rounded-full border border-line bg-canvas px-4 py-2 focus-within:border-brand-blue">
            <DollarIcon className="h-4 w-4 shrink-0 text-brand-blue" />
            <select
              value={salaryFilter}
              onChange={(e) => {
                setSalaryFilter(e.target.value);
                setSelectedId(null);
              }}
              aria-label="Lọc mức lương"
              className="w-full bg-transparent text-xs font-semibold text-ink outline-none cursor-pointer"
            >
              {SALARY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-line bg-canvas px-4 py-2 focus-within:border-brand-blue">
            <GradCapIcon className="h-4 w-4 shrink-0 text-brand-blue" />
            <select
              value={educationFilter}
              onChange={(e) => {
                setEducationFilter(e.target.value);
                setSelectedId(null);
              }}
              aria-label="Lọc trình độ học vấn"
              className="w-full bg-transparent text-xs font-semibold text-ink outline-none cursor-pointer"
            >
              {EDUCATION_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-line bg-canvas px-4 py-2 focus-within:border-brand-blue">
            <select
              value={workType}
              onChange={(e) => {
                setWorkType(e.target.value);
                setSelectedId(null);
              }}
              aria-label="Lọc hình thức làm việc"
              className="w-full bg-transparent text-xs font-semibold text-ink outline-none cursor-pointer"
            >
              {WORK_TYPE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-line bg-canvas px-4 py-2 focus-within:border-brand-blue">
            <select
              value={levelFilter}
              onChange={(e) => {
                setLevelFilter(e.target.value);
                setSelectedId(null);
              }}
              aria-label="Lọc cấp bậc"
              className="w-full bg-transparent text-xs font-semibold text-ink outline-none cursor-pointer"
            >
              {LEVEL_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Split Results + Detail */}
      {filteredJobs.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-line bg-surface p-12 text-center">
          <p className="text-lg font-extrabold text-ink">Không tìm thấy việc làm phù hợp bộ lọc</p>
          <p className="mt-1 text-sm text-ink-secondary">
            Hãy thử mở rộng địa điểm, mức lương hoặc đặt lại bộ lọc để xem toàn bộ tin tuyển dụng.
          </p>
          <button
            type="button"
            onClick={resetAll}
            className="mt-4 rounded-full bg-brand-blue px-6 py-2.5 text-sm font-bold text-white hover:bg-brand-blue-hover cursor-pointer"
          >
            Đặt lại bộ lọc
          </button>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            {filteredJobs.map((job) => (
              <JobCard
                key={job.id}
                job={job}
                saved={savedIds.includes(job.id)}
                selected={activeJob?.id === job.id}
                onToggleSave={toggleSave}
                onSelect={(j) => setSelectedId(j.id)}
                onApply={setApplyingJob}
              />
            ))}
          </div>

          {activeJob && (
            <div className="lg:col-span-7">
              <div className="sticky top-22 rounded-3xl border border-line bg-surface p-6 shadow-xs sm:p-7">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      {activeJob.urgent && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-brand-red px-2.5 py-0.5 text-xs font-bold text-white">
                          <FlameIcon className="h-3.5 w-3.5" />
                          Hot
                        </span>
                      )}
                      <span className="rounded-full bg-brand-blue-soft px-2.5 py-0.5 text-xs font-bold text-brand-blue-dark">
                        {activeJob.level}
                      </span>
                      <span className="rounded-full bg-canvas px-2.5 py-0.5 text-xs font-semibold text-ink-secondary border border-line">
                        {activeJob.workType}
                      </span>
                      <span className="rounded-full bg-canvas px-2.5 py-0.5 text-xs font-semibold text-ink-secondary border border-line">
                        {activeJob.category}
                      </span>
                    </div>
                    <h2 className="mt-2.5 text-2xl font-extrabold text-[#12263F]">
                      {activeJob.title}
                    </h2>
                    <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-ink-secondary">
                      {activeJob.company}
                      {activeJob.verified && (
                        <ShieldCheckIcon className="h-4 w-4 text-brand-blue" />
                      )}
                      <span className="text-ink-muted">· {activeJob.location}</span>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setApplyingJob(activeJob)}
                    className="rounded-full bg-brand-red px-6 py-2.5 text-sm font-bold text-white shadow-sm shadow-brand-red/25 hover:bg-brand-red-hover cursor-pointer"
                  >
                    Ứng tuyển ngay →
                  </button>
                </div>

                {/* Key Info */}
                <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-2xl bg-canvas p-3.5 border border-line">
                    <p className="flex items-center gap-1 text-xs font-semibold text-ink-muted">
                      <DollarIcon className="h-3.5 w-3.5 text-brand-blue" />
                      Mức lương
                    </p>
                    <p className="mt-1 text-sm font-extrabold text-brand-blue-dark">
                      {activeJob.salary}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-canvas p-3.5 border border-line">
                    <p className="flex items-center gap-1 text-xs font-semibold text-ink-muted">
                      <GradCapIcon className="h-3.5 w-3.5 text-brand-blue" />
                      Học vấn tối thiểu
                    </p>
                    <p className="mt-1 text-sm font-extrabold text-ink">
                      {activeJob.minEducationLabel}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-canvas p-3.5 border border-line">
                    <p className="flex items-center gap-1 text-xs font-semibold text-ink-muted">
                      <BriefcaseIcon className="h-3.5 w-3.5 text-brand-blue" />
                      Hình thức
                    </p>
                    <p className="mt-1 text-sm font-extrabold text-ink">
                      {activeJob.workType}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-brand-blue-soft/65 p-3.5 border border-brand-blue-border">
                    <p className="flex items-center gap-1 text-xs font-semibold text-brand-blue-dark">
                      <SparklesIcon className="h-3.5 w-3.5 text-brand-blue" />
                      AI Match Score
                    </p>
                    <p className="mt-1 font-mono text-sm font-extrabold text-brand-blue-dark">
                      {activeJob.matchScore}% phù hợp
                    </p>
                  </div>
                </div>

                {/* Multi-Tier Salary Table by Position & Education */}
                {activeJob.salaryTiers?.length > 0 && (
                  <div className="mt-5 rounded-2xl border border-brand-blue-border bg-surface p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="flex items-center gap-1.5 text-sm font-extrabold text-[#12263F]">
                          <GradCapIcon className="h-4 w-4 text-brand-blue" />
                          Khung lương theo vị trí & trình độ học vấn
                        </p>
                        <p className="mt-0.5 text-xs text-ink-secondary">
                          Doanh nghiệp công khai mức đãi ngộ tương ứng từng bậc để bạn chọn đúng vị trí phù hợp.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-brand-blue-soft px-2.5 py-0.5 text-[11px] font-bold text-brand-blue-dark">
                          {activeJob.salaryTiers.length} bậc tuyển dụng
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            window.dispatchEvent(
                              new CustomEvent("tim-viec-nhanh:open-chat", {
                                detail: { mode: "negotiate" },
                              })
                            )
                          }
                          className="rounded-full border border-brand-blue bg-surface px-2.5 py-0.5 text-[11px] font-bold text-brand-blue-dark hover:bg-brand-blue hover:text-white transition-colors cursor-pointer"
                        >
                          Tập Deal lương với HR ảo
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 space-y-2.5">
                      {activeJob.salaryTiers.map((tier) => (
                        <div
                          key={tier.id}
                          className="flex flex-col justify-between gap-3 rounded-xl border border-line bg-canvas p-3.5 sm:flex-row sm:items-center"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="rounded-full bg-brand-blue px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                                {tier.levelLabel}
                              </span>
                              <span className="rounded-full border border-brand-blue-border bg-brand-blue-soft px-2.5 py-0.5 text-[11px] font-bold text-brand-blue-dark">
                                {tier.educationLabel}
                              </span>
                              <span className="text-[11px] font-semibold text-ink-muted">
                                {tier.minExperienceMonths > 0
                                  ? `KN ≥ ${tier.minExperienceMonths} tháng`
                                  : "Không yêu cầu KN"}
                              </span>
                            </div>
                            <p className="mt-1.5 text-xs leading-5 text-ink-secondary">
                              {tier.requirementNote}
                            </p>
                          </div>

                          <div className="flex shrink-0 items-center justify-between gap-2.5 sm:flex-col sm:items-end">
                            <span className="font-mono text-sm font-extrabold text-brand-blue-dark">
                              {tier.salaryText}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setApplyingTierId(tier.id);
                                setApplyingJob(activeJob);
                              }}
                              className="rounded-full border border-brand-red-border bg-brand-red-soft px-3 py-1 text-[11px] font-bold text-brand-red transition-colors hover:bg-brand-red hover:text-white cursor-pointer"
                            >
                              Ứng tuyển bậc này
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Job Transparency & Risk Safety Shield */}
                <div
                  className={`mt-5 rounded-2xl border p-4 ${
                    activeJob.riskLevel === "LOW"
                      ? "border-[#BEEAD4] bg-[#F3FCF7]"
                      : "border-amber-200 bg-amber-50/60"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {activeJob.riskLevel === "LOW" ? (
                        <ShieldCheckIcon className="h-5 w-5 text-[#168A5C]" />
                      ) : (
                        <AlertTriangleIcon className="h-5 w-5 text-amber-700" />
                      )}
                      <div>
                        <p className="text-xs font-extrabold text-[#12263F]">
                          Lá chắn An toàn & Độ minh bạch:{" "}
                          <span
                            className={
                              activeJob.riskLevel === "LOW"
                                ? "text-[#168A5C]"
                                : "text-amber-800"
                            }
                          >
                            {activeJob.riskLevel === "LOW"
                              ? "An toàn · Đã xác minh"
                              : "Cần kiểm chứng thêm"}
                          </span>
                        </p>
                      </div>
                    </div>

                    {reportedIds.includes(activeJob.id) ? (
                      <span className="rounded-full bg-surface px-2.5 py-1 text-[11px] font-bold text-brand-blue-dark border border-brand-blue-border">
                        ✓ Đã ghi nhận báo cáo
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setReportingJobId(
                            reportingJobId === activeJob.id ? null : activeJob.id
                          )
                        }
                        className="text-[11px] font-bold text-brand-red hover:underline cursor-pointer"
                      >
                        Báo cáo tin bất thường
                      </button>
                    )}
                  </div>

                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {activeJob.trustSignals?.map((sig) => (
                      <span
                        key={sig}
                        className="inline-flex items-center gap-1 rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-semibold text-[#168A5C] border border-[#BEEAD4]"
                      >
                        ✓ {sig}
                      </span>
                    ))}
                  </div>

                  {activeJob.cautionSignals?.length > 0 && (
                    <ul className="mt-2 space-y-1 text-xs text-amber-900">
                      {activeJob.cautionSignals.map((sig) => (
                        <li key={sig}>• {sig}</li>
                      ))}
                    </ul>
                  )}

                  {reportingJobId === activeJob.id && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-brand-red-border bg-surface p-3">
                      <select
                        value={reportReason}
                        onChange={(e) => setReportReason(e.target.value)}
                        aria-label="Lý do báo cáo"
                        className="flex-1 rounded-lg border border-line bg-canvas px-3 py-1.5 text-xs font-semibold text-ink outline-none"
                      >
                        <option>Yêu cầu đóng phí ứng tuyển</option>
                        <option>Doanh nghiệp có dấu hiệu giả mạo</option>
                        <option>Thông tin lương chưa rõ ràng</option>
                        <option>Kênh liên hệ chưa kiểm chứng</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          setReportedIds((prev) => [...prev, activeJob.id]);
                          setReportingJobId(null);
                        }}
                        className="rounded-full bg-brand-red px-4 py-1.5 text-xs font-bold text-white hover:bg-brand-red-hover cursor-pointer"
                      >
                        Gửi báo cáo
                      </button>
                    </div>
                  )}
                </div>

                {/* AI Explanation Box */}
                <div className="mt-5 rounded-2xl border border-brand-blue-border bg-canvas p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="flex items-center gap-1.5 text-sm font-extrabold text-ink">
                      <SparklesIcon className="h-4 w-4 text-brand-blue" />
                      Đối sánh CV - JD có giải thích
                    </p>
                    <Link
                      href="/ai-studio?tab=interview"
                      className="inline-flex items-center gap-1 text-xs font-bold text-brand-red hover:underline"
                    >
                      <ChatIcon className="h-3.5 w-3.5" />
                      Luyện phỏng vấn cho JD này
                    </Link>
                  </div>

                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-xl bg-surface p-3 border border-line">
                      <p className="flex items-center gap-1.5 text-xs font-bold text-brand-blue-dark">
                        <CheckCircleIcon className="h-3.5 w-3.5 text-brand-blue" />
                        Kỹ năng phù hợp
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {activeJob.matchedSkills.map((skill) => (
                          <span
                            key={skill}
                            className="rounded-full bg-brand-blue-soft px-2.5 py-0.5 text-xs font-bold text-brand-blue-dark"
                          >
                            ✓ {skill}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-xl bg-surface p-3 border border-brand-red-border/60">
                      <p className="flex items-center gap-1.5 text-xs font-bold text-brand-red">
                        <AlertTriangleIcon className="h-3.5 w-3.5 text-brand-red" />
                        Kỹ năng cần bổ sung
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {activeJob.missingSkills.map((skill) => (
                          <span
                            key={skill}
                            className="rounded-full bg-brand-red-soft px-2.5 py-0.5 text-xs font-bold text-brand-red"
                          >
                            + {skill}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-6 space-y-5 text-sm leading-6 text-ink-secondary">
                  <div>
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-ink">
                      Mô tả công việc
                    </h3>
                    <p className="mt-2">{activeJob.summary}</p>
                  </div>

                  <div>
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-ink">
                      Yêu cầu ứng viên
                    </h3>
                    <ul className="mt-2 space-y-1.5">
                      {activeJob.requirements.map((req) => (
                        <li key={req} className="flex items-start gap-2">
                          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-blue" />
                          <span>{req}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-ink">
                      Quyền lợi
                    </h3>
                    <ul className="mt-2 space-y-1.5">
                      {activeJob.benefits.map((ben) => (
                        <li key={ben} className="flex items-start gap-2">
                          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-red" />
                          <span>{ben}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <ApplyModal
        key={`${applyingJob?.id || "none"}-${applyingTierId || "default"}`}
        job={applyingJob}
        initialTierId={applyingTierId}
        onClose={() => {
          setApplyingJob(null);
          setApplyingTierId(null);
        }}
      />
    </main>
  );
}
