"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Save, Send, ShieldAlert, ShieldCheck, X } from "lucide-react";
import { Alert, Button, Card, CardHeader, Input, PageHeader, Select, Textarea, SkillChip } from "@/components/ui";
import { RiskBadge } from "@/components/job-parts";
import { useStore, createJob, toast } from "@/lib/store";
import { useSession, useMyCompany } from "@/lib/hooks";
import { analyzeRisk } from "@/lib/risk";
import { LEVELS, WORK_TYPES, EDUCATION } from "@/lib/format";

export default function NewJob() {
  const router = useRouter();
  const session = useSession();
  const company = useMyCompany();
  const dict = useStore((s) => s.skills);
  const [f, setF] = useState({ title: "", level: "INTERN", workType: "INTERNSHIP", location: "TP. Hồ Chí Minh", salaryMin: "", salaryMax: "", salaryNegotiable: false, minEducation: "COLLEGE", description: "", requirements: "", benefits: "", sourceUrl: "", expiresAt: "" });
  const [skills, setSkills] = useState([]);
  const [pick, setPick] = useState("");
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const risk = useMemo(() => analyzeRisk({ ...f, salaryMin: Number(f.salaryMin) || null, salaryMax: Number(f.salaryMax) || null, company }), [f, company]);

  const build = () => ({
    companyId: company.id, postedBy: session.id, title: f.title.trim(), level: f.level, workType: f.workType, location: f.location,
    salaryMin: f.salaryNegotiable ? null : Number(f.salaryMin) || null, salaryMax: f.salaryNegotiable ? null : Number(f.salaryMax) || null, salaryNegotiable: f.salaryNegotiable,
    minEducation: f.minEducation, minExperienceMonths: 0, sourceUrl: f.sourceUrl, expiresAt: f.expiresAt || null,
    description: f.description, requirements: f.requirements.split("\n").map((x) => x.trim()).filter(Boolean), benefits: f.benefits.split("\n").map((x) => x.trim()).filter(Boolean),
    skills,
  });
  const submit = (publish) => {
    if (!f.title.trim() || !f.description.trim()) return toast("Cần nhập tiêu đề và mô tả công việc.", "warning");
    if (publish && skills.length === 0) return toast("Hãy thêm ít nhất 1 kỹ năng yêu cầu để Matching hoạt động.", "warning");
    createJob({ ...build(), requirementsText: f.requirements }, publish);
    router.push("/recruiter/jobs");
  };
  const addSkill = () => { const id = Number(pick); if (id && !skills.some((s) => s.skillId === id)) setSkills([...skills, { skillId: id, isRequired: true, weight: 3 }]); setPick(""); };

  return (
    <>
      <PageHeader eyebrow="Tuyển dụng" title="Đăng tin tuyển dụng" description="Tin sẽ được Quản trị viên kiểm duyệt trước khi hiển thị công khai." />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader title="Thông tin chung" />
            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <Input wrapperClassName="sm:col-span-2" label="Tiêu đề" required value={f.title} onChange={set("title")} placeholder="Thực tập sinh Backend Java" />
              <Select label="Cấp bậc" value={f.level} onChange={set("level")}>{["INTERN", "FRESHER", "JUNIOR"].map((k) => <option key={k} value={k}>{LEVELS[k]}</option>)}</Select>
              <Select label="Hình thức" value={f.workType} onChange={set("workType")}>{Object.entries(WORK_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
              <Input label="Địa điểm" value={f.location} onChange={set("location")} />
              <Select label="Học vấn tối thiểu" value={f.minEducation} onChange={set("minEducation")}>{Object.entries(EDUCATION).filter(([k]) => k !== "OTHER").map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
              <Input label="Lương/trợ cấp từ (đ)" type="number" value={f.salaryMin} onChange={set("salaryMin")} disabled={f.salaryNegotiable} />
              <Input label="đến (đ)" type="number" value={f.salaryMax} onChange={set("salaryMax")} disabled={f.salaryNegotiable} />
              <label className="flex items-center gap-2 text-sm text-slate-700 sm:col-span-2"><input type="checkbox" className="size-4 rounded border-slate-300 text-primary-500" checked={f.salaryNegotiable} onChange={(e) => setF({ ...f, salaryNegotiable: e.target.checked })} />Lương thỏa thuận (không công bố khoảng)</label>
              <Input label="Hạn nộp hồ sơ" type="date" value={f.expiresAt} onChange={set("expiresAt")} />
              <Input label="Liên kết nguồn kiểm chứng" value={f.sourceUrl} onChange={set("sourceUrl")} placeholder="https://…" hint="Giúp tăng độ minh bạch của tin." />
            </div>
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
                <select aria-label="Chọn kỹ năng" value={pick} onChange={(e) => setPick(e.target.value)} className="min-w-0 flex-1 rounded-xl border-0 bg-white px-3 py-2.5 text-sm ring-1 ring-inset ring-slate-300">
                  <option value="">— Chọn kỹ năng —</option>{dict.filter((k) => !skills.some((s) => s.skillId === k.id)).map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
                </select>
                <Button onClick={addSkill} disabled={!pick}>Thêm</Button>
              </div>
              <ul className="space-y-2">{skills.map((s) => (
                <li key={s.skillId} className="flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 px-3 py-2 text-sm">
                  <span className="min-w-24 flex-1 font-medium text-slate-800">{dict.find((k) => k.id === s.skillId)?.name}</span>
                  <select aria-label="Bắt buộc hay ưu tiên" className="rounded-lg border-0 bg-white py-1.5 pl-2 pr-7 text-xs ring-1 ring-inset ring-slate-300" value={s.isRequired ? "1" : "0"} onChange={(e) => setSkills(skills.map((x) => (x.skillId === s.skillId ? { ...x, isRequired: e.target.value === "1" } : x)))}><option value="1">Bắt buộc</option><option value="0">Ưu tiên</option></select>
                  <select aria-label="Độ quan trọng" className="rounded-lg border-0 bg-white py-1.5 pl-2 pr-7 text-xs ring-1 ring-inset ring-slate-300" value={s.weight} onChange={(e) => setSkills(skills.map((x) => (x.skillId === s.skillId ? { ...x, weight: Number(e.target.value) } : x)))}>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>Quan trọng {n}/5</option>)}</select>
                  <button aria-label="Xóa" className="rounded-md p-1.5 text-slate-400 hover:bg-danger-50 hover:text-danger-600" onClick={() => setSkills(skills.filter((x) => x.skillId !== s.skillId))}><X className="size-4" /></button>
                </li>))}</ul>
            </div>
          </Card>
        </div>

        <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <Card>
            <CardHeader title="Phân tích rủi ro tự động" action={<RiskBadge level={risk.riskLevel} />} />
            <div className="space-y-3 p-5 text-sm">
              {risk.riskSignals.length === 0 ? <p className="flex items-start gap-2 text-slate-600"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-500" />Chưa phát hiện dấu hiệu cần lưu ý.</p> : (
                <ul className="space-y-2">{risk.riskSignals.map((s) => <li key={s} className="flex items-start gap-2 text-slate-700"><ShieldAlert className="mt-0.5 size-4 shrink-0 text-danger-500" />{s}</li>)}</ul>
              )}
              <p className="rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-500">Hiển thị công khai cho ứng viên cùng lý do. Bổ sung website, địa chỉ, liên kết nguồn và xác minh doanh nghiệp để giảm cảnh báo.</p>
            </div>
          </Card>
          {company?.verificationStatus !== "VERIFIED" && <Alert tone="warning" title="Doanh nghiệp chưa xác minh">Tin vẫn gửi duyệt được nhưng sẽ hiển thị chỉ báo cần xác minh.</Alert>}
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1" icon={Save} onClick={() => submit(false)}>Lưu nháp</Button>
            <Button className="flex-1" icon={Send} onClick={() => submit(true)}>Gửi duyệt</Button>
          </div>
        </div>
      </div>
    </>
  );
}
