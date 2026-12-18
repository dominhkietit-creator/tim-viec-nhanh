"use client";

import { useState } from "react";
import { applyJob } from "@/lib/store";
import { useSession } from "@/lib/hooks";
import { isRealApiEnabled } from "@/lib/apiClient";
import {
  CloseIcon,
  CheckCircleIcon,
  SparklesIcon,
  FileTextIcon,
  ShieldCheckIcon,
} from "./Icons";

const CV_VERSIONS = [
  { id: 101, name: "CV_Frontend_NextJS_v3.pdf", updated: "Cập nhật 2 ngày trước", score: 94 },
  { id: 102, name: "CV_Fullstack_Intern_v2.pdf", updated: "Cập nhật 1 tuần trước", score: 86 },
];

export default function ApplyModal({ job, onClose }) {
  const session = useSession();
  const [selectedCv, setSelectedCv] = useState(CV_VERSIONS[0].id);
  const [note, setNote] = useState(
    "Xin chào anh/chị tuyển dụng, em rất ấn tượng với sản phẩm của công ty và tin rằng kinh nghiệm React/Next.js của em phù hợp với vị trí này."
  );
  const [allowAi, setAllowAi] = useState(true);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  if (!job) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrorMsg("");
    if (isRealApiEnabled() && typeof job.id === "number") {
      if (!session || session.role !== "CANDIDATE") {
        setErrorMsg("Vui lòng đăng nhập tài khoản Ứng viên (tại /login) trước khi nộp hồ sơ thật.");
        return;
      }
      const res = applyJob(session.id, job.id, Number(selectedCv), note);
      if (!res?.ok) {
        setErrorMsg(res?.error || "Không thể nộp hồ sơ vào tin tuyển dụng này.");
        return;
      }
    }
    setSubmitted(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="apply-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-line bg-surface p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-blue-soft px-2.5 py-0.5 text-xs font-bold text-brand-blue-dark">
              <SparklesIcon className="h-3.5 w-3.5 text-brand-blue" />
              AI Match {job.matchScore}%
            </span>
            <h2 id="apply-modal-title" className="mt-2 text-lg font-extrabold text-ink">
              {job.title}
            </h2>
            <p className="mt-0.5 flex items-center gap-1.5 text-sm text-ink-secondary">
              {job.company}
              {job.verified && <ShieldCheckIcon className="h-4 w-4 text-brand-blue" />}
              <span>· {job.salary}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-ink-muted hover:bg-canvas hover:text-ink"
            aria-label="Đóng cửa sổ"
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

        {submitted ? (
          <div className="py-8 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-blue-soft text-brand-blue">
              <CheckCircleIcon className="h-8 w-8" />
            </div>
            <h3 className="mt-4 text-xl font-extrabold text-ink">
              Ứng tuyển thành công!
            </h3>
            <p className="mx-auto mt-2 max-w-sm text-sm text-ink-secondary">
              Hồ sơ của bạn cùng báo cáo tương thích AI ({job.matchScore}%) đã được gửi tới{" "}
              <strong className="text-ink">{job.company}</strong>.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-6 rounded-xl bg-brand-blue px-6 py-2.5 text-sm font-bold text-white hover:bg-brand-blue-hover"
            >
              Tiếp tục khám phá việc làm
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {errorMsg && (
              <div className="rounded-xl border border-brand-red-border bg-brand-red-soft px-3.5 py-2.5 text-xs font-semibold text-brand-red">
                {errorMsg}
              </div>
            )}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-ink-secondary">
                Chọn phiên bản CV ứng tuyển
              </label>
              <div className="mt-2 space-y-2">
                {CV_VERSIONS.map((cv) => (
                  <label
                    key={cv.id}
                    className={`flex cursor-pointer items-center justify-between rounded-xl border p-3 transition-colors ${
                      selectedCv === cv.id
                        ? "border-brand-blue bg-brand-blue-soft/60"
                        : "border-line bg-canvas hover:border-brand-blue-border"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="cv-version"
                        checked={selectedCv === cv.id}
                        onChange={() => setSelectedCv(cv.id)}
                        className="accent-brand-blue"
                      />
                      <FileTextIcon className="h-4 w-4 text-brand-blue" />
                      <div>
                        <p className="text-sm font-bold text-ink">{cv.name}</p>
                        <p className="text-xs text-ink-muted">{cv.updated}</p>
                      </div>
                    </div>
                    <span className="rounded-lg bg-surface px-2 py-0.5 text-xs font-bold text-brand-blue-dark font-mono border border-brand-blue-border">
                      {cv.score}%
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="apply-note"
                className="block text-xs font-bold uppercase tracking-wider text-ink-secondary"
              >
                Lời giới thiệu ngắn tới nhà tuyển dụng
              </label>
              <textarea
                id="apply-note"
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="mt-2 w-full rounded-xl border border-line bg-canvas p-3 text-sm text-ink outline-none focus:border-brand-blue focus:bg-surface"
              />
            </div>

            <label className="flex items-start gap-2.5 rounded-xl border border-line bg-canvas p-3 text-xs text-ink-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={allowAi}
                onChange={(e) => setAllowAi(e.target.checked)}
                className="mt-0.5 accent-brand-blue"
              />
              <span>
                Đính kèm tóm tắt kỹ năng phù hợp từ <strong>AI Matching</strong> giúp nhà tuyển
                dụng duyệt hồ sơ nhanh gấp 2 lần.
              </span>
            </label>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-line bg-canvas px-4 py-2.5 text-sm font-semibold text-ink-secondary hover:text-ink"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="rounded-xl bg-brand-red px-5 py-2.5 text-sm font-bold text-white shadow-sm shadow-brand-red/25 hover:bg-brand-red-hover"
              >
                Gửi hồ sơ ngay
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
