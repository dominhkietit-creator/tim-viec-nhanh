"use client";

import { useState } from "react";
import Link from "next/link";
import { INITIAL_CV, MY_APPLICATIONS } from "@/lib/mockData";
import {
  ClipboardIcon,
  FileTextIcon,
  CheckCircleIcon,
  ShieldCheckIcon,
  SparklesIcon,
  ArrowRightIcon,
} from "@/components/Icons";

export default function MyJobsPage() {
  const [activeTab, setActiveTab] = useState("applications");
  const [cv, setCv] = useState(INITIAL_CV);
  const [newSkill, setNewSkill] = useState("");
  const [template, setTemplate] = useState("blue");
  const [allowAi, setAllowAi] = useState(true);
  const [allowRecruiter, setAllowRecruiter] = useState(true);

  const addSkill = (e) => {
    e.preventDefault();
    const s = newSkill.trim();
    if (!s || cv.skills.includes(s)) return;
    setCv((prev) => ({ ...prev, skills: [...prev.skills, s] }));
    setNewSkill("");
  };

  const removeSkill = (skill) => {
    setCv((prev) => ({ ...prev, skills: prev.skills.filter((s) => s !== skill) }));
  };

  return (
    <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-line bg-surface p-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-[#12263F]">Việc của tôi & Quản lý CV</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Theo dõi tiến độ ứng tuyển, chỉnh sửa CV trực tuyến và kiểm soát quyền chia sẻ dữ liệu.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("applications")}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-extrabold cursor-pointer ${
              activeTab === "applications"
                ? "bg-brand-blue text-white shadow-sm"
                : "border border-line bg-canvas text-ink-secondary hover:text-ink"
            }`}
          >
            <ClipboardIcon className="h-4 w-4" />
            Đơn ứng tuyển ({MY_APPLICATIONS.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("cv")}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-extrabold cursor-pointer ${
              activeTab === "cv"
                ? "bg-brand-blue text-white shadow-sm"
                : "border border-line bg-canvas text-ink-secondary hover:text-ink"
            }`}
          >
            <FileTextIcon className="h-4 w-4" />
            Trình tạo & Sửa CV
          </button>
        </div>
      </div>

      {activeTab === "applications" ? (
        <div className="mt-6 space-y-4">
          {MY_APPLICATIONS.map((app) => (
            <div
              key={app.id}
              className="card-surface flex flex-col justify-between gap-4 rounded-2xl p-5 sm:flex-row sm:items-center"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-extrabold text-[#12263F]">{app.jobTitle}</h2>
                  <span
                    className={`rounded-full px-3 py-0.5 text-xs font-bold ${
                      app.statusTone === "red"
                        ? "bg-brand-red-soft text-brand-red border border-brand-red-border"
                        : app.statusTone === "blue"
                        ? "bg-brand-blue-soft text-brand-blue-dark border border-brand-blue-border"
                        : "bg-canvas text-ink-secondary border border-line"
                    }`}
                  >
                    {app.status}
                  </span>
                </div>
                <p className="mt-1 text-xs font-semibold text-ink-secondary">
                  {app.company} · {app.location} · {app.salary}
                </p>
                <p className="mt-1.5 text-xs text-ink-muted">
                  Nộp ngày {app.appliedAt} · CV sử dụng:{" "}
                  <span className="font-mono font-semibold text-ink">{app.cvUsed}</span>
                </p>
              </div>

              <div className="flex items-center gap-3">
                <div className="rounded-xl border border-brand-blue-border bg-brand-blue-soft px-3 py-1.5 text-center">
                  <p className="text-[10px] font-bold text-brand-blue-dark">AI Match</p>
                  <p className="font-mono text-sm font-extrabold text-brand-blue-dark">
                    {app.matchScore}%
                  </p>
                </div>
                <Link
                  href="/ai-studio?tab=interview"
                  className="inline-flex items-center gap-1.5 rounded-full bg-brand-red px-4 py-2 text-xs font-bold text-white hover:bg-brand-red-hover"
                >
                  Luyện phỏng vấn
                  <ArrowRightIcon className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Editor */}
          <div className="space-y-5 rounded-3xl border border-line bg-surface p-6 lg:col-span-5">
            <div>
              <h2 className="text-base font-extrabold text-[#12263F]">Chỉnh sửa thông tin CV</h2>
              <p className="mt-0.5 text-xs text-ink-secondary">
                Thay đổi hiển thị trực tiếp ở bản xem trước bên phải.
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-ink-secondary">Họ và tên</label>
                <input
                  type="text"
                  value={cv.fullName}
                  onChange={(e) => setCv({ ...cv, fullName: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-line bg-canvas px-3.5 py-2 text-sm font-semibold text-ink outline-none focus:border-brand-blue focus:bg-surface"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-ink-secondary">Vị trí mục tiêu</label>
                <input
                  type="text"
                  value={cv.title}
                  onChange={(e) => setCv({ ...cv, title: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-line bg-canvas px-3.5 py-2 text-sm font-semibold text-ink outline-none focus:border-brand-blue focus:bg-surface"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-ink-secondary">Tóm tắt bản thân</label>
                <textarea
                  rows={3}
                  value={cv.summary}
                  onChange={(e) => setCv({ ...cv, summary: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-line bg-canvas p-3 text-xs leading-5 text-ink outline-none focus:border-brand-blue focus:bg-surface"
                />
              </div>
            </div>

            {/* Skill Editor */}
            <div>
              <label className="text-xs font-bold text-ink-secondary">Kỹ năng trong CV</label>
              <form onSubmit={addSkill} className="mt-1.5 flex gap-2">
                <input
                  type="text"
                  value={newSkill}
                  onChange={(e) => setNewSkill(e.target.value)}
                  placeholder="Thêm kỹ năng (VD: Docker, TypeScript)..."
                  className="flex-1 rounded-xl border border-line bg-canvas px-3 py-2 text-xs text-ink outline-none focus:border-brand-blue focus:bg-surface"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-brand-blue px-4 py-2 text-xs font-bold text-white hover:bg-brand-blue-hover cursor-pointer"
                >
                  Thêm
                </button>
              </form>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {cv.skills.map((skill) => (
                  <button
                    key={skill}
                    type="button"
                    onClick={() => removeSkill(skill)}
                    className="rounded-full bg-brand-blue-soft px-3 py-1 text-xs font-bold text-brand-blue-dark hover:bg-brand-red-soft hover:text-brand-red cursor-pointer"
                    title="Nhấn để xóa kỹ năng"
                  >
                    {skill} ×
                  </button>
                ))}
              </div>
            </div>

            {/* Template Switcher */}
            <div>
              <p className="text-xs font-bold text-ink-secondary">Chọn màu chủ đạo mẫu CV</p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTemplate("blue")}
                  className={`rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer ${
                    template === "blue"
                      ? "border-brand-blue bg-brand-blue-soft text-brand-blue-dark"
                      : "border-line bg-canvas text-ink-secondary"
                  }`}
                >
                  Xanh Tìm Việc Nhanh (#329DD2)
                </button>
                <button
                  type="button"
                  onClick={() => setTemplate("red")}
                  className={`rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer ${
                    template === "red"
                      ? "border-brand-red bg-brand-red-soft text-brand-red"
                      : "border-line bg-canvas text-ink-secondary"
                  }`}
                >
                  Điểm nhấn Đỏ (#EB2F33)
                </button>
              </div>
            </div>

            {/* Consent Toggles matching Auth & CV Services */}
            <div className="space-y-2.5 rounded-2xl border border-brand-blue-border bg-canvas p-4">
              <p className="flex items-center gap-1.5 text-xs font-extrabold text-[#12263F]">
                <ShieldCheckIcon className="h-4 w-4 text-brand-blue" />
                Quyền riêng tư & Chia sẻ CV
              </p>
              <label className="flex cursor-pointer items-center justify-between gap-2 text-xs font-medium text-ink-secondary">
                <span>Cho phép AI phân tích & đối sánh JD</span>
                <input
                  type="checkbox"
                  checked={allowAi}
                  onChange={(e) => setAllowAi(e.target.checked)}
                  className="h-4 w-4 accent-brand-blue"
                />
              </label>
              <label className="flex cursor-pointer items-center justify-between gap-2 text-xs font-medium text-ink-secondary">
                <span>Cho phép NTD xác minh tìm thấy CV</span>
                <input
                  type="checkbox"
                  checked={allowRecruiter}
                  onChange={(e) => setAllowRecruiter(e.target.checked)}
                  className="h-4 w-4 accent-brand-blue"
                />
              </label>
            </div>
          </div>

          {/* Right Live CV Paper Preview */}
          <div className="lg:col-span-7">
            <div className="overflow-hidden rounded-3xl border border-line bg-surface shadow-md">
              <div
                className={`p-6 text-white ${
                  template === "red" ? "bg-brand-red" : "bg-brand-blue"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h2 className="text-2xl font-black tracking-tight">{cv.fullName}</h2>
                    <p className="mt-1 text-sm font-semibold text-white/90">{cv.title}</p>
                  </div>
                  <div className="text-right text-xs text-white/90 space-y-0.5">
                    <p>{cv.email}</p>
                    <p>{cv.phone}</p>
                    <p>{cv.location}</p>
                  </div>
                </div>
              </div>

              <div className="space-y-5 p-6">
                <div>
                  <h3 className="text-xs font-extrabold uppercase tracking-widest text-brand-blue-dark">
                    Mục tiêu nghề nghiệp
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-ink-secondary">{cv.summary}</p>
                </div>

                <div>
                  <h3 className="text-xs font-extrabold uppercase tracking-widest text-brand-blue-dark">
                    Kỹ năng chuyên môn
                  </h3>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {cv.skills.map((s) => (
                      <span
                        key={s}
                        className="rounded-full bg-brand-blue-soft px-3 py-1 text-xs font-bold text-brand-blue-dark"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-extrabold uppercase tracking-widest text-brand-blue-dark">
                    Kinh nghiệm & Hoạt động
                  </h3>
                  <div className="mt-2.5 space-y-3">
                    {cv.experience.map((exp) => (
                      <div key={exp.role} className="rounded-2xl border border-line bg-canvas p-3.5">
                        <div className="flex flex-wrap justify-between gap-2">
                          <p className="text-sm font-extrabold text-ink">{exp.role}</p>
                          <span className="text-xs font-semibold text-brand-blue">{exp.period}</span>
                        </div>
                        <p className="text-xs font-bold text-ink-secondary">{exp.company}</p>
                        <p className="mt-1.5 text-xs leading-5 text-ink-secondary">{exp.desc}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#168A5C]">
                    <CheckCircleIcon className="h-4 w-4" />
                    Chuẩn định dạng ATS · Sẵn sàng xuất PDF
                  </span>
                  <Link
                    href="/ai-studio?tab=cv"
                    className="inline-flex items-center gap-1.5 rounded-full bg-brand-red px-4 py-2 text-xs font-bold text-white hover:bg-brand-red-hover"
                  >
                    <SparklesIcon className="h-3.5 w-3.5" />
                    Chấm điểm CV này bằng AI
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
