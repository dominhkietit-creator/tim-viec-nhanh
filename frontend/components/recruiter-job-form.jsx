"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle, BookOpen, Building2, Calendar, CheckCircle2, Eye, MapPin, Plus,
  RefreshCw, Save, Send, ShieldAlert, ShieldCheck, Sparkles, Trash2, Users, X,
} from "lucide-react";
import {
  Alert, Badge, Button, Card, CardHeader, Input, Modal, PageHeader,
  PortalConfirmModal, PortalEmptyState, ProgressBar, Select, StatusBadge, Textarea,
} from "@/components/portal-ui";
import { RiskBadge } from "@/components/job-parts";
import { useStore, createJob, updateJob, setJobStatus, reopenJob, toast } from "@/lib/store";
import { useSession, useMyCompany } from "@/lib/hooks";
import { analyzeRisk, resolveJobRisk, RISK_ADVISORY_DISCLAIMER } from "@/lib/risk";
import { evaluateJobQuality } from "@/lib/job-quality";
import { JOB_TEMPLATES } from "@/lib/job-templates";
import { EDUCATION, JOB_STATUS, LEVELS, WORK_TYPES, formatDate, formatSalary } from "@/lib/format";
import { apiRequest } from "@/lib/apiClient";

const ALL_LEVEL_KEYS = ["INTERN", "FRESHER", "JUNIOR", "MIDDLE", "SENIOR"];
const EDU_ENTRIES = Object.entries(EDUCATION).filter(([k]) => k !== "OTHER");

const INDUSTRY_SUGGESTIONS = [
  "Công nghệ thông tin / Phần mềm",
  "Dữ liệu & Trí tuệ nhân tạo",
  "Thiết kế UI/UX & Sản phẩm",
  "Marketing & Truyền thông",
  "Tài chính - Kế toán - Ngân hàng",
  "Kinh doanh & Bán hàng",
  "Nhân sự & Hành chính",
  "Kỹ thuật & Sản xuất",
  "Logistics & Chuỗi cung ứng",
  "Giáo dục & Đào tạo",
];

const DEFAULT_TIERS = [
  {
    id: "tier-1",
    level: "INTERN",
    education: "COLLEGE",
    minExperienceMonths: "0",
    salaryMin: "6000000",
    salaryMax: "9000000",
    requirementNote: "Sinh viên năm 3–4, có đồ án môn học liên quan.",
  },
  {
    id: "tier-2",
    level: "FRESHER",
    education: "BACHELOR",
    minExperienceMonths: "0",
    salaryMin: "12000000",
    salaryMax: "16000000",
    requirementNote: "Mới tốt nghiệp Đại học, nắm vững nền tảng chuyên môn.",
  },
];

function defaultDeadline(daysAhead = 30) {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return d.toISOString().slice(0, 10);
}

function initialFormFromJob(job, company) {
  if (!job) {
    return {
      title: "",
      industry: company?.industry || "",
      level: "INTERN",
      workType: "INTERNSHIP",
      location: "TP. Hồ Chí Minh",
      headcount: "1",
      salaryMin: "",
      salaryMax: "",
      salaryNegotiable: false,
      minEducation: "COLLEGE",
      minExperienceMonths: "0",
      description: "",
      requirements: "",
      benefits: "",
      sourceUrl: "",
      expiresAt: defaultDeadline(30),
    };
  }
  return {
    title: job.title || "",
    industry: job.industry || company?.industry || "",
    level: job.level || "INTERN",
    workType: job.workType || "FULL_TIME",
    location: job.location || "",
    headcount: String(job.headcount || 1),
    salaryMin: job.salaryMin ?? "",
    salaryMax: job.salaryMax ?? "",
    salaryNegotiable: !!job.salaryNegotiable,
    minEducation: job.minEducation || "COLLEGE",
    minExperienceMonths: String(job.minExperienceMonths ?? 0),
    description: job.description || "",
    requirements: Array.isArray(job.requirements) ? job.requirements.join("\n") : job.requirements || "",
    benefits: Array.isArray(job.benefits) ? job.benefits.join("\n") : job.benefits || "",
    sourceUrl: job.sourceUrl || "",
    expiresAt: job.expiresAt || "",
  };
}

export function RecruiterJobForm({ mode = "create", initialJob = null }) {
  const router = useRouter();
  const session = useSession();
  const company = useMyCompany();
  const dict = useStore((s) => s.skills);

  const [f, setF] = useState(() => initialFormFromJob(initialJob, company));
  const [useMultiTier, setUseMultiTier] = useState(() =>
    initialJob ? (initialJob.salaryTiers?.length || 0) > 0 : true
  );
  const [tiers, setTiers] = useState(() =>
    initialJob?.salaryTiers?.length
      ? initialJob.salaryTiers.map((t, idx) => ({
          id: t.id || `tier-${idx + 1}`,
          level: t.level || "JUNIOR",
          education: t.education || "BACHELOR",
          minExperienceMonths: String(t.minExperienceMonths ?? 0),
          salaryMin: String(t.salaryMin ?? ""),
          salaryMax: String(t.salaryMax ?? ""),
          requirementNote: t.requirementNote || "",
        }))
      : DEFAULT_TIERS
  );
  const [skills, setSkills] = useState(() =>
    initialJob?.skills?.length
      ? initialJob.skills.map((s) => ({
          skillId: s.skillId,
          isRequired: !!s.isRequired,
          weight: s.weight ?? 3,
        }))
      : []
  );
  const [pick, setPick] = useState("");
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [pendingTemplate, setPendingTemplate] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const [aiResult, setAiResult] = useState(null);
  const [questionsLoading, setQuestionsLoading] = useState(false);
  const [questions, setQuestions] = useState([]);

  const set = (k) => (e) => {
    setF((prev) => ({ ...prev, [k]: e.target.value }));
    setDirty(true);
    if (errors[k]) setErrors((prev) => ({ ...prev, [k]: "" }));
  };

  useEffect(() => {
    if (!dirty) return undefined;
    const onBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const tierSummary = useMemo(() => {
    if (!useMultiTier || tiers.length === 0) return null;
    const mins = tiers.map((t) => Number(t.salaryMin) || 0).filter((n) => n > 0);
    const maxs = tiers.map((t) => Number(t.salaryMax) || 0).filter((n) => n > 0);
    const invalid = tiers.some(
      (t) =>
        Number(t.salaryMin) < 0 ||
        Number(t.salaryMax) < 0 ||
        (Number(t.salaryMax) > 0 && Number(t.salaryMin) > Number(t.salaryMax))
    );
    return {
      min: mins.length ? Math.min(...mins) : null,
      max: maxs.length ? Math.max(...maxs) : null,
      invalid,
    };
  }, [useMultiTier, tiers]);

  const effectiveSalaryMin = f.salaryNegotiable
    ? null
    : useMultiTier && tierSummary?.min
    ? tierSummary.min
    : Number(f.salaryMin) || null;
  const effectiveSalaryMax = f.salaryNegotiable
    ? null
    : useMultiTier && tierSummary?.max
    ? tierSummary.max
    : Number(f.salaryMax) || null;

  const risk = useMemo(
    () =>
      analyzeRisk({
        ...f,
        salaryMin: effectiveSalaryMin,
        salaryMax: effectiveSalaryMax,
        company,
      }),
    [f, effectiveSalaryMin, effectiveSalaryMax, company]
  );

  const addTier = () => {
    setTiers((prev) => [
      ...prev,
      {
        id: `tier-${Date.now()}`,
        level: "JUNIOR",
        education: "BACHELOR",
        minExperienceMonths: "12",
        salaryMin: "16000000",
        salaryMax: "24000000",
        requirementNote: "",
      },
    ]);
  };

  const updateTier = (id, key, val) => {
    setTiers((prev) => prev.map((t) => (t.id === id ? { ...t, [key]: val } : t)));
  };

  const removeTier = (id) => {
    setTiers((prev) => prev.filter((t) => t.id !== id));
  };

  const analyzeWithAi = async () => {
    if (aiLoading) return;
    setAiLoading(true);
    setAiError("");
    try {
      const result = await apiRequest("/api/ai/recruiter/jd/analyze", {
        method: "POST",
        session,
        body: {
          title: f.title,
          level: f.level,
          location: f.location,
          description: f.description,
          requirements: f.requirements,
          benefits: f.benefits,
          workType: f.workType,
          skillIds: skills.map((skill) => skill.skillId),
        },
      });
      setAiResult(result);
    } catch (error) {
      setAiError(error.message || "AI không phản hồi trong thời gian chờ.");
    } finally {
      setAiLoading(false);
    }
  };

  const suggestInterviewQuestions = async () => {
    if (questionsLoading) return;
    setQuestionsLoading(true);
    setAiError("");
    try {
      const result = await apiRequest("/api/ai/recruiter/interview/questions", {
        method: "POST",
        session,
        body: {
          title: f.title,
          level: f.level,
          description: f.description,
          requirements: f.requirements,
          skillIds: skills.map((skill) => skill.skillId),
          questionCount: 6,
        },
      });
      setQuestions(result?.questions || []);
    } catch (error) {
      setAiError(error.message || "Không thể tạo gợi ý câu hỏi.");
    } finally {
      setQuestionsLoading(false);
    }
  };

  const addSkill = () => {
    const id = Number(pick);
    if (id && !skills.some((s) => s.skillId === id)) {
      setSkills([...skills, { skillId: id, isRequired: true, weight: 3 }]);
      if (errors.skills) setErrors((prev) => ({ ...prev, skills: "" }));
    }
    setPick("");
  };

  const validate = (requirePublishFields) => {
    const next = {};
    if (!f.title.trim()) next.title = "Vui lòng nhập tiêu đề công việc.";
    if (!f.location.trim()) next.location = "Vui lòng nhập địa điểm làm việc.";
    if (!f.description.trim()) next.description = "Vui lòng nhập mô tả công việc.";
    if (!f.requirements.trim()) next.requirements = "Vui lòng nhập yêu cầu ứng viên.";
    const hc = Number(f.headcount);
    if (!Number.isFinite(hc) || hc < 1 || hc > 1000) next.headcount = "Số lượng tuyển từ 1 đến 1.000.";
    if (f.sourceUrl.trim() && !/^https?:\/\/.+/i.test(f.sourceUrl.trim())) {
      next.sourceUrl = "Liên kết phải bắt đầu bằng http:// hoặc https://";
    }
    if (!f.salaryNegotiable && !useMultiTier && effectiveSalaryMin && effectiveSalaryMax && effectiveSalaryMin > effectiveSalaryMax) {
      next.salaryMax = "Lương tối đa phải lớn hơn hoặc bằng lương tối thiểu.";
    }
    if (useMultiTier && tierSummary?.invalid) {
      next.tiers = "Kiểm tra lại khung lương các bậc (tối thiểu ≤ tối đa).";
    }
    if (f.expiresAt) {
      const today = new Date().toISOString().slice(0, 10);
      if (f.expiresAt <= today) {
        next.expiresAt = "Hạn ứng tuyển phải sau ngày hôm nay.";
      }
    } else if (requirePublishFields) {
      next.expiresAt = "Vui lòng chọn hạn ứng tuyển trước khi gửi duyệt.";
    }
    if (requirePublishFields && skills.length === 0) {
      next.skills = "Cần ít nhất 1 kỹ năng chuẩn hóa để hệ thống Matching hoạt động.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const buildPayload = () => {
    const normalizedTiers = useMultiTier
      ? tiers.map((t) => ({
          id: t.id,
          level: t.level,
          levelLabel: LEVELS[t.level] || t.level,
          education: t.education,
          educationLabel: EDUCATION[t.education] || t.education,
          minExperienceMonths: Math.max(0, Number(t.minExperienceMonths) || 0),
          salaryMin: Number(t.salaryMin) || 0,
          salaryMax: Number(t.salaryMax) || 0,
          requirementNote: t.requirementNote.trim(),
        }))
      : [];

    return {
      companyId: company?.id,
      postedBy: session?.id,
      expectedVersion: initialJob?.version ?? null,
      title: f.title.trim(),
      industry: f.industry.trim(),
      headcount: Math.max(1, Number(f.headcount) || 1),
      level: f.level,
      workType: f.workType,
      location: f.location.trim(),
      salaryMin: effectiveSalaryMin,
      salaryMax: effectiveSalaryMax,
      salaryNegotiable: f.salaryNegotiable,
      minEducation: f.minEducation,
      minExperienceMonths: Math.max(0, Number(f.minExperienceMonths) || 0),
      sourceUrl: f.sourceUrl.trim(),
      expiresAt: f.expiresAt || null,
      description: f.description.trim(),
      requirements: f.requirements.split("\n").map((x) => x.trim()).filter(Boolean),
      benefits: f.benefits.split("\n").map((x) => x.trim()).filter(Boolean),
      salaryTiers: normalizedTiers,
      skills,
    };
  };

  const handleSubmit = async (action) => {
    // action: "draft" | "publish" | "save" | "resubmit"
    if (saving) return;
    const needsPublish = action === "publish" || action === "resubmit";
    if (!validate(needsPublish)) {
      toast("Vui lòng kiểm tra các trường đang báo lỗi.", "warning");
      return;
    }
    setSaving(true);
    const payload = buildPayload();
    let result;
    if (mode === "create") {
      result = await createJob(payload, action === "publish");
    } else {
      result = await updateJob(initialJob.id, payload);
      if (result.ok && action === "publish" && initialJob.status === "DRAFT") {
        result = await setJobStatus(initialJob.id, "PENDING_REVIEW");
      } else if (result.ok && action === "resubmit" && ["CLOSED", "HIDDEN"].includes(initialJob.status)) {
        result = await reopenJob(initialJob.id, payload.expiresAt);
      }
    }
    setSaving(false);
    if (result?.ok) {
      setDirty(false);
      router.push("/recruiter/jobs");
    }
  };

  const quality = useMemo(
    () => evaluateJobQuality({ ...f, salaryMin: effectiveSalaryMin, salaryMax: effectiveSalaryMax, salaryTiers: useMultiTier ? tiers : [] }, { skills, company, risk }),
    [f, effectiveSalaryMin, effectiveSalaryMax, useMultiTier, tiers, skills, company, risk]
  );

  const applyTemplateNow = (tpl) => {
    setF((prev) => ({
      ...prev,
      title: tpl.title,
      industry: tpl.industry,
      level: tpl.level,
      workType: tpl.workType,
      description: tpl.description,
      requirements: tpl.requirements,
      benefits: tpl.benefits,
    }));
    const matchedSkills = [];
    for (const name of tpl.suggestedSkills || []) {
      const lower = name.toLowerCase();
      const found = dict.find((k) => k.name?.toLowerCase() === lower || k.aliases?.some((a) => String(a).toLowerCase() === lower));
      if (found && !matchedSkills.some((x) => x.skillId === found.id)) {
        matchedSkills.push({ skillId: found.id, isRequired: true, weight: 3 });
      }
    }
    if (matchedSkills.length > 0) setSkills(matchedSkills);
    setDirty(true);
    setPendingTemplate(null);
    setTemplateModalOpen(false);
    toast(`Đã áp dụng mẫu "${tpl.category}". Bạn có thể chỉnh sửa tự do trước khi lưu.`, "info");
  };

  const requestApplyTemplate = (tpl) => {
    const hasContent = Boolean(f.title.trim() || f.description.trim() || f.requirements.trim());
    if (hasContent) setPendingTemplate(tpl);
    else applyTemplateNow(tpl);
  };

  if (!company) {
    return (
      <>
        <PageHeader
          eyebrow="Tuyển dụng"
          title={mode === "create" ? "Đăng tin tuyển dụng" : "Chỉnh sửa tin tuyển dụng"}
          description="Mọi tin tuyển dụng cần gắn với hồ sơ doanh nghiệp hợp lệ để bảo vệ ứng viên và hiển thị minh bạch trạng thái xác minh."
        />
        <PortalEmptyState
          title="Cần hoàn thiện hồ sơ doanh nghiệp trước khi đăng tin"
          description="Bước 1: Điền tên pháp nhân, mã số thuế và địa chỉ trụ sở tại mục Hồ sơ doanh nghiệp. Bước 2: Quay lại trang này để tạo và gửi duyệt tin tuyển dụng mới."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button href="/recruiter/company">Hoàn thiện hồ sơ doanh nghiệp</Button>
              <Button href="/recruiter/jobs" variant="secondary">Quay lại danh sách tin</Button>
            </div>
          }
        />
      </>
    );
  }

  const previewJob = {
    ...buildPayload(),
    status: initialJob?.status || "DRAFT",
    riskLevel: risk.riskLevel,
  };

  return (
    <>
      <PageHeader
        eyebrow="Quản lý tin tuyển dụng"
        title={mode === "create" ? "Đăng tin tuyển dụng mới" : `Chỉnh sửa: ${initialJob?.title || ""}`}
        description={
          mode === "create"
            ? "Điền đầy đủ thông tin vị trí, số lượng, khung lương và kỹ năng để tối ưu hiển thị và AI Matching."
            : `Phiên bản hiện tại v${initialJob?.version || 1} · Mọi thay đổi nội dung sẽ được lưu và tự động kiểm tra rủi ro.`
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" icon={BookOpen} onClick={() => setTemplateModalOpen(true)}>
              Mẫu nội dung
            </Button>
            <Button type="button" variant="secondary" icon={Eye} onClick={() => setPreviewOpen(true)}>
              Xem trước tin
            </Button>
            <Button type="button" variant="ghost" href="/recruiter/jobs">
              Quay lại danh sách
            </Button>
          </div>
        }
      />

      {initialJob?.status === "PUBLISHED" && (
        <Alert tone="warning" className="mb-5" title="Lưu ý khi chỉnh sửa tin đang hiển thị công khai">
          Khi bạn thay đổi nội dung quan trọng (tiêu đề, lương, mô tả, yêu cầu, quyền lợi, kỹ năng, số lượng…), tin sẽ tự động chuyển về trạng thái <strong>Chờ duyệt</strong> để kiểm duyệt lại. Toàn bộ hồ sơ ứng tuyển và mã tin hiện có vẫn được giữ nguyên.
        </Alert>
      )}

      {initialJob?.status === "HIDDEN" && (
        <Alert tone="danger" className="mb-5" title="Tin tuyển dụng đang bị từ chối / ẩn bởi Quản trị viên">
          <p className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>
              <strong>Lý do:</strong>{" "}
              {initialJob.rejectionReason || "Tin có dấu hiệu cần điều chỉnh theo quy định kiểm duyệt."}
              {" "}Hãy cập nhật lại nội dung phù hợp và bấm <strong>Lưu & gửi duyệt lại</strong>.
            </span>
          </p>
        </Alert>
      )}

      <nav
        aria-label="Điều hướng nhanh các mục của biểu mẫu"
        className="mb-5 flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-slate-200/80 bg-white/95 p-1.5 shadow-xs lg:sticky lg:top-[4.5rem] lg:z-10 lg:backdrop-blur-sm"
      >
        {[
          ["job-sec-general", "1. Thông tin chung"],
          ["job-sec-salary", "2. Lương & phúc lợi"],
          ["job-sec-content", "3. Mô tả & yêu cầu"],
          ["job-sec-skills", "4. Kỹ năng"],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })}
            className="shrink-0 rounded-xl px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-primary-600"
          >
            {label}
          </button>
        ))}
        <span className="ml-auto hidden shrink-0 items-center gap-1.5 pr-2 text-xs text-slate-500 sm:inline-flex">
          Hoàn thiện: <strong className="tabular-nums text-primary-700">{quality.score}%</strong>
        </span>
      </nav>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card id="job-sec-general" className="scroll-mt-32">
            <CardHeader title="Thông tin chung" description="Các thông tin cốt lõi hiển thị ở đầu tin tuyển dụng" />
            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <Input
                wrapperClassName="sm:col-span-2"
                label="Tiêu đề công việc"
                required
                value={f.title}
                error={errors.title}
                onChange={set("title")}
                placeholder="Ví dụ: Lập trình viên Backend Java / Spring Boot"
              />
              <div>
                <Input
                  label="Ngành nghề"
                  list="tvn-industry-list"
                  value={f.industry}
                  onChange={set("industry")}
                  placeholder="Ví dụ: Công nghệ thông tin / Phần mềm"
                />
                <datalist id="tvn-industry-list">
                  {INDUSTRY_SUGGESTIONS.map((item) => <option key={item} value={item} />)}
                </datalist>
              </div>
              <Input
                label="Số lượng tuyển"
                type="number"
                required
                min={1}
                max={1000}
                value={f.headcount}
                error={errors.headcount}
                onChange={set("headcount")}
              />
              <Select label="Cấp bậc chính" value={f.level} onChange={set("level")}>
                {ALL_LEVEL_KEYS.map((k) => <option key={k} value={k}>{LEVELS[k]}</option>)}
              </Select>
              <Select label="Hình thức làm việc" value={f.workType} onChange={set("workType")}>
                {Object.entries(WORK_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Select>
              <Input
                label="Địa điểm làm việc"
                required
                value={f.location}
                error={errors.location}
                onChange={set("location")}
                placeholder="TP. Hồ Chí Minh / Hà Nội / Remote"
              />
              <Select label="Học vấn tối thiểu" value={f.minEducation} onChange={set("minEducation")}>
                {EDU_ENTRIES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Select>
              <Input
                label="Kinh nghiệm tối thiểu (tháng)"
                type="number"
                min={0}
                max={600}
                value={f.minExperienceMonths}
                onChange={set("minExperienceMonths")}
              />
              <Input
                label="Hạn ứng tuyển"
                type="date"
                value={f.expiresAt}
                error={errors.expiresAt}
                onChange={set("expiresAt")}
                hint="Phải là ngày trong tương lai"
              />
              {!useMultiTier && (
                <>
                  <Input
                    label="Lương/trợ cấp từ (VND)"
                    type="number"
                    min={0}
                    value={f.salaryMin}
                    onChange={set("salaryMin")}
                    disabled={f.salaryNegotiable}
                  />
                  <Input
                    label="đến (VND)"
                    type="number"
                    min={0}
                    value={f.salaryMax}
                    error={errors.salaryMax}
                    onChange={set("salaryMax")}
                    disabled={f.salaryNegotiable}
                  />
                </>
              )}
              <label className="flex items-center gap-2 text-sm text-slate-700 sm:col-span-2">
                <input
                  type="checkbox"
                  className="size-4 rounded border-slate-300 text-primary-500"
                  checked={f.salaryNegotiable}
                  onChange={(e) => setF({ ...f, salaryNegotiable: e.target.checked })}
                />
                Lương thỏa thuận (không công bố khoảng lương cụ thể)
              </label>
              <Input
                wrapperClassName="sm:col-span-2"
                label="Liên kết nguồn kiểm chứng"
                value={f.sourceUrl}
                error={errors.sourceUrl}
                onChange={set("sourceUrl")}
                placeholder="https://company.vn/careers/..."
                hint="Gắn link trang tuyển dụng chính thức của công ty giúp giảm cảnh báo rủi ro."
              />
            </div>
          </Card>

          <Card id="job-sec-salary" className="scroll-mt-32">
            <CardHeader
              title="Khung lương theo vị trí & trình độ học vấn"
              description="Cho phép 1 JD hiển thị minh bạch nhiều mức lương theo từng bậc năng lực."
              action={
                <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={useMultiTier}
                    onChange={(e) => setUseMultiTier(e.target.checked)}
                    className="size-4 rounded border-slate-300 text-primary-500"
                  />
                  Bật bảng nhiều bậc lương
                </label>
              }
            />
            {useMultiTier && (
              <div className="space-y-4 p-5">
                {(tierSummary?.invalid || errors.tiers) && (
                  <Alert tone="danger" title="Khung lương chưa hợp lệ">
                    {errors.tiers || "Lương tối thiểu của từng bậc phải nhỏ hơn hoặc bằng lương tối đa và không âm."}
                  </Alert>
                )}
                <div className="space-y-3">
                  {tiers.map((tier, idx) => (
                    <div key={tier.id} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-primary-700">
                          Bậc #{idx + 1}
                        </span>
                        {tiers.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeTier(tier.id)}
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-danger-600 hover:bg-danger-50"
                          >
                            <Trash2 className="size-3.5" /> Xóa bậc
                          </button>
                        )}
                      </div>
                      <div className="grid gap-3 sm:grid-cols-3">
                        <Select label="Vị trí / Cấp bậc" value={tier.level} onChange={(e) => updateTier(tier.id, "level", e.target.value)}>
                          {ALL_LEVEL_KEYS.map((k) => <option key={k} value={k}>{LEVELS[k]}</option>)}
                        </Select>
                        <Select label="Trình độ học vấn" value={tier.education} onChange={(e) => updateTier(tier.id, "education", e.target.value)}>
                          {EDU_ENTRIES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                        </Select>
                        <Input label="Kinh nghiệm (tháng)" type="number" min={0} value={tier.minExperienceMonths} onChange={(e) => updateTier(tier.id, "minExperienceMonths", e.target.value)} />
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <Input label="Lương từ (VND)" type="number" min={0} disabled={f.salaryNegotiable} value={tier.salaryMin} onChange={(e) => updateTier(tier.id, "salaryMin", e.target.value)} />
                        <Input label="Lương đến (VND)" type="number" min={0} disabled={f.salaryNegotiable} value={tier.salaryMax} onChange={(e) => updateTier(tier.id, "salaryMax", e.target.value)} />
                      </div>
                      <Input
                        label="Điều kiện cho bậc này"
                        value={tier.requirementNote}
                        onChange={(e) => updateTier(tier.id, "requirementNote", e.target.value)}
                        placeholder="Ví dụ: Có đồ án Web thực tế, biết REST API & MySQL..."
                      />
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Button type="button" variant="secondary" icon={Plus} onClick={addTier}>Thêm bậc lương</Button>
                  {tierSummary?.min && tierSummary?.max && !f.salaryNegotiable && (
                    <span className="text-xs font-semibold text-slate-600">
                      Khoảng lương hiển thị:{" "}
                      <strong className="text-primary-700">
                        {(tierSummary.min / 1_000_000).toFixed(1).replace(/\.0$/, "")} – {(tierSummary.max / 1_000_000).toFixed(1).replace(/\.0$/, "")} triệu/tháng
                      </strong>
                    </span>
                  )}
                </div>
              </div>
            )}
          </Card>

          <Card id="job-sec-content" className="scroll-mt-32">
            <CardHeader title="Nội dung tuyển dụng" description="Mô tả rõ ràng giúp thu hút ứng viên đúng mục tiêu" />
            <div className="space-y-4 p-5">
              <Textarea
                label="Mô tả công việc"
                required
                rows={5}
                value={f.description}
                error={errors.description}
                onChange={set("description")}
                placeholder="Trách nhiệm chính, sản phẩm đang phát triển, quy trình làm việc…"
              />
              <Textarea
                label="Yêu cầu ứng viên (mỗi dòng một ý)"
                required
                rows={5}
                value={f.requirements}
                error={errors.requirements}
                onChange={set("requirements")}
                placeholder="- Nắm vững Java Core, Spring Boot&#10;- Có kiến thức về MySQL và REST API"
              />
              <Textarea
                label="Quyền lợi (mỗi dòng một ý)"
                rows={4}
                value={f.benefits}
                onChange={set("benefits")}
                placeholder="- Lương tháng 13, thưởng hiệu suất&#10;- Bảo hiểm đầy đủ, phụ cấp ăn trưa"
              />
            </div>
          </Card>

          <Card id="job-sec-skills" className="scroll-mt-32">
            <CardHeader title="Kỹ năng yêu cầu" description="Chọn từ từ điển chuẩn để tối ưu độ chính xác AI Matching" />
            <div className="space-y-4 p-5">
              {errors.skills && <Alert tone="warning">{errors.skills}</Alert>}
              <div className="flex gap-2">
                <select
                  aria-label="Chọn kỹ năng"
                  value={pick}
                  onChange={(e) => setPick(e.target.value)}
                  className="min-w-0 flex-1 rounded-xl border-0 bg-white px-3 py-2.5 text-sm ring-1 ring-inset ring-slate-300"
                >
                  <option value="">— Chọn kỹ năng từ từ điển —</option>
                  {dict
                    .filter((k) => !skills.some((s) => s.skillId === k.id))
                    .map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
                </select>
                <Button type="button" onClick={addSkill} disabled={!pick}>Thêm</Button>
              </div>
              {skills.length === 0 ? (
                <p className="text-xs text-slate-500">Chưa chọn kỹ năng nào. Nên thêm tối thiểu 3–5 kỹ năng trọng tâm.</p>
              ) : (
                <ul className="space-y-2">
                  {skills.map((s) => (
                    <li key={s.skillId} className="flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 px-3 py-2 text-sm">
                      <span className="min-w-24 flex-1 font-medium text-slate-800">
                        {dict.find((k) => k.id === s.skillId)?.name || `Skill #${s.skillId}`}
                      </span>
                      <select
                        aria-label="Bắt buộc hay ưu tiên"
                        className="rounded-lg border-0 bg-white py-1.5 pl-2 pr-7 text-xs ring-1 ring-inset ring-slate-300"
                        value={s.isRequired ? "1" : "0"}
                        onChange={(e) =>
                          setSkills(skills.map((x) => (x.skillId === s.skillId ? { ...x, isRequired: e.target.value === "1" } : x)))
                        }
                      >
                        <option value="1">Bắt buộc</option>
                        <option value="0">Ưu tiên</option>
                      </select>
                      <select
                        aria-label="Độ quan trọng"
                        className="rounded-lg border-0 bg-white py-1.5 pl-2 pr-7 text-xs ring-1 ring-inset ring-slate-300"
                        value={s.weight}
                        onChange={(e) =>
                          setSkills(skills.map((x) => (x.skillId === s.skillId ? { ...x, weight: Number(e.target.value) } : x)))
                        }
                      >
                        {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>Quan trọng {n}/5</option>)}
                      </select>
                      <button
                        type="button"
                        aria-label="Xóa kỹ năng"
                        className="rounded-md p-1.5 text-slate-400 hover:bg-danger-50 hover:text-danger-600"
                        onClick={() => setSkills(skills.filter((x) => x.skillId !== s.skillId))}
                      >
                        <X className="size-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>
        </div>

        <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          {mode === "edit" && initialJob && (
            <Card className="p-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">Trạng thái hiện tại</span>
                <StatusBadge map={JOB_STATUS} value={initialJob.status} />
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Phiên bản JD: <strong>v{initialJob.version}</strong> · Hạn nộp:{" "}
                <strong>{f.expiresAt ? formatDate(f.expiresAt) : "Chưa đặt"}</strong>
              </p>
            </Card>
          )}

          <Card>
            <CardHeader
              title="AI Recruitment Assistant"
              description="Phân tích dữ liệu JD hiện tại; kết quả hỗ trợ quyết định, không tự sửa hoặc gửi duyệt"
              action={<Sparkles className="size-4 text-primary-500" aria-hidden="true" />}
            />
            <div className="space-y-3 p-5">
              {aiError && <Alert tone="danger" title="Không thể hoàn tất phân tích">{aiError}</Alert>}
              <Button
                type="button"
                variant="soft"
                className="w-full"
                icon={Sparkles}
                disabled={aiLoading}
                onClick={analyzeWithAi}
              >
                {aiLoading ? "Đang phân tích…" : "Phân tích JD bằng AI"}
              </Button>
              {aiResult && (
                <div className="space-y-3 text-sm">
                  <div className="flex flex-wrap gap-2">
                    <Badge tone={aiResult.aiGenerated ? "primary" : "neutral"}>
                      Engine: {aiResult.engine}
                    </Badge>
                    <Badge tone="neutral">{aiResult.extractedSkills?.length || 0} kỹ năng trích xuất</Badge>
                  </div>
                  <p className="rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
                    {aiResult.summary}
                  </p>
                  {aiResult.extractedSkills?.length > 0 && (
                    <div>
                      <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Kỹ năng trích xuất</p>
                      <div className="flex flex-wrap gap-1.5">
                        {aiResult.extractedSkills.map((skill) => (
                          <Badge key={skill.id} tone={skill.required ? "primary" : "neutral"}>{skill.name}</Badge>
                        ))}
                      </div>
                    </div>
                  )}
                  {aiResult.suggestions?.length > 0 && (
                    <div>
                      <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Gợi ý cải thiện</p>
                      <ul className="space-y-1.5 text-slate-700">
                        {aiResult.suggestions.map((suggestion) => (
                          <li key={suggestion} className="flex gap-2"><span className="text-primary-500">•</span><span>{suggestion}</span></li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {aiResult.riskWarnings?.length > 0 && (
                    <div>
                      <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Cảnh báo nội dung</p>
                      <ul className="space-y-1.5 text-slate-700">
                        {aiResult.riskWarnings.map((warning) => (
                          <li key={warning} className="flex gap-2"><ShieldAlert className="mt-0.5 size-3.5 shrink-0 text-amber-600" aria-hidden="true" /><span>{warning}</span></li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
              <Button
                type="button"
                variant="secondary"
                className="w-full"
                disabled={questionsLoading}
                onClick={suggestInterviewQuestions}
              >
                {questionsLoading ? "Đang tạo câu hỏi…" : "Gợi ý câu hỏi phỏng vấn"}
              </Button>
              {questions.length > 0 && (
                <ol className="list-decimal space-y-2 pl-5 text-xs leading-relaxed text-slate-700">
                  {questions.map((question) => <li key={question.text}>{question.text}</li>)}
                </ol>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Độ hoàn thiện nội dung"
              description="Đánh giá theo quy tắc (Rule-based — độc lập với AI & Rủi ro)"
              action={<Badge tone={quality.score >= 80 ? "success" : quality.score >= 50 ? "warning" : "danger"}>{quality.score}%</Badge>}
            />
            <div className="space-y-3 p-5 text-xs">
              <ProgressBar
                value={quality.score}
                max={100}
                tone={quality.score >= 80 ? "primary" : "danger"}
                label={`Hoàn thiện ${quality.completedCount}/${quality.totalCriteria} tiêu chí`}
              />
              {quality.suggestions.length > 0 ? (
                <ul className="space-y-1.5 text-slate-600">
                  {quality.suggestions.map((s) => (
                    <li key={s.key} className="rounded-lg bg-slate-50 p-2">
                      <p className="font-semibold text-slate-800">{s.label}</p>
                      <p className="mt-0.5 text-slate-500">{s.tip}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="flex items-center gap-1.5 font-medium text-emerald-700">
                  <CheckCircle2 className="size-4" aria-hidden="true" /> Nội dung tin đã đạt chuẩn hoàn thiện tốt!
                </p>
              )}
              {dirty && <p className="text-[11px] font-medium text-amber-700">• Có thay đổi chưa lưu</p>}
            </div>
          </Card>

          <Card>
            {(() => {
              const savedRisk = initialJob?.id ? resolveJobRisk(initialJob) : { source: "UNAVAILABLE" };
              const hasOfficial = savedRisk.source === "BACKEND";
              const displayLevel = hasOfficial ? savedRisk.level : risk.riskLevel;
              const displaySignals = hasOfficial ? savedRisk.signals : risk.riskSignals;
              return (
                <>
                  <CardHeader
                    title="Kiểm tra chất lượng & minh bạch tin đăng"
                    subtitle={
                      hasOfficial
                        ? "Đánh giá chính thức từ hệ thống (cập nhật lại khi bạn lưu thay đổi)"
                        : "Kiểm tra sơ bộ trên trình duyệt — chưa phải kết quả kiểm duyệt chính thức"
                    }
                    action={<RiskBadge level={displayLevel} />}
                  />
                  <div className="space-y-3 p-5 text-sm">
                    {displaySignals.length === 0 ? (
                      <p className="flex items-start gap-2 text-slate-600">
                        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-500" aria-hidden="true" />
                        Chưa phát hiện dấu hiệu cần làm rõ thêm.
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {displaySignals.map((sig) => (
                          <li key={sig} className="flex items-start gap-2 text-slate-700">
                            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
                            <span>{sig}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                    <p className="rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-500">
                      {hasOfficial
                        ? RISK_ADVISORY_DISCLAIMER
                        : "Kiểm tra sơ bộ giúp bạn bổ sung đầy đủ thông tin doanh nghiệp và mô tả công việc minh bạch hơn trước khi gửi duyệt."}
                    </p>
                  </div>
                </>
              );
            })()}
          </Card>

          {company?.verificationStatus !== "VERIFIED" && (
            <Alert tone="warning" title="Doanh nghiệp chưa xác minh">
              Tin vẫn gửi duyệt được nhưng sẽ hiển thị chỉ báo cần xác minh với ứng viên.
            </Alert>
          )}

          <Card className="space-y-2.5 p-4">
            <Button type="button" variant="soft" className="w-full" icon={Eye} onClick={() => setPreviewOpen(true)}>
              Xem trước tin tuyển dụng
            </Button>
            {mode === "create" ? (
              <div className="flex gap-2">
                <Button type="button" variant="secondary" className="flex-1" icon={Save} disabled={saving} onClick={() => handleSubmit("draft")}>
                  {saving ? "Đang lưu…" : "Lưu nháp"}
                </Button>
                <Button type="button" className="flex-1" icon={Send} disabled={saving} onClick={() => handleSubmit("publish")}>
                  {saving ? "Đang gửi…" : "Gửi duyệt"}
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                <Button type="button" variant="secondary" className="w-full" icon={Save} disabled={saving} onClick={() => handleSubmit("save")}>
                  {saving ? "Đang lưu…" : "Lưu thay đổi"}
                </Button>
                {initialJob?.status === "DRAFT" && (
                  <Button type="button" className="w-full" icon={Send} loading={saving} onClick={() => handleSubmit("publish")}>
                    Lưu & gửi kiểm duyệt
                  </Button>
                )}
                {["CLOSED", "HIDDEN"].includes(initialJob?.status) && (
                  <Button type="button" className="w-full" icon={RefreshCw} loading={saving} onClick={() => handleSubmit("resubmit")}>
                    Lưu & gửi duyệt lại
                  </Button>
                )}
              </div>
            )}
          </Card>
        </div>
      </div>

      <Modal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title="Xem trước tin tuyển dụng"
        description="Giao diện hiển thị dự kiến khi ứng viên xem chi tiết tin"
        size="lg"
        footer={<Button variant="secondary" onClick={() => setPreviewOpen(false)}>Đóng xem trước</Button>}
      >
        <div className="space-y-5 text-sm">
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{previewJob.title || "(Chưa nhập tiêu đề)"}</h3>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1 font-medium"><Building2 className="size-3.5" /> {company.name}</span>
                  {previewJob.industry && <Badge>{previewJob.industry}</Badge>}
                </p>
              </div>
              <RiskBadge level={risk.riskLevel} />
            </div>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-slate-600">
              <span className="font-semibold text-primary-700">{formatSalary(previewJob)}</span>
              <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" /> {previewJob.location || "Chưa có địa điểm"}</span>
              <span className="inline-flex items-center gap-1"><Users className="size-3.5" /> Tuyển {previewJob.headcount} người</span>
              <span>{LEVELS[previewJob.level]} · {WORK_TYPES[previewJob.workType]}</span>
              {previewJob.expiresAt && (
                <span className="inline-flex items-center gap-1"><Calendar className="size-3.5" /> Hạn nộp: {formatDate(previewJob.expiresAt)}</span>
              )}
            </div>
          </div>

          {previewJob.salaryTiers?.length > 0 && (
            <div>
              <h4 className="mb-2 font-semibold text-slate-900">Khung lương theo bậc</h4>
              <div className="grid gap-2 sm:grid-cols-2">
                {previewJob.salaryTiers.map((t, idx) => (
                  <div key={idx} className="rounded-xl border border-slate-200 p-3 text-xs">
                    <p className="font-semibold text-slate-900">{LEVELS[t.level] || t.level} · {EDUCATION[t.education] || t.education}</p>
                    <p className="mt-0.5 font-medium text-primary-700">
                      {previewJob.salaryNegotiable ? "Thỏa thuận" : `${(t.salaryMin / 1_000_000).toFixed(1).replace(/\.0$/, "")} – ${(t.salaryMax / 1_000_000).toFixed(1).replace(/\.0$/, "")} triệu`}
                    </p>
                    {t.requirementNote && <p className="mt-1 text-slate-500">{t.requirementNote}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {skills.length > 0 && (
            <div>
              <h4 className="mb-2 font-semibold text-slate-900">Kỹ năng yêu cầu</h4>
              <div className="flex flex-wrap gap-1.5">
                {skills.map((s) => (
                  <Badge key={s.skillId} tone={s.isRequired ? "primary" : "neutral"}>
                    {dict.find((k) => k.id === s.skillId)?.name || `#${s.skillId}`} {s.isRequired ? "(Bắt buộc)" : "(Ưu tiên)"}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          <div>
            <h4 className="font-semibold text-slate-900">Mô tả công việc</h4>
            <p className="mt-1 whitespace-pre-line leading-relaxed text-slate-600">{previewJob.description || "Chưa nhập mô tả."}</p>
          </div>

          {previewJob.requirements?.length > 0 && (
            <div>
              <h4 className="font-semibold text-slate-900">Yêu cầu ứng viên</h4>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-slate-600">
                {previewJob.requirements.map((line, i) => <li key={i}>{line}</li>)}
              </ul>
            </div>
          )}

          {previewJob.benefits?.length > 0 && (
            <div>
              <h4 className="font-semibold text-slate-900">Quyền lợi</h4>
              <ul className="mt-1 space-y-1 text-slate-600">
                {previewJob.benefits.map((line, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" aria-hidden="true" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </Modal>

      <Modal
        open={templateModalOpen}
        onClose={() => setTemplateModalOpen(false)}
        title="Thư viện mẫu nội dung tuyển dụng"
        description="Các mẫu soạn sẵn theo ngành nghề (không phải nội dung AI; không tự điền mức lương hay thông tin doanh nghiệp)."
        size="lg"
        footer={<Button variant="secondary" onClick={() => setTemplateModalOpen(false)}>Đóng</Button>}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {JOB_TEMPLATES.map((tpl) => (
            <div key={tpl.id} className="flex flex-col justify-between rounded-xl border border-slate-200 p-4 text-sm">
              <div>
                <Badge tone="primary">{tpl.category}</Badge>
                <h4 className="mt-2 font-semibold text-slate-900">{tpl.title}</h4>
                <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-slate-600">{tpl.description}</p>
              </div>
              <div className="mt-3 flex justify-end border-t border-slate-100 pt-3">
                <Button size="sm" variant="secondary" onClick={() => requestApplyTemplate(tpl)}>
                  Áp dụng mẫu
                </Button>
              </div>
            </div>
          ))}
        </div>
      </Modal>

      <PortalConfirmModal
        open={!!pendingTemplate}
        onClose={() => setPendingTemplate(null)}
        onConfirm={() => pendingTemplate && applyTemplateNow(pendingTemplate)}
        tone="primary"
        title="Ghi đè nội dung đang nhập?"
        confirmLabel="Áp dụng mẫu"
        description={
          pendingTemplate
            ? `Áp dụng mẫu "${pendingTemplate.category}" sẽ thay thế tiêu đề, mô tả, yêu cầu và quyền lợi hiện tại (mức lương và hạn nộp giữ nguyên).`
            : ""
        }
      />
    </>
  );
}
