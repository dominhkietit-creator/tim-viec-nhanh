"use client";

import { useState } from "react";
import { CANDIDATES } from "@/lib/mockData";
import {
  SearchIcon,
  ShieldCheckIcon,
  SparklesIcon,
  CheckCircleIcon,
  UsersIcon,
  MapPinIcon,
} from "@/components/Icons";

export default function RecruiterPage() {
  const [skillQuery, setSkillQuery] = useState("");
  const [invitedIds, setInvitedIds] = useState([]);
  const [postedBanner, setPostedBanner] = useState(false);

  const filtered = CANDIDATES.filter((c) => {
    const q = skillQuery.trim().toLowerCase();
    if (!q) return true;
    return `${c.name} ${c.role} ${c.university} ${c.skills.join(" ")} ${c.location}`
      .toLowerCase()
      .includes(q);
  });

  const sendInvite = (id) => {
    setInvitedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  return (
    <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-8 sm:px-6 lg:px-8">
      <div className="rounded-3xl border border-brand-blue-border bg-gradient-to-r from-[#EBF6FC] via-[#F8FAFC] to-[#FEF2F2]/60 p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-blue px-3 py-1 text-xs font-bold text-white">
              <ShieldCheckIcon className="h-3.5 w-3.5" />
              Cổng Doanh nghiệp · Verified Recruiter
            </span>
            <h1 className="mt-3 text-2xl font-extrabold text-[#12263F] sm:text-3xl">
              Candidate Discovery — Kết nối sinh viên hai chiều an toàn
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-ink-secondary">
              Chỉ hiển thị các hồ sơ sinh viên đã bật quyền đồng ý chia sẻ CV. Mọi lượt mở
              hồ sơ đều được ghi nhật ký minh bạch.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPostedBanner(true)}
            className="shrink-0 rounded-full bg-brand-red px-6 py-3 text-sm font-bold text-white shadow-md shadow-brand-red/25 hover:bg-brand-red-hover cursor-pointer"
          >
            + Đăng tin tuyển gấp
          </button>
        </div>

        {postedBanner && (
          <div className="mt-4 flex items-center justify-between rounded-2xl border border-brand-blue-border bg-surface px-4 py-3 text-xs font-bold text-brand-blue-dark">
            <span className="flex items-center gap-2">
              <CheckCircleIcon className="h-4 w-4 text-brand-blue" />
              Đã tạo bản nháp tin tuyển dụng mới trên Job Recruitment Service (:8083).
            </span>
            <button
              type="button"
              onClick={() => setPostedBanner(false)}
              className="text-ink-muted hover:text-ink cursor-pointer"
            >
              Đóng
            </button>
          </div>
        )}

        <div className="mt-6 flex items-center gap-2.5 rounded-full border border-white bg-surface px-4 py-2.5 shadow-sm">
          <SearchIcon className="h-4 w-4 text-brand-blue" />
          <input
            type="text"
            value={skillQuery}
            onChange={(e) => setSkillQuery(e.target.value)}
            placeholder="Tìm ứng viên theo kỹ năng (React, Java, Marketing, Python, GPA)..."
            className="w-full bg-transparent text-sm font-medium text-ink outline-none placeholder:text-ink-muted"
          />
          <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-brand-blue-soft px-3 py-1 text-xs font-bold text-brand-blue-dark">
            <UsersIcon className="h-3.5 w-3.5" />
            {filtered.length} ứng viên phù hợp
          </span>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
        {filtered.map((cand) => {
          const invited = invitedIds.includes(cand.id);
          return (
            <div key={cand.id} className="card-surface rounded-2xl p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-extrabold text-[#12263F]">{cand.name}</h2>
                    <span className="rounded-full bg-brand-blue-soft px-2.5 py-0.5 font-mono text-xs font-extrabold text-brand-blue-dark">
                      <SparklesIcon className="mr-1 inline h-3 w-3 text-brand-blue" />
                      {cand.matchScore}% Match
                    </span>
                  </div>
                  <p className="mt-0.5 text-sm font-bold text-brand-blue-dark">{cand.role}</p>
                  <p className="mt-1 text-xs text-ink-secondary">
                    {cand.university} · GPA <strong>{cand.gpa}</strong> ·{" "}
                    <span className="inline-flex items-center gap-0.5">
                      <MapPinIcon className="h-3 w-3" />
                      {cand.location}
                    </span>
                  </p>
                </div>
                <span className="rounded-full bg-[#E8F8F0] px-2.5 py-1 text-[11px] font-bold text-[#168A5C]">
                  {cand.status}
                </span>
              </div>

              <p className="mt-3 text-xs font-medium text-ink-secondary">{cand.experience}</p>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {cand.skills.map((s) => (
                  <span
                    key={s}
                    className="rounded-full bg-brand-blue-soft px-2.5 py-0.5 text-[11px] font-bold text-brand-blue-dark"
                  >
                    {s}
                  </span>
                ))}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-line pt-3.5">
                <span className="font-mono text-[11px] text-ink-muted">{cand.cvVersion}</span>
                <button
                  type="button"
                  onClick={() => sendInvite(cand.id)}
                  className={`rounded-full px-4 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                    invited
                      ? "bg-[#E8F8F0] text-[#168A5C] border border-[#BEEAD4]"
                      : "bg-brand-red text-white hover:bg-brand-red-hover"
                  }`}
                >
                  {invited ? "✓ Đã gửi lời mời ứng tuyển" : "Mời ứng tuyển →"}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </main>
  );
}
