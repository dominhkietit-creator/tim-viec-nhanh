"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Plus, Trash2, Save, Sparkles, Download, Lock, Crown, Wand2 } from "lucide-react";
import { Alert, Badge, Button, Card, CardHeader, Input, PageHeader, Select, Textarea, ProBadge } from "@/components/ui";
import { CvPreview } from "@/components/cv-preview";
import { useStore, createCv, saveCv, requestCvFeedback, exportCvPdf } from "@/lib/store";
import { useSession, useIsPro, useMyProfile } from "@/lib/hooks";
import { PROFICIENCY, cx } from "@/lib/format";

const blank = (session, profile) => ({
  personal: { fullName: session.fullName, title: profile?.desiredPosition || "", email: session.email, phone: session.phone || "", address: profile?.desiredLocation || "", summary: "" },
  education: [{ school: profile?.university || "", major: profile?.major || "", period: "", detail: "" }],
  experience: [], projects: [], certificates: [], skills: [],
});

function Repeater({ title, items, onChange, fields, empty }) {
  const add = () => onChange([...items, Object.fromEntries(fields.map((f) => [f.key, ""]))]);
  const upd = (i, k, v) => onChange(items.map((it, idx) => (idx === i ? { ...it, [k]: v } : it)));
  return (
    <Card>
      <CardHeader title={title} action={<Button size="sm" variant="soft" icon={Plus} onClick={add}>Thêm</Button>} />
      <div className="space-y-4 p-5">
        {items.length === 0 && <p className="text-sm text-slate-500">{empty}</p>}
        {items.map((it, i) => (
          <div key={i} className="rounded-xl bg-slate-50 p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              {fields.map((f) => f.area
                ? <Textarea key={f.key} wrapperClassName="sm:col-span-2" label={f.label} rows={2} value={it[f.key] || ""} onChange={(e) => upd(i, f.key, e.target.value)} />
                : <Input key={f.key} label={f.label} value={it[f.key] || ""} onChange={(e) => upd(i, f.key, e.target.value)} />)}
            </div>
            <button className="mt-2 inline-flex items-center gap-1 text-xs text-danger-600 hover:underline" onClick={() => onChange(items.filter((_, idx) => idx !== i))}><Trash2 className="size-3.5" />Xóa mục này</button>
          </div>
        ))}
      </div>
    </Card>
  );
}

export function CvEditor({ cvId }) {
  const router = useRouter();
  const session = useSession();
  const profile = useMyProfile();
  const isPro = useIsPro();
  const templates = useStore((s) => s.templates);
  const dict = useStore((s) => s.skills);
  const existing = useStore((s) => (cvId ? s.cvs.find((c) => c.id === cvId) : undefined));

  const [title, setTitle] = useState(existing?.title || "CV mới");
  const [templateId, setTemplateId] = useState(existing?.templateId || 1);
  const [content, setContent] = useState(() => existing?.structuredContent || blank(session, profile));
  const [newSkill, setNewSkill] = useState("");
  const [busy, setBusy] = useState(false);

  const tpl = templates.find((t) => t.id === templateId);
  const locked = !!tpl?.isPremium && !isPro;
  const setP = (k) => (e) => setContent({ ...content, personal: { ...content.personal, [k]: e.target.value } });

  const stats = useMemo(() => ({ projects: content.projects.length, months: existing?.totalExperienceMonths ?? 0 }), [content.projects, existing]);

  const addSkill = () => {
    const id = Number(newSkill);
    if (!id || content.skills.some((s) => s.skillId === id)) return;
    setContent({ ...content, skills: [...content.skills, { skillId: id, proficiency: "BEGINNER", years: 0.5 }] });
    setNewSkill("");
  };

  if (cvId && !existing) return <Alert tone="warning" title="Không tìm thấy CV"><Link href="/candidate/cvs" className="underline">Quay lại danh sách CV</Link></Alert>;
  if (existing && existing.candidateId !== session.id) return null;

  const save = () => {
    if (locked) return;
    const patch = { title, templateId, structuredContent: content, projectCount: content.projects.length, totalExperienceMonths: existing?.totalExperienceMonths ?? 0 };
    if (existing) saveCv(existing.id, patch);
    else {
      const id = createCv({ candidateId: session.id, sourceType: "BUILDER", aiOverallFeedback: null, ...patch });
      router.replace(`/candidate/cvs/${id}`);
    }
  };
  const ai = () => {
    if (!existing) return;
    setBusy(true);
    setTimeout(() => { saveCv(existing.id, { structuredContent: content, title, templateId }); requestCvFeedback(existing.id, session.id); setBusy(false); }, 700);
  };

  return (
    <>
      <PageHeader eyebrow={existing ? `Phiên bản hiện tại: v${existing.version}` : "CV Builder"} title={existing ? "Chỉnh sửa CV" : "Tạo CV mới"}
        description="Mỗi lần lưu sẽ tăng phiên bản CV và vô hiệu hóa cache Matching cũ."
        actions={<>
          {existing && <Button variant="secondary" icon={Download} onClick={() => (locked ? null : exportCvPdf(existing.id))} disabled={locked}>Xuất PDF</Button>}
          <Button icon={Save} onClick={save} disabled={locked}>{existing ? "Lưu thay đổi" : "Tạo CV"}</Button>
        </>} />

      {locked && (
        <Alert tone="warning" className="mb-6" title="Mẫu Premium chỉ dành cho gói Pro" action={<Button size="sm" href="/candidate/subscription" icon={Crown}>Nâng cấp</Button>}>
          Bạn vẫn xem trước được mẫu này nhưng không thể lưu hoặc xuất CV bằng mẫu Premium. Hãy chọn mẫu miễn phí hoặc nâng cấp Pro.
        </Alert>
      )}

      <div className="grid gap-6 xl:grid-cols-5">
        <div className="space-y-6 xl:col-span-3">
          <Card>
            <CardHeader title="Tên CV & mẫu" />
            <div className="space-y-4 p-5">
              <Input label="Tên gọi CV" value={title} onChange={(e) => setTitle(e.target.value)} />
              <fieldset>
                <legend className="mb-2 text-sm font-medium text-slate-700">Mẫu CV</legend>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {templates.filter((t) => t.isActive).map((t) => (
                    <button key={t.id} type="button" onClick={() => setTemplateId(t.id)} aria-pressed={templateId === t.id}
                      className={cx("relative rounded-xl p-3 text-left ring-1 ring-inset transition", templateId === t.id ? "bg-primary-50 ring-2 ring-primary-500" : "bg-white ring-slate-200 hover:bg-slate-50")}>
                      <span className="mb-2 block h-12 rounded-md" style={{ background: `linear-gradient(135deg, ${t.layoutConfig.accent}, ${t.layoutConfig.accent}55)` }} />
                      <span className="block text-xs font-medium text-slate-800">{t.name}</span>
                      <span className="mt-1 block">{t.isPremium ? <ProBadge /> : <Badge>Miễn phí</Badge>}</span>
                      {t.isPremium && !isPro && <Lock className="absolute right-2 top-2 size-3.5 text-slate-400" aria-label="Cần gói Pro" />}
                    </button>
                  ))}
                </div>
              </fieldset>
            </div>
          </Card>

          <Card>
            <CardHeader title="Thông tin cá nhân" />
            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <Input label="Họ và tên" value={content.personal.fullName} onChange={setP("fullName")} />
              <Input label="Vị trí ứng tuyển" value={content.personal.title} onChange={setP("title")} />
              <Input label="Email" value={content.personal.email} onChange={setP("email")} />
              <Input label="Điện thoại" value={content.personal.phone} onChange={setP("phone")} />
              <Input wrapperClassName="sm:col-span-2" label="Địa chỉ" value={content.personal.address} onChange={setP("address")} />
              <Textarea wrapperClassName="sm:col-span-2" label="Mục tiêu nghề nghiệp" rows={3} value={content.personal.summary} onChange={setP("summary")} hint="Nên gọn 2–3 câu và dùng từ khóa của vị trí mục tiêu." />
            </div>
          </Card>

          <Repeater title="Học vấn" items={content.education} onChange={(v) => setContent({ ...content, education: v })} empty="Chưa có mục học vấn."
            fields={[{ key: "school", label: "Trường" }, { key: "major", label: "Chuyên ngành" }, { key: "period", label: "Thời gian" }, { key: "detail", label: "Ghi chú (GPA…)" }]} />
          <Repeater title="Kinh nghiệm" items={content.experience} onChange={(v) => setContent({ ...content, experience: v })} empty="Chưa có kinh nghiệm – thực tập sinh có thể ghi hoạt động CLB, freelance."
            fields={[{ key: "company", label: "Đơn vị" }, { key: "role", label: "Vai trò" }, { key: "period", label: "Thời gian" }, { key: "detail", label: "Mô tả & kết quả", area: true }]} />
          <Repeater title="Dự án" items={content.projects} onChange={(v) => setContent({ ...content, projects: v })} empty="Thêm đồ án/dự án cá nhân để tăng điểm Dự án/Kinh nghiệm (25%)."
            fields={[{ key: "name", label: "Tên dự án" }, { key: "tech", label: "Công nghệ" }, { key: "detail", label: "Mô tả & kết quả", area: true }]} />
          <Repeater title="Chứng chỉ" items={content.certificates} onChange={(v) => setContent({ ...content, certificates: v })} empty="Chưa có chứng chỉ."
            fields={[{ key: "name", label: "Tên chứng chỉ" }, { key: "year", label: "Năm" }]} />

          <Card>
            <CardHeader title="Kỹ năng chuẩn hóa" description="Chọn từ danh mục chung để Matching chính xác (trọng số Kỹ năng 40%)" />
            <div className="space-y-4 p-5">
              <div className="flex gap-2">
                <select aria-label="Chọn kỹ năng" className="min-w-0 flex-1 rounded-xl border-0 bg-white px-3 py-2.5 text-sm ring-1 ring-inset ring-slate-300" value={newSkill} onChange={(e) => setNewSkill(e.target.value)}>
                  <option value="">— Chọn kỹ năng để thêm —</option>
                  {dict.filter((k) => !content.skills.some((s) => s.skillId === k.id)).map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
                </select>
                <Button icon={Plus} onClick={addSkill} disabled={!newSkill}>Thêm</Button>
              </div>
              {content.skills.length === 0 && <p className="text-sm text-slate-500">Chưa có kỹ năng nào.</p>}
              <ul className="space-y-2">
                {content.skills.map((s) => (
                  <li key={s.skillId} className="flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 px-3 py-2">
                    <span className="min-w-28 flex-1 text-sm font-medium text-slate-800">{dict.find((k) => k.id === s.skillId)?.name}</span>
                    <select aria-label="Mức độ thành thạo" className="rounded-lg border-0 bg-white py-1.5 pl-2 pr-7 text-xs ring-1 ring-inset ring-slate-300" value={s.proficiency}
                      onChange={(e) => setContent({ ...content, skills: content.skills.map((x) => (x.skillId === s.skillId ? { ...x, proficiency: e.target.value } : x)) })}>
                      {Object.entries(PROFICIENCY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                    <button aria-label="Xóa kỹ năng" className="rounded-md p-1.5 text-slate-400 hover:bg-danger-50 hover:text-danger-600" onClick={() => setContent({ ...content, skills: content.skills.filter((x) => x.skillId !== s.skillId) })}><Trash2 className="size-4" /></button>
                  </li>
                ))}
              </ul>
            </div>
          </Card>
        </div>

        <div className="xl:col-span-2">
          <div className="space-y-4 xl:sticky xl:top-24">
            <Card>
              <CardHeader title="Góp ý từ AI" action={<Button size="sm" variant="soft" icon={Wand2} onClick={ai} disabled={!existing || busy}>{busy ? "Đang phân tích…" : "Nhờ AI góp ý"}</Button>} />
              <div className="p-5 text-sm leading-relaxed text-slate-700">
                {!existing && <p className="text-slate-500">Hãy lưu CV trước để nhờ AI góp ý.</p>}
                {existing && (existing.aiOverallFeedback ? <p><Sparkles className="mr-1 inline size-4 text-primary-500" />{existing.aiOverallFeedback}</p> : <p className="text-slate-500">Chưa có góp ý. AI chỉ đề xuất — nội dung CV không tự thay đổi nếu bạn chưa xác nhận.</p>)}
              </div>
            </Card>
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Xem trước · {tpl?.name}</p>
              <CvPreview content={content} template={tpl} />
              <p className="mt-2 text-xs text-slate-400">{stats.projects} dự án · cột <code>version</code> tăng +1 mỗi lần lưu</p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
