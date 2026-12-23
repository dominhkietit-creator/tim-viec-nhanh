"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Plus, Save, Send, ShieldAlert, ShieldCheck, Trash2, X } from "lucide-react";
import { Alert, Button, Card, CardHeader, Input, PageHeader, Select, Textarea } from "@/components/ui";
import { RiskBadge } from "@/components/job-parts";
import { useStore, createJob, toast } from "@/lib/store";
import { useSession, useMyCompany } from "@/lib/hooks";
import { analyzeRisk } from "@/lib/risk";
import { LEVELS, WORK_TYPES, EDUCATION } from "@/lib/format";

const ALL_LEVEL_KEYS = ["INTERN", "FRESHER", "JUNIOR", "MIDDLE", "SENIOR"];
const EDU_ENTRIES = Object.entries(EDUCATION).filter(([k]) => k !== "OTHER");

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

export default function NewJob() {
  const router = useRouter();
  const session = useSession();
  const company = useMyCompany();
  const dict = useStore((s) => s.skills);
  const [f, setF] = useState({
    title: "",
    level: "INTERN",
    workType: "INTERNSHIP",
    location: "TP. Hồ Chí Minh",
    salaryMin: "",
    salaryMax: "",
    salaryNegotiable: false,
    minEducation: "COLLEGE",
    description: "",
    requirements: "",
    benefits: "",
    sourceUrl: "",
    expiresAt: "",
  });
  const [useMultiTier, setUseMultiTier] = useState(true);
  const [tiers, setTiers] = useState(DEFAULT_TIERS);
  const [skills, setSkills] = useState([]);
  const [pick, setPick] = useState("");
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const tierSummary = useMemo(() => {
    if (!useMultiTier || tiers.length === 0) return null;
    const mins = tiers.map((t) => Number(t.salaryMin) || 0).filter((n) => n > 0);
    const maxs = tiers.map((t) => Number(t.salaryMax) || 0).filter((n) => n > 0);
    const invalid = tiers.some(
      (t) => Number(t.salaryMin) < 0 || Number(t.salaryMax) < 0 || (Number(t.salaryMax) > 0 && Number(t.salaryMin) > Number(t.salaryMax))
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

  const build = () => {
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
      companyId: company.id,
      postedBy: session.id,
      title: f.title.trim(),
      level: f.level,
      workType: f.workType,
      location: f.location,
      salaryMin: effectiveSalaryMin,
      salaryMax: effectiveSalaryMax,
      salaryNegotiable: f.salaryNegotiable,
      minEducation: f.minEducation,
      minExperienceMonths: 0,
      sourceUrl: f.sourceUrl,
      expiresAt: f.expiresAt || null,
      description: f.description,
      requirements: f.requirements.split("\n").map((x) => x.trim()).filter(Boolean),
      benefits: f.benefits.split("\n").map((x) => x.trim()).filter(Boolean),
      salaryTiers: normalizedTiers,
      skills,
    };
  };

  const submit = async (publish) => {
    if (saving) return;
    if (!f.title.trim() || !f.description.trim()) {
      return toast("Cần nhập tiêu đề và mô tả công việc.", "warning");
    }
    if (useMultiTier && tierSummary?.invalid) {
      return toast("Vui lòng kiểm tra lại khung lương các bậc (lương tối thiểu không được lớn hơn lương tối đa).", "warning");
    }
    if (publish && skills.length === 0) {
      return toast("Hãy thêm ít nhất 1 kỹ năng yêu cầu để Matching hoạt động.", "warning");
    }
    setSaving(true);
    const result = await createJob({ ...build(), requirementsText: f.requirements }, publish);
    setSaving(false);
    if (result.ok) router.push("/recruiter/jobs");
  };

  const addSkill = () => {
    const id = Number(pick);
    if (id && !skills.some((s) => s.skillId === id)) {
      setSkills([...skills, { skillId: id, isRequired: true, weight: 3 }]);
    }
    setPick("");
  };

  return (
    <>
      <PageHeader
        eyebrow="Tuyển dụng"
        title="Đăng tin tuyển dụng"
        description="Hỗ trợ cấu hình khung lương theo nhiều bậc vị trí & trình độ học vấn ngay trong cùng 1 JD."
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader title="Thông tin chung" />
            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <Input
                wrapperClassName="sm:col-span-2"
                label="Tiêu đề"
                required
                value={f.title}
                onChange={set("title")}
                placeholder="Lập trình viên Backend Java / Web"
              />
              <Select label="Cấp bậc chính" value={f.level} onChange={set("level")}>
                {ALL_LEVEL_KEYS.map((k) => (
                  <option key={k} value={k}>
                    {LEVELS[k]}
                  </option>
                ))}
              </Select>
              <Select label="Hình thức" value={f.workType} onChange={set("workType")}>
                {Object.entries(WORK_TYPES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </Select>
              <Input label="Địa điểm" value={f.location} onChange={set("location")} />
              <Select label="Học vấn tối thiểu" value={f.minEducation} onChange={set("minEducation")}>
                {EDU_ENTRIES.map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </Select>
              {!useMultiTier && (
                <>
                  <Input
                    label="Lương/trợ cấp từ (đ)"
                    type="number"
                    value={f.salaryMin}
                    onChange={set("salaryMin")}
                    disabled={f.salaryNegotiable}
                  />
                  <Input
                    label="đến (đ)"
                    type="number"
                    value={f.salaryMax}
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
                Lương thỏa thuận (không công bố khoảng)
              </label>
              <Input label="Hạn nộp hồ sơ" type="date" value={f.expiresAt} onChange={set("expiresAt")} />
              <Input
                label="Liên kết nguồn kiểm chứng"
                value={f.sourceUrl}
                onChange={set("sourceUrl")}
                placeholder="https://…"
                hint="Giúp tăng độ minh bạch của tin."
              />
            </div>
          </Card>

          {/* Multi-tier Salary & Education Config */}
          <Card>
            <CardHeader
              title="Khung lương theo vị trí & trình độ học vấn"
              description="Cho phép 1 JD hiển thị minh bạch nhiều mức lương tương ứng từng bậc học vấn & cấp bậc."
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
                {tierSummary?.invalid && (
                  <Alert tone="danger" title="Khung lương chưa hợp lệ">
                    Lương tối thiểu của từng bậc phải nhỏ hơn hoặc bằng lương tối đa và không âm.
                  </Alert>
                )}

                <div className="space-y-3">
                  {tiers.map((tier, idx) => (
                    <div
                      key={tier.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3"
                    >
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
                            <Trash2 className="size-3.5" />
                            Xóa bậc
                          </button>
                        )}
                      </div>

                      <div className="grid gap-3 sm:grid-cols-3">
                        <Select
                          label="Vị trí / Cấp bậc"
                          value={tier.level}
                          onChange={(e) => updateTier(tier.id, "level", e.target.value)}
                        >
                          {ALL_LEVEL_KEYS.map((k) => (
                            <option key={k} value={k}>
                              {LEVELS[k]}
                            </option>
                          ))}
                        </Select>

                        <Select
                          label="Trình độ học vấn"
                          value={tier.education}
                          onChange={(e) => updateTier(tier.id, "education", e.target.value)}
                        >
                          {EDU_ENTRIES.map(([k, v]) => (
                            <option key={k} value={k}>
                              {v}
                            </option>
                          ))}
                        </Select>

                        <Input
                          label="Kinh nghiệm tối thiểu (tháng)"
                          type="number"
                          min={0}
                          value={tier.minExperienceMonths}
                          onChange={(e) => updateTier(tier.id, "minExperienceMonths", e.target.value)}
                        />
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <Input
                          label="Lương từ (đ)"
                          type="number"
                          min={0}
                          disabled={f.salaryNegotiable}
                          value={tier.salaryMin}
                          onChange={(e) => updateTier(tier.id, "salaryMin", e.target.value)}
                        />
                        <Input
                          label="Lương đến (đ)"
                          type="number"
                          min={0}
                          disabled={f.salaryNegotiable}
                          value={tier.salaryMax}
                          onChange={(e) => updateTier(tier.id, "salaryMax", e.target.value)}
                        />
                      </div>

                      <Input
                        label="Yêu cầu / điều kiện cho bậc này"
                        value={tier.requirementNote}
                        onChange={(e) => updateTier(tier.id, "requirementNote", e.target.value)}
                        placeholder="Ví dụ: Có đồ án Web thực tế, biết REST API & MySQL..."
                      />
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Button type="button" variant="secondary" icon={Plus} onClick={addTier}>
                    Thêm bậc lương
                  </Button>
                  {tierSummary?.min && tierSummary?.max && !f.salaryNegotiable && (
                    <span className="text-xs font-semibold text-slate-600">
                      Khoảng lương hiển thị chung:{" "}
                      <strong className="text-primary-700">
                        {(tierSummary.min / 1_000_000).toFixed(1).replace(/\.0$/, "")} –{" "}
                        {(tierSummary.max / 1_000_000).toFixed(1).replace(/\.0$/, "")} triệu/tháng
                      </strong>
                    </span>
                  )}
                </div>
              </div>
            )}
          </Card>

          <Card>
            <CardHeader title="Nội dung" />
            <div className="space-y-4 p-5">
              <Textarea label="Mô tả công việc" required rows={4} value={f.description} onChange={set("description")} />
              <Textarea label="Yêu cầu (mỗi dòng một ý)" rows={4} value={f.requirements} onChange={set("requirements")} />
              <Textarea label="Quyền lợi (mỗi dòng một ý)" rows={3} value={f.benefits} onChange={set("benefits")} />
            </div>
          </Card>

          <Card>
            <CardHeader title="Kỹ năng yêu cầu" description="Dùng từ điển kỹ năng chuẩn để Matching chính xác" />
            <div className="space-y-4 p-5">
              <div className="flex gap-2">
                <select
                  aria-label="Chọn kỹ năng"
                  value={pick}
                  onChange={(e) => setPick(e.target.value)}
                  className="min-w-0 flex-1 rounded-xl border-0 bg-white px-3 py-2.5 text-sm ring-1 ring-inset ring-slate-300"
                >
                  <option value="">— Chọn kỹ năng —</option>
                  {dict
                    .filter((k) => !skills.some((s) => s.skillId === k.id))
                    .map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.name}
                      </option>
                    ))}
                </select>
                <Button onClick={addSkill} disabled={!pick}>
                  Thêm
                </Button>
              </div>
              <ul className="space-y-2">
                {skills.map((s) => (
                  <li key={s.skillId} className="flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 px-3 py-2 text-sm">
                    <span className="min-w-24 flex-1 font-medium text-slate-800">
                      {dict.find((k) => k.id === s.skillId)?.name}
                    </span>
                    <select
                      aria-label="Bắt buộc hay ưu tiên"
                      className="rounded-lg border-0 bg-white py-1.5 pl-2 pr-7 text-xs ring-1 ring-inset ring-slate-300"
                      value={s.isRequired ? "1" : "0"}
                      onChange={(e) =>
                        setSkills(
                          skills.map((x) =>
                            x.skillId === s.skillId ? { ...x, isRequired: e.target.value === "1" } : x
                          )
                        )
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
                        setSkills(
                          skills.map((x) =>
                            x.skillId === s.skillId ? { ...x, weight: Number(e.target.value) } : x
                          )
                        )
                      }
                    >
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={n}>
                          Quan trọng {n}/5
                        </option>
                      ))}
                    </select>
                    <button
                      aria-label="Xóa"
                      className="rounded-md p-1.5 text-slate-400 hover:bg-danger-50 hover:text-danger-600"
                      onClick={() => setSkills(skills.filter((x) => x.skillId !== s.skillId))}
                    >
                      <X className="size-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </Card>
        </div>

        <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <Card>
            <CardHeader title="Phân tích rủi ro tự động" action={<RiskBadge level={risk.riskLevel} />} />
            <div className="space-y-3 p-5 text-sm">
              {risk.riskSignals.length === 0 ? (
                <p className="flex items-start gap-2 text-slate-600">
                  <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-500" />
                  Chưa phát hiện dấu hiệu cần lưu ý.
                </p>
              ) : (
                <ul className="space-y-2">
                  {risk.riskSignals.map((s) => (
                    <li key={s} className="flex items-start gap-2 text-slate-700">
                      <ShieldAlert className="mt-0.5 size-4 shrink-0 text-danger-500" />
                      {s}
                    </li>
                  ))}
                </ul>
              )}
              <p className="rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-500">
                Công khai khung lương theo từng bậc vị trí & trình độ học vấn giúp ứng viên đánh giá mức độ phù hợp chính xác hơn.
              </p>
            </div>
          </Card>
          {company?.verificationStatus !== "VERIFIED" && (
            <Alert tone="warning" title="Doanh nghiệp chưa xác minh">
              Tin vẫn gửi duyệt được nhưng sẽ hiển thị chỉ báo cần xác minh.
            </Alert>
          )}
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1" icon={Save} disabled={saving} onClick={() => submit(false)}>
              Lưu nháp
            </Button>
            <Button className="flex-1" icon={Send} disabled={saving} onClick={() => submit(true)}>
              Gửi duyệt
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
