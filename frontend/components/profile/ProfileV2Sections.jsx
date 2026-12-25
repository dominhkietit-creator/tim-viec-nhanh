"use client";

import { useMemo, useState } from "react";
import {
  Award,
  Briefcase,
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FolderGit2,
  Globe,
  GraduationCap,
  Languages,
  Link2,
  Loader2,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { apiRequest } from "@/lib/apiClient";
import { isSafeHttpUrl, saveCandidateProfileSafely, validateCandidateProfile } from "@/lib/candidate-workspace";
import { toast } from "@/lib/store";

const SKILL_SUGGESTIONS = [
  "React", "Next.js", "TypeScript", "JavaScript", "Tailwind CSS", "Node.js",
  "Java", "Spring Boot", "MySQL", "PostgreSQL", "Docker", "Git",
  "Python", "SQL", "Power BI", "Figma", "UI/UX Design", "Product Management",
  "Business Analysis", "BPMN", "Digital Marketing", "Content Marketing", "SEO",
  "HRBP", "Talent Acquisition", "Financial Modeling", "IFRS", "Excel",
];

const EMPLOYMENT_TYPES = [
  { value: "FULL_TIME", label: "Toàn thời gian" },
  { value: "PART_TIME", label: "Bán thời gian" },
  { value: "INTERNSHIP", label: "Thực tập" },
  { value: "CONTRACT", label: "Hợp đồng" },
  { value: "FREELANCE", label: "Freelance" },
];

const PROFICIENCY_LEVELS = [
  { value: "NATIVE", label: "Bản ngữ" },
  { value: "FLUENT", label: "Thành thạo" },
  { value: "PROFESSIONAL", label: "Chuyên nghiệp" },
  { value: "INTERMEDIATE", label: "Trung cấp" },
  { value: "BASIC", label: "Cơ bản" },
];

const SECTION_LABEL_MAP = {
  basic: "Thông tin cơ bản",
  bio: "Giới thiệu bản thân",
  experience_or_projects: "Kinh nghiệm / Dự án",
  education: "Học vấn",
  career_preferences: "Mục tiêu nghề nghiệp",
  skills: "Kỹ năng chuyên môn",
  links: "Liên kết nghề nghiệp",
  languages: "Ngoại ngữ",
  certifications: "Chứng chỉ",
};

const SECTION_ANCHOR_MAP = {
  basic: "profile-account",
  bio: "profile-career",
  career_preferences: "profile-career",
  experience_or_projects: "profile-experience",
  education: "profile-education",
  skills: "profile-skills",
  links: "profile-links",
  languages: "profile-languages",
  certifications: "profile-certifications",
};

function formatRange(startDate, endDate, currentlyWorking = false) {
  const fmt = (d) => {
    if (!d) return "";
    const parts = String(d).split("-");
    return parts.length >= 2 ? `${parts[1]}/${parts[0]}` : String(d);
  };
  const s = fmt(startDate);
  const e = currentlyWorking ? "Hiện tại" : fmt(endDate);
  if (!s && !e) return "";
  if (s && e) return `${s} – ${e}`;
  return s || e;
}

const inputCls =
  "w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 transition-[border-color,background-color,box-shadow] duration-150 focus:border-[#329DD2] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#329DD2]/20";

function V2ConflictBanner({ message, onReload }) {
  if (!message) return null;
  return (
    <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50/90 p-3 text-xs text-amber-950 space-y-2">
      <p className="font-bold">Bản ghi vừa được cập nhật ở cửa sổ khác (HTTP 409)</p>
      <p className="text-amber-900">
        {message} Nội dung bạn đang nhập vẫn được giữ nguyên — hãy tải lại dữ liệu mới nhất trước khi lưu.
      </p>
      <button
        type="button"
        onClick={onReload}
        className="rounded-lg bg-[#329DD2] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#2388BC] cursor-pointer"
      >
        Tải lại bản mới nhất
      </button>
    </div>
  );
}

const OPTIONAL_COMPLETION_SECTIONS = new Set(["links", "languages", "certifications"]);

export function ProfileV2CompletionCard({ completion, fallbackCompletion, onJumpAnchor }) {
  const hasReal = completion && typeof completion.percentage === "number";
  const pct = hasReal ? completion.percentage : fallbackCompletion?.percent ?? 0;
  const completed = hasReal ? completion.completedSections || [] : [];
  const missing = hasReal ? completion.missingSections || [] : [];
  const actions = hasReal ? completion.suggestedActions || [] : [];
  const isComplete = pct >= 100 && missing.length === 0;
  const [expanded, setExpanded] = useState(false);

  const missingCore = missing.filter((s) => !OPTIONAL_COMPLETION_SECTIONS.has(s));
  const missingOptional = missing.filter((s) => OPTIONAL_COMPLETION_SECTIONS.has(s));

  // Auto-collapse at 100% with an explicit toggle to inspect details
  if (isComplete && !expanded) {
    return (
      <section className="tvn-fade-up flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200/90 bg-emerald-50/50 px-5 py-3.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
            <Check size={14} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-extrabold text-emerald-950">Hồ sơ nghề nghiệp đã hoàn thiện 100%</p>
            <p className="text-xs text-emerald-800/80">
              Chỉ số hoàn thiện nội dung trên nền tảng — không phải điểm đánh giá AI hay điểm tuyển dụng.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-full border border-emerald-300 bg-white px-3 text-xs font-bold text-emerald-900 hover:bg-emerald-50 cursor-pointer"
        >
          Xem chi tiết
          <ChevronDown size={13} aria-hidden="true" />
        </button>
      </section>
    );
  }

  return (
    <section className="tvn-fade-up rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-extrabold text-[#12263F]">Mức độ hoàn thiện hồ sơ</h3>
          <p className="mt-0.5 text-xs text-slate-600">
            Chỉ số hỗ trợ hoàn thiện hồ sơ trên nền tảng — không phải điểm đánh giá AI hay điểm tuyển dụng.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="text-xl font-black tabular-nums text-[#1A73A8]">{pct}%</span>
          {isComplete && (
            <button
              type="button"
              onClick={() => setExpanded(false)}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-slate-200 px-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Thu gọn
              <ChevronUp size={13} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full transition-[width] duration-300 ease-out ${
            isComplete ? "bg-emerald-500" : "bg-[#329DD2]"
          }`}
          style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
        />
      </div>

      {hasReal ? (
        <div className="mt-4 space-y-3">
          {missingCore.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-bold text-[#12263F]">Cần bổ sung:</span>
              {missingCore.map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => onJumpAnchor(SECTION_ANCHOR_MAP[sec] || "profile-career")}
                  className="inline-flex min-h-[30px] items-center gap-1 rounded-full border border-[#329DD2]/40 bg-sky-50/70 px-3 py-0.5 text-xs font-semibold text-[#1A73A8] transition-colors hover:bg-sky-100 cursor-pointer"
                >
                  <Plus size={12} aria-hidden="true" />
                  {SECTION_LABEL_MAP[sec] || sec}
                </button>
              ))}
            </div>
          )}

          {missingOptional.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold text-slate-500">Tùy chọn nâng cao:</span>
              {missingOptional.map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => onJumpAnchor(SECTION_ANCHOR_MAP[sec] || "profile-career")}
                  className="inline-flex min-h-[30px] items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-700 transition-colors hover:border-[#329DD2] hover:bg-sky-50 hover:text-[#1A73A8] cursor-pointer"
                >
                  <Plus size={11} aria-hidden="true" />
                  {SECTION_LABEL_MAP[sec] || sec}
                </button>
              ))}
            </div>
          )}

          {actions.length > 0 && (
            <div className="rounded-xl border border-slate-100 bg-slate-50/80 px-3.5 py-2.5 text-xs text-slate-700">
              <span className="font-bold text-[#12263F]">Gợi ý tiếp theo: </span>
              {actions.join(" · ")}
            </div>
          )}

          {completed.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className="text-xs font-semibold text-slate-500">Đã có:</span>
              {completed.map((sec) => (
                <span
                  key={sec}
                  className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50/70 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800"
                >
                  <Check size={11} aria-hidden="true" />
                  {SECTION_LABEL_MAP[sec] || sec}
                </span>
              ))}
            </div>
          )}
        </div>
      ) : (
        <p className="mt-3 text-xs text-slate-600">
          Đã điền {fallbackCompletion?.filled ?? 0}/{fallbackCompletion?.total ?? 11} trường cơ bản.
        </p>
      )}
    </section>
  );
}

export default function ProfileV2Sections({
  accessToken,
  candidate,
  profileV2,
  v2Available,
  onDirtyChange,
  onProfileV2Changed,
  onCandidateUpdated,
}) {
  const workList = profileV2?.workExperience || [];
  const eduList = profileV2?.education || [];
  const projList = profileV2?.projects || [];
  const certList = profileV2?.certifications || [];
  const langList = profileV2?.languages || [];

  return (
    <div className="space-y-6">
      {/* Skills Chip Manager (persists via PUT /api/candidates/me) */}
      <SkillsChipSection
        accessToken={accessToken}
        candidate={candidate}
        onDirtyChange={onDirtyChange}
        onCandidateUpdated={onCandidateUpdated}
      />

      {/* Professional Links & Career Preferences (persists via PUT /api/candidates/me) */}
      <ProfessionalLinksSection
        accessToken={accessToken}
        candidate={candidate}
        onDirtyChange={onDirtyChange}
        onCandidateUpdated={onCandidateUpdated}
      />

      {v2Available ? (
        <>
          <WorkExperienceSection
            accessToken={accessToken}
            items={workList}
            onChanged={onProfileV2Changed}
          />
          <EducationV2Section
            accessToken={accessToken}
            items={eduList}
            onChanged={onProfileV2Changed}
          />
          <ProjectsV2Section
            accessToken={accessToken}
            items={projList}
            onChanged={onProfileV2Changed}
          />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <CertificationsV2Section
              accessToken={accessToken}
              items={certList}
              onChanged={onProfileV2Changed}
            />
            <LanguagesV2Section
              accessToken={accessToken}
              items={langList}
              onChanged={onProfileV2Changed}
            />
          </div>
        </>
      ) : (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 text-xs text-slate-600 shadow-xs">
          Các mục hồ sơ nâng cao (Kinh nghiệm chi tiết, Học vấn đa trường, Dự án, Chứng chỉ, Ngoại ngữ) đang đồng bộ với dịch vụ Profile V2.
        </section>
      )}
    </div>
  );
}

/* ==================== 1. SKILLS CHIP MANAGER ==================== */
function SkillsChipSection({ accessToken, candidate, onDirtyChange, onCandidateUpdated }) {
  const initialChips = useMemo(
    () =>
      String(candidate?.skills || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    [candidate?.skills]
  );
  const [chips, setChips] = useState(initialChips);
  const [query, setQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const [conflictState, setConflictState] = useState(null);

  const dirty = chips.join(", ") !== initialChips.join(", ");

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    const lowerSet = new Set(chips.map((c) => c.toLowerCase()));
    return SKILL_SUGGESTIONS.filter(
      (s) => !lowerSet.has(s.toLowerCase()) && (!q || s.toLowerCase().includes(q))
    ).slice(0, 8);
  }, [chips, query]);

  const addChip = (raw) => {
    const clean = String(raw || "").trim();
    if (!clean) return;
    if (chips.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      toast(`Kỹ năng "${clean}" đã tồn tại.`, "info");
      setQuery("");
      return;
    }
    const next = [...chips, clean];
    if (next.join(", ").length > 1000) {
      toast("Danh sách kỹ năng tối đa 1.000 ký tự.", "danger");
      return;
    }
    setChips(next);
    setQuery("");
    onDirtyChange?.(true);
  };

  const removeChip = (idx) => {
    setChips((prev) => prev.filter((_, i) => i !== idx));
    onDirtyChange?.(true);
  };

  const saveSkills = async (forceOverwrite = false) => {
    setSaving(true);
    setConflictState(null);
    try {
      const result = await saveCandidateProfileSafely({
        apiRequest,
        session: { accessToken },
        loadedProfile: candidate,
        patch: { skills: chips.join(", ") },
        forceOverwrite,
      });
      if (!result.ok && result.conflict) {
        setConflictState(result);
        return;
      }
      onCandidateUpdated(result.data);
      onDirtyChange?.(false);
      toast("Đã lưu danh sách kỹ năng.", "success");
    } catch (err) {
      toast(err.message || "Không thể lưu kỹ năng.", "danger");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section id="profile-skills" className="scroll-mt-24 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-base font-extrabold text-[#12263F]">
            <Sparkles size={16} className="text-[#329DD2]" aria-hidden="true" />
            Kỹ năng chuyên môn
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Nhấn Enter để thêm kỹ năng, Backspace để xóa kỹ năng cuối. Hệ thống tự chống trùng lặp.
          </p>
        </div>
        {dirty && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                setChips(initialChips);
                setConflictState(null);
                onDirtyChange?.(false);
              }}
              className="inline-flex min-h-[36px] items-center rounded-full border border-slate-200 px-3.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => saveSkills(false)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#329DD2] px-4 text-xs font-bold text-white hover:bg-[#2388BC] disabled:opacity-60 cursor-pointer"
            >
              {saving && <Loader2 size={13} className="animate-spin" />}
              Lưu kỹ năng
            </button>
          </div>
        )}
      </div>

      {conflictState && (
        <div role="alert" className="mt-3 space-y-2 rounded-xl border border-amber-300 bg-amber-50/90 p-3 text-xs text-amber-950">
          <p className="font-bold">Kỹ năng vừa được cập nhật ở cửa sổ khác</p>
          <p className="text-amber-900">{conflictState.error}</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                if (conflictState.latestServer) {
                  onCandidateUpdated(conflictState.latestServer);
                  setChips(
                    String(conflictState.latestServer.skills || "")
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean)
                  );
                }
                setConflictState(null);
                onDirtyChange?.(false);
              }}
              className="rounded-lg bg-[#329DD2] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#2388BC] cursor-pointer"
            >
              Tải bản mới nhất
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => saveSkills(true)}
              className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100/60 cursor-pointer"
            >
              Giữ danh sách của tôi và lưu đè
            </button>
          </div>
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {chips.length === 0 ? (
          <p className="text-xs text-slate-500">Chưa có kỹ năng nào. Hãy chọn từ gợi ý bên dưới hoặc tự nhập.</p>
        ) : (
          chips.map((chip, idx) => (
            <span
              key={chip}
              className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50/70 px-3 py-1 text-xs font-semibold text-[#12263F]"
            >
              {chip}
              <button
                type="button"
                onClick={() => removeChip(idx)}
                aria-label={`Xóa kỹ năng ${chip}`}
                className="rounded-full p-0.5 text-slate-400 hover:bg-sky-200/60 hover:text-slate-700 cursor-pointer"
              >
                <X size={12} aria-hidden="true" />
              </button>
            </span>
          ))
        )}
      </div>

      <div className="mt-3 flex gap-2">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addChip(query);
            } else if (e.key === "Backspace" && !query && chips.length > 0) {
              removeChip(chips.length - 1);
            }
          }}
          placeholder="Nhập kỹ năng (vd: React, SQL, Figma) rồi nhấn Enter…"
          className={inputCls}
        />
        <button
          type="button"
          onClick={() => addChip(query)}
          className="shrink-0 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          Thêm
        </button>
      </div>

      {suggestions.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-slate-400">Gợi ý nhanh:</span>
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => addChip(s)}
              className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 transition-colors hover:border-[#329DD2] hover:bg-sky-50 hover:text-[#1A73A8] cursor-pointer"
            >
              + {s}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

/* ==================== 2. PROFESSIONAL LINKS & AVAILABILITY ==================== */
function ProfessionalLinksSection({ accessToken, candidate, onDirtyChange, onCandidateUpdated }) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [conflictState, setConflictState] = useState(null);
  const [form, setForm] = useState({
    githubUrl: candidate?.githubUrl || "",
    linkedinUrl: candidate?.linkedinUrl || "",
    portfolioUrl: candidate?.portfolioUrl || "",
    personalWebsite: candidate?.personalWebsite || "",
    careerIndustry: candidate?.careerIndustry || "",
    careerAvailability: candidate?.careerAvailability || "",
  });
  const [errors, setErrors] = useState({});

  const saveLinks = async (e, forceOverwrite = false) => {
    if (e?.preventDefault) e.preventDefault();
    const merged = { ...candidate, ...form };
    const errs = validateCandidateProfile(merged);
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    setErrors({});
    setConflictState(null);
    setSaving(true);
    try {
      const result = await saveCandidateProfileSafely({
        apiRequest,
        session: { accessToken },
        loadedProfile: candidate,
        patch: form,
        forceOverwrite,
      });
      if (!result.ok && result.conflict) {
        setConflictState(result);
        return;
      }
      onCandidateUpdated(result.data);
      setEditing(false);
      onDirtyChange?.(false);
      toast("Đã cập nhật liên kết nghề nghiệp.", "success");
    } catch (err) {
      toast(err.message || "Không thể lưu liên kết.", "danger");
    } finally {
      setSaving(false);
    }
  };

  const links = [
    { key: "githubUrl", label: "GitHub", val: candidate?.githubUrl },
    { key: "linkedinUrl", label: "LinkedIn", val: candidate?.linkedinUrl },
    { key: "portfolioUrl", label: "Portfolio", val: candidate?.portfolioUrl },
    { key: "personalWebsite", label: "Website cá nhân", val: candidate?.personalWebsite },
  ];

  return (
    <section id="profile-links" className="scroll-mt-24 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-base font-extrabold text-[#12263F]">
          <Link2 size={16} className="text-[#329DD2]" aria-hidden="true" />
          Liên kết nghề nghiệp & Ngành nghề
        </h3>
        {!editing && (
          <button
            type="button"
            onClick={() => {
              setForm({
                githubUrl: candidate?.githubUrl || "",
                linkedinUrl: candidate?.linkedinUrl || "",
                portfolioUrl: candidate?.portfolioUrl || "",
                personalWebsite: candidate?.personalWebsite || "",
                careerIndustry: candidate?.careerIndustry || "",
                careerAvailability: candidate?.careerAvailability || "",
              });
              setErrors({});
              setEditing(true);
            }}
            className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Pencil size={12} aria-hidden="true" />
            Chỉnh sửa
          </button>
        )}
      </div>

      {conflictState && (
        <div role="alert" className="mt-3 space-y-2 rounded-xl border border-amber-300 bg-amber-50/90 p-3 text-xs text-amber-950">
          <p className="font-bold">Liên kết nghề nghiệp vừa được cập nhật ở cửa sổ khác</p>
          <p className="text-amber-900">{conflictState.error}</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                if (conflictState.latestServer) {
                  onCandidateUpdated(conflictState.latestServer);
                  setForm({
                    githubUrl: conflictState.latestServer.githubUrl || "",
                    linkedinUrl: conflictState.latestServer.linkedinUrl || "",
                    portfolioUrl: conflictState.latestServer.portfolioUrl || "",
                    personalWebsite: conflictState.latestServer.personalWebsite || "",
                    careerIndustry: conflictState.latestServer.careerIndustry || "",
                    careerAvailability: conflictState.latestServer.careerAvailability || "",
                  });
                }
                setConflictState(null);
                setEditing(false);
                onDirtyChange?.(false);
              }}
              className="rounded-lg bg-[#329DD2] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#2388BC] cursor-pointer"
            >
              Tải bản mới nhất
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => saveLinks(null, true)}
              className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100/60 cursor-pointer"
            >
              Giữ nội dung của tôi và lưu đè
            </button>
          </div>
        </div>
      )}

      {editing ? (
        <form
          onSubmit={(e) => saveLinks(e, false)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setEditing(false);
              setConflictState(null);
              onDirtyChange?.(false);
            }
          }}
          className="mt-4 space-y-3"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {[
              { key: "githubUrl", label: "GitHub", placeholder: "https://github.com/username" },
              { key: "linkedinUrl", label: "LinkedIn", placeholder: "https://linkedin.com/in/username" },
              { key: "portfolioUrl", label: "Portfolio", placeholder: "https://portfolio.example.com" },
              { key: "personalWebsite", label: "Website cá nhân", placeholder: "https://yourname.dev" },
              { key: "careerIndustry", label: "Ngành nghề trọng tâm", placeholder: "VD: Công nghệ Thông tin, Fintech" },
              { key: "careerAvailability", label: "Thời điểm sẵn sàng", placeholder: "VD: Sẵn sàng ngay, Sau 30 ngày" },
            ].map((f) => (
              <div key={f.key}>
                <label className="mb-1 block text-xs font-semibold text-slate-700">{f.label}</label>
                <input
                  type="text"
                  value={form[f.key]}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, [f.key]: e.target.value }));
                    onDirtyChange?.(true);
                  }}
                  placeholder={f.placeholder}
                  className={inputCls}
                />
                {errors[f.key] && <p className="mt-1 text-[11px] font-medium text-red-600">{errors[f.key]}</p>}
              </div>
            ))}
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setEditing(false);
                setConflictState(null);
                onDirtyChange?.(false);
              }}
              className="rounded-full border border-slate-200 px-4 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#329DD2] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#2388BC] disabled:opacity-60 cursor-pointer"
            >
              {saving && <Loader2 size={13} className="animate-spin" />}
              Lưu thay đổi
            </button>
          </div>
        </form>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
          {links.map((item) => (
            <div key={item.key} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/60 px-3.5 py-2.5">
              <span className="font-semibold text-slate-600">{item.label}</span>
              {item.val && isSafeHttpUrl(item.val) ? (
                <a
                  href={item.val}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex max-w-[65%] items-center gap-1 truncate font-semibold text-[#1A73A8] hover:underline"
                >
                  <span className="truncate">{item.val.replace(/^https?:\/\//, "")}</span>
                  <ExternalLink size={12} className="shrink-0" aria-hidden="true" />
                </a>
              ) : (
                <span className="text-slate-400">Chưa cập nhật</span>
              )}
            </div>
          ))}
          {(candidate?.careerIndustry || candidate?.careerAvailability) && (
            <div className="sm:col-span-2 flex flex-wrap gap-3 pt-1 text-slate-600">
              {candidate.careerIndustry && (
                <span>Ngành nghề: <strong className="text-slate-900">{candidate.careerIndustry}</strong></span>
              )}
              {candidate.careerAvailability && (
                <span>Sẵn sàng nhận việc: <strong className="text-slate-900">{candidate.careerAvailability}</strong></span>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/* ==================== 3. WORK EXPERIENCE TIMELINE ==================== */
function WorkExperienceSection({ accessToken, items, onChanged }) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editingVersion, setEditingVersion] = useState(null);
  const [conflictMsg, setConflictMsg] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [expandedIds, setExpandedIds] = useState({});
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    company: "",
    position: "",
    employmentType: "FULL_TIME",
    location: "",
    startDate: "",
    endDate: "",
    currentlyWorking: false,
    description: "",
    achievements: "",
    skills: "",
  });

  const openAdd = () => {
    setEditingId(null);
    setEditingVersion(null);
    setConflictMsg("");
    setForm({
      company: "",
      position: "",
      employmentType: "FULL_TIME",
      location: "",
      startDate: "",
      endDate: "",
      currentlyWorking: false,
      description: "",
      achievements: "",
      skills: "",
    });
    setFormOpen(true);
  };

  const openEdit = (item) => {
    setEditingId(item.id);
    setEditingVersion(item.version ?? null);
    setConflictMsg("");
    setForm({
      company: item.company || "",
      position: item.position || "",
      employmentType: item.employmentType || "FULL_TIME",
      location: item.location || "",
      startDate: item.startDate || "",
      endDate: item.endDate || "",
      currentlyWorking: Boolean(item.currentlyWorking),
      description: item.description || "",
      achievements: item.achievements || "",
      skills: item.skills || "",
    });
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.company.trim() || !form.position.trim()) {
      toast("Vui lòng nhập tên công ty và chức danh.", "danger");
      return;
    }
    if (form.startDate && form.endDate && !form.currentlyWorking && form.endDate < form.startDate) {
      toast("Ngày kết thúc không được trước ngày bắt đầu.", "danger");
      return;
    }
    setSaving(true);
    setConflictMsg("");
    try {
      const body = {
        company: form.company.trim(),
        position: form.position.trim(),
        employmentType: form.employmentType || null,
        location: form.location.trim() || null,
        startDate: form.startDate || null,
        endDate: form.currentlyWorking ? null : form.endDate || null,
        currentlyWorking: Boolean(form.currentlyWorking),
        description: form.description.trim() || null,
        achievements: form.achievements.trim() || null,
        skills: form.skills.trim() || null,
        displayOrder: editingId ? undefined : items.length,
        ...(editingId && editingVersion != null ? { expectedVersion: Number(editingVersion) } : {}),
      };
      if (editingId) {
        await apiRequest(`/api/candidates/me/profile-v2/work-experience/${editingId}`, {
          method: "PUT",
          session: { accessToken },
          body,
        });
        toast("Đã cập nhật kinh nghiệm làm việc.", "success");
      } else {
        await apiRequest("/api/candidates/me/profile-v2/work-experience", {
          method: "POST",
          session: { accessToken },
          body,
        });
        toast("Đã thêm kinh nghiệm làm việc.", "success");
      }
      setFormOpen(false);
      await onChanged();
    } catch (err) {
      if (err?.status === 409) {
        setConflictMsg(err.message || "Mục kinh nghiệm đã bị thay đổi.");
      } else {
        toast(err.message || "Không thể lưu kinh nghiệm.", "danger");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await apiRequest(`/api/candidates/me/profile-v2/work-experience/${id}`, {
        method: "DELETE",
        session: { accessToken },
      });
      setConfirmDeleteId(null);
      toast("Đã xóa mục kinh nghiệm.", "info");
      await onChanged();
    } catch (err) {
      toast(err.message || "Không thể xóa mục kinh nghiệm.", "danger");
    }
  };

  return (
    <section id="profile-experience" className="scroll-mt-24 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-base font-extrabold text-[#12263F]">
          <Briefcase size={16} className="text-[#329DD2]" aria-hidden="true" />
          Kinh nghiệm làm việc
        </h3>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1 rounded-full bg-[#329DD2] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#2388BC] cursor-pointer"
        >
          <Plus size={13} aria-hidden="true" />
          Thêm kinh nghiệm
        </button>
      </div>

      {formOpen && (
        <form onSubmit={handleSave} className="mt-4 space-y-3 rounded-xl border border-sky-200 bg-sky-50/40 p-4">
          <V2ConflictBanner
            message={conflictMsg}
            onReload={async () => {
              setConflictMsg("");
              setFormOpen(false);
              await onChanged();
            }}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Chức danh *</label>
              <input type="text" required value={form.position} onChange={(e) => setForm((p) => ({ ...p, position: e.target.value }))} placeholder="VD: Frontend Engineer" className={inputCls} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Công ty *</label>
              <input type="text" required value={form.company} onChange={(e) => setForm((p) => ({ ...p, company: e.target.value }))} placeholder="VD: Công ty Công nghệ Sao Việt" className={inputCls} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Hình thức</label>
              <select value={form.employmentType} onChange={(e) => setForm((p) => ({ ...p, employmentType: e.target.value }))} className={inputCls}>
                {EMPLOYMENT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Địa điểm</label>
              <input type="text" value={form.location} onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))} placeholder="VD: TP. Hồ Chí Minh" className={inputCls} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Ngày bắt đầu</label>
              <input type="date" value={form.startDate} onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))} className={inputCls} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Ngày kết thúc</label>
              <input type="date" disabled={form.currentlyWorking} value={form.currentlyWorking ? "" : form.endDate} onChange={(e) => setForm((p) => ({ ...p, endDate: e.target.value }))} className={`${inputCls} disabled:opacity-50`} />
              <label className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                <input type="checkbox" checked={form.currentlyWorking} onChange={(e) => setForm((p) => ({ ...p, currentlyWorking: e.target.checked }))} className="accent-[#329DD2]" />
                Đang làm việc tại đây
              </label>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Mô tả công việc</label>
            <textarea rows={3} value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} placeholder="Tóm tắt phạm vi công việc chính…" className={inputCls} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Thành tích nổi bật</label>
            <textarea rows={2} value={form.achievements} onChange={(e) => setForm((p) => ({ ...p, achievements: e.target.value }))} placeholder="VD: Giảm 35% thời gian tải trang, tăng 20% tỷ lệ hoàn tất…" className={inputCls} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Kỹ năng liên quan (ngăn cách bằng dấu phẩy)</label>
            <input type="text" value={form.skills} onChange={(e) => setForm((p) => ({ ...p, skills: e.target.value }))} placeholder="React, Next.js, Java Spring Boot" className={inputCls} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setFormOpen(false)} className="rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">Hủy</button>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 rounded-full bg-[#329DD2] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#2388BC] disabled:opacity-60 cursor-pointer">
              {saving && <Loader2 size={13} className="animate-spin" />}
              {editingId ? "Cập nhật" : "Lưu kinh nghiệm"}
            </button>
          </div>
        </form>
      )}

      {items.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-4 text-xs leading-relaxed text-slate-600">
          <p className="font-semibold text-[#12263F]">Chưa có kinh nghiệm làm việc</p>
          <p className="mt-1">
            Nếu bạn là sinh viên mới ra trường, hãy bắt đầu bằng kỳ thực tập, hoạt động câu lạc bộ hoặc thêm đồ án tốt nghiệp ở mục{" "}
            <a href="#profile-projects" className="font-semibold text-[#1A73A8] hover:underline">
              Dự án nổi bật
            </a>{" "}
            bên dưới.
          </p>
        </div>
      ) : (
        <ol className="mt-5 space-y-5 border-l-2 border-slate-200 pl-5">
          {items.map((item) => {
            const isLong = (item.description || "").length > 180;
            const expanded = Boolean(expandedIds[item.id]);
            const range = formatRange(item.startDate, item.endDate, item.currentlyWorking);
            return (
              <li key={item.id} className="relative">
                <span className="absolute -left-[27px] top-1.5 size-3 rounded-full border-2 border-[#329DD2] bg-white" aria-hidden="true" />
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-bold text-[#12263F]">{item.position}</h4>
                      {item.currentlyWorking && (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">Đang làm việc</span>
                      )}
                    </div>
                    <p className="text-xs font-semibold text-slate-700">
                      {item.company}
                      {item.location ? ` · ${item.location}` : ""}
                    </p>
                    {range && <p className="mt-0.5 text-[11px] text-slate-500">{range}</p>}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button type="button" onClick={() => openEdit(item)} aria-label="Sửa kinh nghiệm" className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"><Pencil size={13} /></button>
                    {confirmDeleteId === item.id ? (
                      <div className="flex items-center gap-1">
                        <button type="button" onClick={() => handleDelete(item.id)} className="rounded-lg bg-red-600 px-2 py-1 text-[11px] font-bold text-white cursor-pointer">Xóa</button>
                        <button type="button" onClick={() => setConfirmDeleteId(null)} className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] text-slate-600 cursor-pointer">Hủy</button>
                      </div>
                    ) : (
                      <button type="button" onClick={() => setConfirmDeleteId(item.id)} aria-label="Xóa kinh nghiệm" className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"><Trash2 size={13} /></button>
                    )}
                  </div>
                </div>
                {item.description && (
                  <div className="mt-2 text-xs leading-relaxed text-slate-600 whitespace-pre-line">
                    {isLong && !expanded ? `${item.description.slice(0, 180)}…` : item.description}
                    {isLong && (
                      <button
                        type="button"
                        onClick={() => setExpandedIds((p) => ({ ...p, [item.id]: !expanded }))}
                        className="ml-1.5 inline-flex items-center gap-0.5 font-semibold text-[#1A73A8] hover:underline cursor-pointer"
                      >
                        {expanded ? <>Thu gọn <ChevronUp size={12} /></> : <>Xem thêm <ChevronDown size={12} /></>}
                      </button>
                    )}
                  </div>
                )}
                {item.achievements && (
                  <p className="mt-1.5 text-xs text-slate-700"><strong className="text-slate-900">Thành tích:</strong> {item.achievements}</p>
                )}
                {item.skills && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {item.skills.split(",").map((s) => s.trim()).filter(Boolean).map((s) => (
                      <span key={s} className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">{s}</span>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

/* ==================== 4. EDUCATION V2 ==================== */
function EducationV2Section({ accessToken, items, onChanged }) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editingVersion, setEditingVersion] = useState(null);
  const [conflictMsg, setConflictMsg] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ institution: "", degree: "", major: "", startDate: "", endDate: "", gpa: "", description: "" });

  const openAdd = () => {
    setEditingId(null);
    setEditingVersion(null);
    setConflictMsg("");
    setForm({ institution: "", degree: "", major: "", startDate: "", endDate: "", gpa: "", description: "" });
    setFormOpen(true);
  };

  const openEdit = (item) => {
    setEditingId(item.id);
    setEditingVersion(item.version ?? null);
    setConflictMsg("");
    setForm({
      institution: item.institution || "",
      degree: item.degree || "",
      major: item.major || "",
      startDate: item.startDate || "",
      endDate: item.endDate || "",
      gpa: item.gpa || "",
      description: item.description || "",
    });
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.institution.trim()) {
      toast("Vui lòng nhập tên trường / cơ sở đào tạo.", "danger");
      return;
    }
    if (form.startDate && form.endDate && form.endDate < form.startDate) {
      toast("Ngày kết thúc không được trước ngày bắt đầu.", "danger");
      return;
    }
    setSaving(true);
    setConflictMsg("");
    try {
      const body = {
        institution: form.institution.trim(),
        degree: form.degree.trim() || null,
        major: form.major.trim() || null,
        startDate: form.startDate || null,
        endDate: form.endDate || null,
        gpa: form.gpa.trim() || null,
        description: form.description.trim() || null,
        displayOrder: editingId ? undefined : items.length,
        ...(editingId && editingVersion != null ? { expectedVersion: Number(editingVersion) } : {}),
      };
      if (editingId) {
        await apiRequest(`/api/candidates/me/profile-v2/education/${editingId}`, { method: "PUT", session: { accessToken }, body });
        toast("Đã cập nhật học vấn.", "success");
      } else {
        await apiRequest("/api/candidates/me/profile-v2/education", { method: "POST", session: { accessToken }, body });
        toast("Đã thêm học vấn.", "success");
      }
      setFormOpen(false);
      await onChanged();
    } catch (err) {
      if (err?.status === 409) {
        setConflictMsg(err.message || "Mục học vấn đã bị thay đổi.");
      } else {
        toast(err.message || "Không thể lưu học vấn.", "danger");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await apiRequest(`/api/candidates/me/profile-v2/education/${id}`, { method: "DELETE", session: { accessToken } });
      setConfirmDeleteId(null);
      toast("Đã xóa mục học vấn.", "info");
      await onChanged();
    } catch (err) {
      toast(err.message || "Không thể xóa mục học vấn.", "danger");
    }
  };

  return (
    <section id="profile-education" className="scroll-mt-24 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-base font-extrabold text-[#12263F]">
          <GraduationCap size={16} className="text-[#329DD2]" aria-hidden="true" />
          Học vấn & Đào tạo
        </h3>
        <button type="button" onClick={openAdd} className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-[#12263F] hover:bg-slate-50 cursor-pointer">
          <Plus size={13} aria-hidden="true" />
          Thêm học vấn
        </button>
      </div>

      {formOpen && (
        <form onSubmit={handleSave} className="mt-4 space-y-3 rounded-xl border border-sky-200 bg-sky-50/40 p-4">
          <V2ConflictBanner
            message={conflictMsg}
            onReload={async () => {
              setConflictMsg("");
              setFormOpen(false);
              await onChanged();
            }}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div><label className="mb-1 block text-xs font-semibold text-slate-700">Trường / Cơ sở đào tạo *</label><input type="text" required value={form.institution} onChange={(e) => setForm((p) => ({ ...p, institution: e.target.value }))} placeholder="VD: Đại học Bách Khoa TP.HCM" className={inputCls} /></div>
            <div><label className="mb-1 block text-xs font-semibold text-slate-700">Chuyên ngành</label><input type="text" value={form.major} onChange={(e) => setForm((p) => ({ ...p, major: e.target.value }))} placeholder="VD: Kỹ thuật Phần mềm" className={inputCls} /></div>
            <div><label className="mb-1 block text-xs font-semibold text-slate-700">Bằng cấp</label><input type="text" value={form.degree} onChange={(e) => setForm((p) => ({ ...p, degree: e.target.value }))} placeholder="VD: Kỹ sư / Cử nhân / Thạc sĩ" className={inputCls} /></div>
            <div><label className="mb-1 block text-xs font-semibold text-slate-700">GPA (tùy chọn)</label><input type="text" value={form.gpa} onChange={(e) => setForm((p) => ({ ...p, gpa: e.target.value }))} placeholder="VD: 3.6/4.0" className={inputCls} /></div>
            <div><label className="mb-1 block text-xs font-semibold text-slate-700">Ngày bắt đầu</label><input type="date" value={form.startDate} onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))} className={inputCls} /></div>
            <div><label className="mb-1 block text-xs font-semibold text-slate-700">Ngày tốt nghiệp</label><input type="date" value={form.endDate} onChange={(e) => setForm((p) => ({ ...p, endDate: e.target.value }))} className={inputCls} /></div>
          </div>
          <div><label className="mb-1 block text-xs font-semibold text-slate-700">Ghi chú / Học bổng</label><textarea rows={2} value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} className={inputCls} /></div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setFormOpen(false)} className="rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer">Hủy</button>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 rounded-full bg-[#329DD2] px-4 py-1.5 text-xs font-bold text-white disabled:opacity-60 cursor-pointer">{saving && <Loader2 size={13} className="animate-spin" />}{editingId ? "Cập nhật" : "Lưu học vấn"}</button>
          </div>
        </form>
      )}

      {items.length === 0 ? (
        <p className="mt-4 text-xs text-slate-500">Chưa có danh sách trường học chi tiết. Bạn có thể thêm nhiều bậc học hoặc chương trình đào tạo.</p>
      ) : (
        <div className="mt-4 divide-y divide-slate-100">
          {items.map((item) => (
            <div key={item.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-[#12263F]">{item.institution}</h4>
                <p className="text-xs text-slate-700">{[item.degree, item.major].filter(Boolean).join(" — ") || "Chưa cập nhật chuyên ngành"}</p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {[formatRange(item.startDate, item.endDate), item.gpa ? `GPA: ${item.gpa}` : ""].filter(Boolean).join(" · ")}
                </p>
                {item.description && <p className="mt-1 text-xs text-slate-600">{item.description}</p>}
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button type="button" onClick={() => openEdit(item)} aria-label="Sửa học vấn" className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"><Pencil size={13} /></button>
                {confirmDeleteId === item.id ? (
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => handleDelete(item.id)} className="rounded-lg bg-red-600 px-2 py-1 text-[11px] font-bold text-white cursor-pointer">Xóa</button>
                    <button type="button" onClick={() => setConfirmDeleteId(null)} className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] text-slate-600 cursor-pointer">Hủy</button>
                  </div>
                ) : (
                  <button type="button" onClick={() => setConfirmDeleteId(item.id)} aria-label="Xóa học vấn" className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"><Trash2 size={13} /></button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/* ==================== 5. PROJECTS V2 ==================== */
function ProjectsV2Section({ accessToken, items, onChanged }) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editingVersion, setEditingVersion] = useState(null);
  const [conflictMsg, setConflictMsg] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ projectName: "", role: "", technologies: "", projectUrl: "", repositoryUrl: "", startDate: "", endDate: "", description: "", achievements: "" });

  const openAdd = () => {
    setEditingId(null);
    setEditingVersion(null);
    setConflictMsg("");
    setForm({ projectName: "", role: "", technologies: "", projectUrl: "", repositoryUrl: "", startDate: "", endDate: "", description: "", achievements: "" });
    setFormOpen(true);
  };

  const openEdit = (item) => {
    setEditingId(item.id);
    setEditingVersion(item.version ?? null);
    setConflictMsg("");
    setForm({
      projectName: item.projectName || "",
      role: item.role || "",
      technologies: item.technologies || "",
      projectUrl: item.projectUrl || "",
      repositoryUrl: item.repositoryUrl || "",
      startDate: item.startDate || "",
      endDate: item.endDate || "",
      description: item.description || "",
      achievements: item.achievements || "",
    });
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.projectName.trim()) {
      toast("Vui lòng nhập tên dự án.", "danger");
      return;
    }
    if (form.projectUrl.trim() && !isSafeHttpUrl(form.projectUrl)) {
      toast("Link demo dự án phải bắt đầu bằng http:// hoặc https://.", "danger");
      return;
    }
    if (form.repositoryUrl.trim() && !isSafeHttpUrl(form.repositoryUrl)) {
      toast("Link mã nguồn phải bắt đầu bằng http:// hoặc https://.", "danger");
      return;
    }
    setSaving(true);
    setConflictMsg("");
    try {
      const body = {
        projectName: form.projectName.trim(),
        role: form.role.trim() || null,
        technologies: form.technologies.trim() || null,
        projectUrl: form.projectUrl.trim() || null,
        repositoryUrl: form.repositoryUrl.trim() || null,
        startDate: form.startDate || null,
        endDate: form.endDate || null,
        description: form.description.trim() || null,
        achievements: form.achievements.trim() || null,
        displayOrder: editingId ? undefined : items.length,
        ...(editingId && editingVersion != null ? { expectedVersion: Number(editingVersion) } : {}),
      };
      if (editingId) {
        await apiRequest(`/api/candidates/me/profile-v2/projects/${editingId}`, { method: "PUT", session: { accessToken }, body });
        toast("Đã cập nhật dự án.", "success");
      } else {
        await apiRequest("/api/candidates/me/profile-v2/projects", { method: "POST", session: { accessToken }, body });
        toast("Đã thêm dự án.", "success");
      }
      setFormOpen(false);
      await onChanged();
    } catch (err) {
      if (err?.status === 409) {
        setConflictMsg(err.message || "Mục dự án đã bị thay đổi.");
      } else {
        toast(err.message || "Không thể lưu dự án.", "danger");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await apiRequest(`/api/candidates/me/profile-v2/projects/${id}`, { method: "DELETE", session: { accessToken } });
      setConfirmDeleteId(null);
      toast("Đã xóa dự án.", "info");
      await onChanged();
    } catch (err) {
      toast(err.message || "Không thể xóa dự án.", "danger");
    }
  };

  return (
    <section id="profile-projects" className="scroll-mt-24 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-base font-extrabold text-[#12263F]">
          <FolderGit2 size={16} className="text-[#329DD2]" aria-hidden="true" />
          Dự án nổi bật
        </h3>
        <button type="button" onClick={openAdd} className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-[#12263F] hover:bg-slate-50 cursor-pointer">
          <Plus size={13} aria-hidden="true" />
          Thêm dự án
        </button>
      </div>

      {formOpen && (
        <form onSubmit={handleSave} className="mt-4 space-y-3 rounded-xl border border-sky-200 bg-sky-50/40 p-4">
          <V2ConflictBanner
            message={conflictMsg}
            onReload={async () => {
              setConflictMsg("");
              setFormOpen(false);
              await onChanged();
            }}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div><label className="mb-1 block text-xs font-semibold text-slate-700">Tên dự án *</label><input type="text" required value={form.projectName} onChange={(e) => setForm((p) => ({ ...p, projectName: e.target.value }))} className={inputCls} /></div>
            <div><label className="mb-1 block text-xs font-semibold text-slate-700">Vai trò</label><input type="text" value={form.role} onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))} placeholder="VD: Full-stack Developer" className={inputCls} /></div>
            <div><label className="mb-1 block text-xs font-semibold text-slate-700">Công nghệ sử dụng</label><input type="text" value={form.technologies} onChange={(e) => setForm((p) => ({ ...p, technologies: e.target.value }))} placeholder="Next.js, Spring Boot, MySQL" className={inputCls} /></div>
            <div><label className="mb-1 block text-xs font-semibold text-slate-700">Link demo (https://)</label><input type="url" value={form.projectUrl} onChange={(e) => setForm((p) => ({ ...p, projectUrl: e.target.value }))} placeholder="https://demo.example.com" className={inputCls} /></div>
            <div><label className="mb-1 block text-xs font-semibold text-slate-700">Repository (https://)</label><input type="url" value={form.repositoryUrl} onChange={(e) => setForm((p) => ({ ...p, repositoryUrl: e.target.value }))} placeholder="https://github.com/user/repo" className={inputCls} /></div>
            <div className="grid grid-cols-2 gap-2">
              <div><label className="mb-1 block text-xs font-semibold text-slate-700">Từ ngày</label><input type="date" value={form.startDate} onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))} className={inputCls} /></div>
              <div><label className="mb-1 block text-xs font-semibold text-slate-700">Đến ngày</label><input type="date" value={form.endDate} onChange={(e) => setForm((p) => ({ ...p, endDate: e.target.value }))} className={inputCls} /></div>
            </div>
          </div>
          <div><label className="mb-1 block text-xs font-semibold text-slate-700">Mô tả & Kết quả</label><textarea rows={2} value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} className={inputCls} /></div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setFormOpen(false)} className="rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer">Hủy</button>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 rounded-full bg-[#329DD2] px-4 py-1.5 text-xs font-bold text-white disabled:opacity-60 cursor-pointer">{saving && <Loader2 size={13} className="animate-spin" />}{editingId ? "Cập nhật" : "Lưu dự án"}</button>
          </div>
        </form>
      )}

      {items.length === 0 ? (
        <p className="mt-4 text-xs text-slate-600">Chưa có dự án nào. Thêm đồ án, sản phẩm cá nhân hoặc dự án thực tế để tăng độ thuyết phục.</p>
      ) : (
        <div className={`mt-4 grid grid-cols-1 gap-4 ${items.length > 1 ? "md:grid-cols-2" : ""}`}>
          {items.map((item) => (
            <div key={item.id} className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h4 className="text-sm font-bold text-[#12263F] [overflow-wrap:anywhere]">{item.projectName}</h4>
                  <p className="mt-0.5 text-xs font-semibold text-[#1A73A8] [overflow-wrap:anywhere]">
                    {[item.role, formatRange(item.startDate, item.endDate)].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button type="button" onClick={() => openEdit(item)} aria-label="Sửa dự án" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/60 hover:text-slate-800 cursor-pointer"><Pencil size={13} /></button>
                  {confirmDeleteId === item.id ? (
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => handleDelete(item.id)} className="rounded-lg bg-red-600 px-2 py-0.5 text-[11px] font-bold text-white cursor-pointer">Xóa</button>
                      <button type="button" onClick={() => setConfirmDeleteId(null)} className="rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-600 cursor-pointer">Hủy</button>
                    </div>
                  ) : (
                    <button type="button" onClick={() => setConfirmDeleteId(item.id)} aria-label="Xóa dự án" className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 cursor-pointer"><Trash2 size={13} /></button>
                  )}
                </div>
              </div>
              {item.description && <p className="mt-2 text-xs leading-relaxed text-slate-700 [overflow-wrap:anywhere]">{item.description}</p>}
              {item.achievements && <p className="mt-1.5 text-xs leading-relaxed text-slate-700 [overflow-wrap:anywhere]"><strong className="text-[#12263F]">Kết quả:</strong> {item.achievements}</p>}
              {item.technologies && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {item.technologies.split(",").map((t) => t.trim()).filter(Boolean).map((t) => (
                    <span key={t} className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700">{t}</span>
                  ))}
                </div>
              )}
              {(item.projectUrl || item.repositoryUrl) && (
                <div className="mt-3 flex flex-wrap gap-3 text-xs font-semibold text-[#1A73A8]">
                  {item.projectUrl && isSafeHttpUrl(item.projectUrl) && (
                    <a href={item.projectUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:underline"><Globe size={12} /> Live Demo</a>
                  )}
                  {item.repositoryUrl && isSafeHttpUrl(item.repositoryUrl) && (
                    <a href={item.repositoryUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:underline"><ExternalLink size={12} /> GitHub / Mã nguồn</a>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/* ==================== 6. CERTIFICATIONS V2 ==================== */
function CertificationsV2Section({ accessToken, items, onChanged }) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editingVersion, setEditingVersion] = useState(null);
  const [conflictMsg, setConflictMsg] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ certificateName: "", organization: "", issueDate: "", expirationDate: "", credentialId: "", credentialUrl: "" });

  const openAdd = () => {
    setEditingId(null);
    setEditingVersion(null);
    setConflictMsg("");
    setForm({ certificateName: "", organization: "", issueDate: "", expirationDate: "", credentialId: "", credentialUrl: "" });
    setFormOpen(true);
  };

  const openEdit = (item) => {
    setEditingId(item.id);
    setEditingVersion(item.version ?? null);
    setConflictMsg("");
    setForm({
      certificateName: item.certificateName || "",
      organization: item.organization || "",
      issueDate: item.issueDate || "",
      expirationDate: item.expirationDate || "",
      credentialId: item.credentialId || "",
      credentialUrl: item.credentialUrl || "",
    });
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.certificateName.trim()) return;
    if (form.credentialUrl.trim() && !isSafeHttpUrl(form.credentialUrl)) {
      toast("URL chứng chỉ phải bắt đầu bằng http:// hoặc https://.", "danger");
      return;
    }
    setSaving(true);
    setConflictMsg("");
    try {
      const body = {
        certificateName: form.certificateName.trim(),
        organization: form.organization.trim() || null,
        issueDate: form.issueDate || null,
        expirationDate: form.expirationDate || null,
        credentialId: form.credentialId.trim() || null,
        credentialUrl: form.credentialUrl.trim() || null,
        displayOrder: editingId ? undefined : items.length,
        ...(editingId && editingVersion != null ? { expectedVersion: Number(editingVersion) } : {}),
      };
      if (editingId) {
        await apiRequest(`/api/candidates/me/profile-v2/certifications/${editingId}`, { method: "PUT", session: { accessToken }, body });
        toast("Đã cập nhật chứng chỉ.", "success");
      } else {
        await apiRequest("/api/candidates/me/profile-v2/certifications", { method: "POST", session: { accessToken }, body });
        toast("Đã thêm chứng chỉ.", "success");
      }
      setForm({ certificateName: "", organization: "", issueDate: "", expirationDate: "", credentialId: "", credentialUrl: "" });
      setEditingId(null);
      setFormOpen(false);
      await onChanged();
    } catch (err) {
      if (err?.status === 409) {
        setConflictMsg(err.message || "Chứng chỉ đã bị thay đổi.");
      } else {
        toast(err.message || "Không thể lưu chứng chỉ.", "danger");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await apiRequest(`/api/candidates/me/profile-v2/certifications/${id}`, { method: "DELETE", session: { accessToken } });
      setConfirmDeleteId(null);
      toast("Đã xóa chứng chỉ.", "info");
      await onChanged();
    } catch (err) {
      toast(err.message || "Không thể xóa chứng chỉ.", "danger");
    }
  };

  return (
    <section id="profile-certifications" className="scroll-mt-24 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#12263F]">
          <Award size={15} className="text-[#329DD2]" aria-hidden="true" />
          Chứng chỉ
        </h3>
        <button type="button" onClick={openAdd} className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-slate-200 px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer">
          <Plus size={12} /> Thêm
        </button>
      </div>
      {formOpen && (
        <form onSubmit={handleSave} onKeyDown={(e) => e.key === "Escape" && setFormOpen(false)} className="mt-3 space-y-2.5 rounded-xl border border-sky-200 bg-sky-50/40 p-3.5">
          <V2ConflictBanner
            message={conflictMsg}
            onReload={async () => {
              setConflictMsg("");
              setFormOpen(false);
              await onChanged();
            }}
          />
          <input type="text" required value={form.certificateName} onChange={(e) => setForm((p) => ({ ...p, certificateName: e.target.value }))} placeholder="Tên chứng chỉ *" className={inputCls} />
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input type="text" value={form.organization} onChange={(e) => setForm((p) => ({ ...p, organization: e.target.value }))} placeholder="Tổ chức cấp (VD: AWS, PMI)" className={inputCls} />
            <input type="text" value={form.credentialId} onChange={(e) => setForm((p) => ({ ...p, credentialId: e.target.value }))} placeholder="Mã chứng chỉ (tùy chọn)" className={inputCls} />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input type="date" value={form.issueDate} onChange={(e) => setForm((p) => ({ ...p, issueDate: e.target.value }))} className={inputCls} />
            <input type="url" value={form.credentialUrl} onChange={(e) => setForm((p) => ({ ...p, credentialUrl: e.target.value }))} placeholder="https://credential..." className={inputCls} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setFormOpen(false)} className="rounded-full border border-slate-200 bg-white px-3.5 py-1 text-xs font-semibold text-slate-700 cursor-pointer">Hủy</button>
            <button type="submit" disabled={saving} className="rounded-full bg-[#329DD2] px-4 py-1 text-xs font-bold text-white cursor-pointer">{saving ? "Đang lưu…" : editingId ? "Cập nhật" : "Lưu"}</button>
          </div>
        </form>
      )}
      {items.length === 0 ? (
        <p className="mt-3 text-xs text-slate-600">Chưa có chứng chỉ.</p>
      ) : (
        <ul className="mt-3 divide-y divide-slate-100 text-xs">
          {items.map((c) => (
            <li key={c.id} className="flex items-start justify-between gap-2 py-2.5">
              <div className="min-w-0">
                <p className="font-bold text-slate-900 [overflow-wrap:anywhere]">{c.certificateName}</p>
                <p className="text-slate-600">{[c.organization, c.issueDate, c.credentialId ? `ID: ${c.credentialId}` : ""].filter(Boolean).join(" · ")}</p>
                {c.credentialUrl && isSafeHttpUrl(c.credentialUrl) && (
                  <a href={c.credentialUrl} target="_blank" rel="noopener noreferrer" className="mt-0.5 inline-flex items-center gap-1 font-semibold text-[#1A73A8] hover:underline">Xem chứng chỉ <ExternalLink size={11} /></a>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button type="button" onClick={() => openEdit(c)} aria-label="Sửa chứng chỉ" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"><Pencil size={13} /></button>
                {confirmDeleteId === c.id ? (
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => handleDelete(c.id)} className="rounded-lg bg-red-600 px-2 py-0.5 text-[11px] font-bold text-white cursor-pointer">Xóa</button>
                    <button type="button" onClick={() => setConfirmDeleteId(null)} className="rounded-lg border border-slate-200 px-2 py-0.5 text-[11px] text-slate-600 cursor-pointer">Hủy</button>
                  </div>
                ) : (
                  <button type="button" onClick={() => setConfirmDeleteId(c.id)} aria-label="Xóa chứng chỉ" className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 cursor-pointer"><Trash2 size={13} /></button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ==================== 7. LANGUAGES V2 ==================== */
function LanguagesV2Section({ accessToken, items, onChanged }) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editingVersion, setEditingVersion] = useState(null);
  const [conflictMsg, setConflictMsg] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ language: "", proficiency: "PROFESSIONAL", certificate: "" });

  const openAdd = () => {
    setEditingId(null);
    setEditingVersion(null);
    setConflictMsg("");
    setForm({ language: "", proficiency: "PROFESSIONAL", certificate: "" });
    setFormOpen(true);
  };

  const openEdit = (item) => {
    setEditingId(item.id);
    setEditingVersion(item.version ?? null);
    setConflictMsg("");
    setForm({
      language: item.language || "",
      proficiency: item.proficiency || "PROFESSIONAL",
      certificate: item.certificate || "",
    });
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.language.trim()) return;
    setSaving(true);
    setConflictMsg("");
    try {
      const body = {
        language: form.language.trim(),
        proficiency: form.proficiency || null,
        certificate: form.certificate.trim() || null,
        displayOrder: editingId ? undefined : items.length,
        ...(editingId && editingVersion != null ? { expectedVersion: Number(editingVersion) } : {}),
      };
      if (editingId) {
        await apiRequest(`/api/candidates/me/profile-v2/languages/${editingId}`, { method: "PUT", session: { accessToken }, body });
        toast("Đã cập nhật ngoại ngữ.", "success");
      } else {
        await apiRequest("/api/candidates/me/profile-v2/languages", { method: "POST", session: { accessToken }, body });
        toast("Đã thêm ngoại ngữ.", "success");
      }
      setForm({ language: "", proficiency: "PROFESSIONAL", certificate: "" });
      setEditingId(null);
      setFormOpen(false);
      await onChanged();
    } catch (err) {
      if (err?.status === 409) {
        setConflictMsg(err.message || "Mục ngoại ngữ đã bị thay đổi.");
      } else {
        toast(err.message || "Không thể lưu ngoại ngữ.", "danger");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await apiRequest(`/api/candidates/me/profile-v2/languages/${id}`, { method: "DELETE", session: { accessToken } });
      setConfirmDeleteId(null);
      toast("Đã xóa ngoại ngữ.", "info");
      await onChanged();
    } catch (err) {
      toast(err.message || "Không thể xóa ngoại ngữ.", "danger");
    }
  };

  return (
    <section id="profile-languages" className="scroll-mt-24 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#12263F]">
          <Languages size={15} className="text-[#329DD2]" aria-hidden="true" />
          Ngoại ngữ
        </h3>
        <button type="button" onClick={openAdd} className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-slate-200 px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer">
          <Plus size={12} /> Thêm
        </button>
      </div>
      {formOpen && (
        <form onSubmit={handleSave} onKeyDown={(e) => e.key === "Escape" && setFormOpen(false)} className="mt-3 space-y-2.5 rounded-xl border border-sky-200 bg-sky-50/40 p-3.5">
          <V2ConflictBanner
            message={conflictMsg}
            onReload={async () => {
              setConflictMsg("");
              setFormOpen(false);
              await onChanged();
            }}
          />
          <input type="text" required value={form.language} onChange={(e) => setForm((p) => ({ ...p, language: e.target.value }))} placeholder="Ngôn ngữ * (VD: Tiếng Anh)" className={inputCls} />
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <select value={form.proficiency} onChange={(e) => setForm((p) => ({ ...p, proficiency: e.target.value }))} className={inputCls}>
              {PROFICIENCY_LEVELS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
            </select>
            <input type="text" value={form.certificate} onChange={(e) => setForm((p) => ({ ...p, certificate: e.target.value }))} placeholder="Chứng chỉ (IELTS 7.5)" className={inputCls} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setFormOpen(false)} className="rounded-full border border-slate-200 bg-white px-3.5 py-1 text-xs font-semibold text-slate-700 cursor-pointer">Hủy</button>
            <button type="submit" disabled={saving} className="rounded-full bg-[#329DD2] px-4 py-1 text-xs font-bold text-white cursor-pointer">{saving ? "Đang lưu…" : editingId ? "Cập nhật" : "Lưu"}</button>
          </div>
        </form>
      )}
      {items.length === 0 ? (
        <p className="mt-3 text-xs text-slate-600">Chưa có ngoại ngữ.</p>
      ) : (
        <ul className="mt-3 divide-y divide-slate-100 text-xs">
          {items.map((l) => (
            <li key={l.id} className="flex items-center justify-between gap-2 py-2.5">
              <div className="min-w-0">
                <p className="font-bold text-slate-900 [overflow-wrap:anywhere]">{l.language}</p>
                <p className="text-slate-600">
                  {[PROFICIENCY_LEVELS.find((p) => p.value === l.proficiency)?.label || l.proficiency, l.certificate].filter(Boolean).join(" · ")}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button type="button" onClick={() => openEdit(l)} aria-label="Sửa ngoại ngữ" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"><Pencil size={13} /></button>
                {confirmDeleteId === l.id ? (
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => handleDelete(l.id)} className="rounded-lg bg-red-600 px-2 py-0.5 text-[11px] font-bold text-white cursor-pointer">Xóa</button>
                    <button type="button" onClick={() => setConfirmDeleteId(null)} className="rounded-lg border border-slate-200 px-2 py-0.5 text-[11px] text-slate-600 cursor-pointer">Hủy</button>
                  </div>
                ) : (
                  <button type="button" onClick={() => setConfirmDeleteId(l.id)} aria-label="Xóa ngoại ngữ" className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 cursor-pointer"><Trash2 size={13} /></button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
