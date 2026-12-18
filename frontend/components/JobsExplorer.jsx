"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { JOBS } from "@/lib/mockData";
import { useSavedJobs } from "@/lib/useSavedJobs";
import { useStore, hydrateSession, syncFromBackend, getState } from "@/lib/store";
import { isRealApiEnabled } from "@/lib/apiClient";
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
} from "./Icons";

const LOCATIONS = ["Tất cả địa điểm", "Hồ Chí Minh", "Đà Nẵng", "Hải Phòng", "Hà Nội"];
const CATEGORIES = ["Tất cả ngành", "CNTT", "Marketing", "Thực tập sinh"];

const WORK_TYPE_LABELS = {
  FULL_TIME: "Toàn thời gian",
  PART_TIME: "Bán thời gian",
  INTERNSHIP: "Thực tập sinh",
  REMOTE: "Làm việc từ xa",
  HYBRID: "Kết hợp (Hybrid)",
};

const LEVEL_LABELS = {
  INTERN: "Thực tập sinh (Intern)",
  FRESHER: "Fresher",
  JUNIOR: "Junior",
  MIDDLE: "Middle",
  SENIOR: "Senior",
};

function normalizeLocation(loc) {
  if (!loc) return "Hồ Chí Minh";
  return loc.replace(/^TP\.\s*/i, "").trim();
}

function formatBackendSalary(j) {
  if (j.salaryNegotiable || (!j.salaryMin && !j.salaryMax)) return "Thỏa thuận";
  const toM = (v) => Math.round((v / 1_000_000) * 10) / 10;
  if (j.salaryMin && j.salaryMax) return `${toM(j.salaryMin)} – ${toM(j.salaryMax)} triệu/tháng`;
  if (j.salaryMin) return `Từ ${toM(j.salaryMin)} triệu/tháng`;
  return `Tới ${toM(j.salaryMax)} triệu/tháng`;
}

export default function JobsExplorer() {
  const searchParams = useSearchParams();
  const storeJobs = useStore((s) => s.jobs);
  const storeCompanies = useStore((s) => s.companies);
  const storeSkills = useStore((s) => s.skills);
  const [query, setQuery] = useState(searchParams.get("q") || "");
  const [location, setLocation] = useState(searchParams.get("loc") || "Tất cả địa điểm");
  const [category, setCategory] = useState("Tất cả ngành");
  const [onlyUrgent, setOnlyUrgent] = useState(false);
  const [sortBy, setSortBy] = useState("match");
  const { savedIds, toggleSave } = useSavedJobs();
  const [selectedId, setSelectedId] = useState(null);
  const [applyingJob, setApplyingJob] = useState(null);

  useEffect(() => {
    if (!getState().ready) {
      hydrateSession();
    } else if (isRealApiEnabled()) {
      syncFromBackend(getState().session);
    }
  }, []);

  const sourceJobs = useMemo(() => {
    if (!isRealApiEnabled()) return JOBS;
    const published = storeJobs.filter((j) => j.status === "PUBLISHED");
    if (published.length === 0) return JOBS;

    return published.map((j) => {
      const comp = storeCompanies.find((c) => c.id === j.companyId);
      const companyTitle = j.companyName || comp?.name || `Doanh nghiệp #${j.companyId}`;
      const skillNames = (j.skills || []).map(
        (s) => s.skillName || storeSkills.find((k) => k.id === s.skillId)?.name || `#${s.skillId}`
      );
      const code = companyTitle
        .split(/\s+/)
        .filter(Boolean)
        .slice(-2)
        .map((w) => w[0])
        .join("")
        .toUpperCase()
        .slice(0, 3) || "TVN";
      return {
        id: j.id,
        slug: j.slug,
        title: j.title,
        company: companyTitle,
        companyBrand: "fpt",
        companyCode: code,
        verified: j.companyVerificationStatus === "VERIFIED" || comp?.verificationStatus === "VERIFIED",
        location: normalizeLocation(j.location),
        workType: WORK_TYPE_LABELS[j.workType] || j.workType,
        salary: formatBackendSalary(j),
        salaryMin: j.salaryMin ? Math.round(j.salaryMin / 1_000_000) : 0,
        category: j.level === "INTERN" ? "Thực tập sinh" : "CNTT",
        level: LEVEL_LABELS[j.level] || j.level,
        postedAgo: j.postedAt || "Mới đăng",
        urgent: j.riskLevel === "LOW",
        badgeType: j.riskLevel === "LOW" ? "new" : "top",
        badgeLabel: j.riskLevel === "LOW" ? "Minh bạch" : j.riskLevel === "NEEDS_VERIFICATION" ? "Cần kiểm chứng" : "Cần cẩn trọng",
        matchScore: 90,
        skills: skillNames.length ? skillNames : ["CNTT"],
        matchedSkills: skillNames,
        missingSkills: [],
        summary: j.description,
        requirements: j.requirements?.length ? j.requirements : ["Trao đổi chi tiết khi phỏng vấn."],
        benefits: j.benefits?.length ? j.benefits : ["Lương thưởng và quyền lợi theo quy định."],
        riskLevel: j.riskLevel,
        riskSignals: j.riskSignals || [],
      };
    });
  }, [storeJobs, storeCompanies, storeSkills]);

  const filteredJobs = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = sourceJobs.filter((job) => {
      if (onlyUrgent && !job.urgent) return false;
      if (location !== "Tất cả địa điểm" && job.location !== location) return false;
      if (category !== "Tất cả ngành" && job.category !== category) return false;
      if (q) {
        const hay = `${job.title} ${job.company} ${job.skills.join(" ")} ${job.matchedSkills.join(" ")} ${job.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === "match") {
      return [...list].sort((a, b) => b.matchScore - a.matchScore);
    }
    if (sortBy === "salary") {
      return [...list].sort((a, b) => b.salaryMin - a.salaryMin);
    }
    return list;
  }, [sourceJobs, query, location, category, onlyUrgent, sortBy]);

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
              Hiển thị <strong className="text-brand-red">{filteredJobs.length}</strong> vị trí phù
              hợp — kèm phân tích tương thích CV - JD trực tiếp.
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-brand-red-border bg-brand-red-soft px-3.5 py-2 text-xs font-bold text-brand-red">
            <input
              type="checkbox"
              checked={onlyUrgent}
              onChange={(e) => setOnlyUrgent(e.target.checked)}
              className="accent-brand-red"
            />
            <FlameIcon className="h-3.5 w-3.5" />
            Chỉ xem việc làm Hot
          </label>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="flex items-center gap-2.5 rounded-full border border-line bg-canvas px-4 py-2.5 md:col-span-5 focus-within:border-brand-blue focus-within:bg-surface">
            <SearchIcon className="h-4 w-4 text-brand-blue" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm chức danh, công ty, kỹ năng..."
              className="w-full bg-transparent text-sm font-medium text-ink outline-none placeholder:text-ink-muted"
            />
          </div>

          <div className="flex items-center gap-2 rounded-full border border-line bg-canvas px-4 py-2.5 md:col-span-3">
            <MapPinIcon className="h-4 w-4 text-brand-red" />
            <select
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              aria-label="Lọc địa điểm"
              className="w-full bg-transparent text-sm font-semibold text-ink outline-none cursor-pointer"
            >
              {LOCATIONS.map((loc) => (
                <option key={loc}>{loc}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-line bg-canvas px-4 py-2.5 md:col-span-2">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label="Lọc ngành nghề"
              className="w-full bg-transparent text-sm font-semibold text-ink outline-none cursor-pointer"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat}>{cat}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-line bg-canvas px-4 py-2.5 md:col-span-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sắp xếp"
              className="w-full bg-transparent text-sm font-semibold text-ink outline-none cursor-pointer"
            >
              <option value="match">AI Match cao nhất</option>
              <option value="salary">Lương cao nhất</option>
              <option value="latest">Mới nhất</option>
            </select>
          </div>
        </div>
      </div>

      {/* Split Results + Detail */}
      {filteredJobs.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-line bg-surface p-12 text-center">
          <p className="text-lg font-extrabold text-ink">Không tìm thấy việc làm phù hợp</p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setLocation("Tất cả địa điểm");
              setCategory("Tất cả ngành");
              setOnlyUrgent(false);
            }}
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
                <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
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
                      <BriefcaseIcon className="h-3.5 w-3.5 text-brand-blue" />
                      Hình thức
                    </p>
                    <p className="mt-1 text-sm font-extrabold text-ink">
                      {activeJob.workType}
                    </p>
                  </div>
                  <div className="col-span-2 rounded-2xl bg-brand-blue-soft/65 p-3.5 border border-brand-blue-border sm:col-span-1">
                    <p className="flex items-center gap-1 text-xs font-semibold text-brand-blue-dark">
                      <SparklesIcon className="h-3.5 w-3.5 text-brand-blue" />
                      AI Match Score
                    </p>
                    <p className="mt-1 font-mono text-sm font-extrabold text-brand-blue-dark">
                      {activeJob.matchScore}% phù hợp
                    </p>
                  </div>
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

      <ApplyModal job={applyingJob} onClose={() => setApplyingJob(null)} />
    </main>
  );
}
