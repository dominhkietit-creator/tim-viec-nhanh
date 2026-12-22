"use client";

import Link from "next/link";
import { useState } from "react";
import { CvPreview } from "./cv-preview";
import { apiRequest } from "@/lib/apiClient";
import { useStore } from "@/lib/store";

const route = "/cv-templates/lap-trinh-vien";
const personalFields = [
  ["fullName", "Họ và tên"], ["title", "Vị trí ứng tuyển"], ["email", "Email", "email"],
  ["phone", "Số điện thoại", "tel"], ["address", "Nơi ở"], ["summary", "Giới thiệu", "textarea"],
];
const sections = [
  { key: "experience", label: "Kinh nghiệm", fields: [["role", "Vị trí"], ["company", "Công ty"], ["period", "Thời gian"], ["detail", "Công việc và kết quả", "textarea"]] },
  { key: "projects", label: "Dự án", fields: [["name", "Tên dự án"], ["tech", "Công nghệ"], ["detail", "Vai trò, cách làm và kết quả", "textarea"]] },
  { key: "education", label: "Học vấn", fields: [["school", "Trường"], ["major", "Chuyên ngành"], ["period", "Thời gian"], ["detail", "Thông tin bổ sung", "textarea"]] },
];
const example = {
  personal: {
    fullName: "Nguyễn Minh An", title: "Lập trình viên Frontend",
    summary: "Xây dựng giao diện web với React và TypeScript. Quan tâm đến khả năng truy cập và hiệu năng trên thiết bị di động.",
  },
  experience: [{ role: "Thực tập sinh Frontend", company: "Nhóm sản phẩm nội bộ", period: "06/2025 – 09/2025", detail: "Xây dựng bộ lọc đơn hàng và thêm trạng thái tải, báo lỗi cho các màn hình gọi API." }],
  projects: [{ name: "Bảng theo dõi công việc", tech: "React, TypeScript, REST API", detail: "Thiết kế luồng kéo thả công việc. Đồng bộ thay đổi với máy chủ và khôi phục vị trí thẻ nếu yêu cầu thất bại." }],
  education: [{ school: "Trường Đại học Kỹ thuật", major: "Công nghệ thông tin", period: "2021 – 2025" }],
  technicalSkills: "React, TypeScript, HTML/CSS, REST API, Git",
};
const empty = { personal: {}, experience: [], projects: [], education: [], technicalSkills: "" };
const input = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2";
const panel = "min-w-0 rounded-xl border border-slate-200 bg-white p-4 md:p-6";

function Field({ field, value, onChange }) {
  const [key, label, type] = field;
  return <label className={`grid gap-1 ${type === "textarea" ? "sm:col-span-2" : ""}`}>
    {label}
    {type === "textarea"
      ? <textarea className={input} rows={3} maxLength={1200} value={value ?? ""} onChange={(event) => onChange(event.target.value)} />
      : <input className={input} type={type || "text"} required={key === "fullName"} maxLength={180} value={value ?? ""} onChange={(event) => onChange(event.target.value)} />}
  </label>;
}

export default function DeveloperCvBuilder({ template }) {
  const session = useStore((state) => state.session);
  const ready = useStore((state) => state.ready);
  const [mode, setMode] = useState("sample");
  const [draft, setDraft] = useState(null);
  const [title, setTitle] = useState("CV Lập trình viên");
  const [saved, setSaved] = useState(null);
  const [dirty, setDirty] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const preview = draft ?? (mode === "sample" ? example : empty);

  function change(update) {
    setDraft(update);
    setDirty(true);
  }

  function begin() {
    setDraft(Object.fromEntries(Object.entries(preview).map(([key, value]) => [
      key, Array.isArray(value) ? value.map((row) => ({ ...row, rowId: crypto.randomUUID() })) : value,
    ])));
  }

  async function save(event) {
    event.preventDefault();
    if (!session?.accessToken || busy || !draft) return;
    setBusy(true);
    setError("");
    try {
      const content = { ...draft, personal: { ...draft.personal, fullName: draft.personal.fullName?.trim() } };
      if (!content.personal.fullName || !title.trim()) throw new Error("Hãy nhập tên CV và họ tên.");
      for (const { key } of sections) {
        content[key] = draft[key].map(({ rowId, ...row }) => row)
          .filter((row) => Object.values(row).some((value) => value.trim()));
      }
      const result = await apiRequest(saved ? `/api/cvs/${saved.id}` : "/api/cvs", {
        session,
        method: saved ? "PUT" : "POST",
        body: {
          title: title.trim(), templateId: template.id, structuredContent: content,
          skills: [], totalExperienceMonths: 0, projectCount: content.projects.length,
          ...(saved && { expectedVersion: saved.version }),
        },
      });
      setSaved(result);
      setDirty(false);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  async function download() {
    if (!saved || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/cvs/${saved.id}/pdf`, {
        headers: { Authorization: `Bearer ${session.accessToken}` },
        cache: "no-store",
      });
      if (!response.ok) throw new Error("Không thể tải PDF. Vui lòng thử lại.");
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = "cv-lap-trinh-vien.pdf";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return <div className="grid items-start gap-6 lg:grid-cols-2">
    <div className={panel}>
      <h2 className="mb-4 text-lg font-semibold">Xem trước CV</h2>
      <CvPreview content={preview} template={template} />
    </div>
    <div className={panel}>
      {!draft ? <div className="grid gap-4">
        <fieldset className="grid gap-3">
          <legend className="mb-3 text-lg font-semibold">Chọn cách bắt đầu</legend>
          <label className="flex items-center gap-3"><input type="radio" name="startMode" checked={mode === "sample"} onChange={() => setMode("sample")} />Dùng nội dung mẫu</label>
          <label className="flex items-center gap-3"><input type="radio" name="startMode" checked={mode === "blank"} onChange={() => setMode("blank")} />Tạo CV trống</label>
        </fieldset>
        {mode === "sample" && <p className="text-sm">Hãy thay nội dung minh họa bằng thông tin và kinh nghiệm của bạn trước khi lưu.</p>}
        {ready && (session?.role === "CANDIDATE"
          ? <button className="tvn-primary" type="button" onClick={begin}>Chỉnh sửa CV</button>
          : <Link className="tvn-primary" href={`/login?next=${encodeURIComponent(route)}`}>Đăng nhập ứng viên để tạo CV</Link>)}
      </div> : <form onSubmit={save}>
        <fieldset disabled={busy} className="grid gap-5">
          <h2 className="text-lg font-semibold">Chỉnh sửa CV</h2>
          <label className="grid gap-1">Tên CV<input className={input} required maxLength={200} value={title} onChange={(event) => { setTitle(event.target.value); setDirty(true); }} /></label>
          <div className="grid gap-3 sm:grid-cols-2">
            {personalFields.map((field) => <Field key={field[0]} field={field} value={draft.personal[field[0]]}
              onChange={(value) => change({ ...draft, personal: { ...draft.personal, [field[0]]: value } })} />)}
          </div>
          {sections.map(({ key, label, fields }) => <fieldset key={key} className="grid gap-3 border-t border-slate-200 pt-3">
            <legend className="font-semibold">{label}</legend>
            {draft[key].map((row) => <div key={row.rowId} className="grid gap-3 rounded-lg bg-slate-50 p-3 sm:grid-cols-2">
              {fields.map((field) => <Field key={field[0]} field={field} value={row[field[0]]}
                onChange={(value) => change({ ...draft, [key]: draft[key].map((entry) => entry.rowId === row.rowId ? { ...entry, [field[0]]: value } : entry) })} />)}
              <button className="tvn-secondary" type="button" onClick={() => change({ ...draft, [key]: draft[key].filter((entry) => entry.rowId !== row.rowId) })}>Xóa mục</button>
            </div>)}
            <button className="tvn-secondary justify-self-start" type="button" disabled={draft[key].length >= 10}
              onClick={() => change({ ...draft, [key]: [...draft[key], { rowId: crypto.randomUUID() }] })}>Thêm mục</button>
          </fieldset>)}
          <Field field={["technicalSkills", "Kỹ năng kỹ thuật", "textarea"]} value={draft.technicalSkills}
            onChange={(value) => change({ ...draft, technicalSkills: value })} />
          <div className="flex flex-wrap gap-3">
            <button type="submit" className="tvn-primary" disabled={!dirty}>Lưu CV</button>
            {saved && !dirty && <>
              <button type="button" className="tvn-secondary" onClick={download}>Tải PDF</button>
              <Link className="tvn-primary" href={`/ai-studio?cv=${saved.id}&tool=interview#interview`}>Luyện phỏng vấn với CV này</Link>
            </>}
          </div>
          {saved && !dirty && <p role="status">Đã lưu CV vào hồ sơ của bạn.</p>}
          {error && <p role="alert" className="text-red-700">{error}</p>}
        </fieldset>
      </form>}
    </div>
  </div>;
}
