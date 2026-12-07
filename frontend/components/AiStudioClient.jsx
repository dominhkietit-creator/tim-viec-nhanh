"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { JOBS, MOCK_INTERVIEW_SETS } from "@/lib/mockData";
import {
  SparklesIcon,
  FileTextIcon,
  BriefcaseIcon,
  ChatIcon,
  CheckCircleIcon,
  AlertTriangleIcon,
  ArrowRightIcon,
} from "./Icons";

const TABS = [
  { id: "cv", label: "Phân tích CV thông minh", icon: FileTextIcon },
  { id: "match", label: "Đối sánh việc làm (CV - JD)", icon: BriefcaseIcon },
  { id: "interview", label: "Luyện phỏng vấn theo JD", icon: ChatIcon },
];

export default function AiStudioClient() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab");
  const [tab, setTab] = useState(
    ["cv", "match", "interview"].includes(initialTab) ? initialTab : "match"
  );

  // Tab 1: CV Review state
  const [cvText, setCvText] = useState(
    "Nguyễn Minh Anh — Sinh viên năm cuối Kỹ thuật Phần mềm, ĐH Bách Khoa TP.HCM (GPA 3.68/4.0).\nKỹ năng: React, Next.js, Java Spring Boot, Tailwind CSS, SQL, Git, Digital Marketing cơ bản.\nKinh nghiệm: Thực tập sinh Web Developer tại TechSpark Solutions — phát triển giao diện tuyển dụng với Next.js, tối ưu tốc độ tải trang 32%."
  );
  const [cvAnalyzed, setCvAnalyzed] = useState(true);

  // Tab 2: CV-JD Matching state
  const [selectedJobId, setSelectedJobId] = useState(JOBS[1].id);
  const selectedJob = JOBS.find((j) => j.id === selectedJobId) || JOBS[0];

  // Tab 3: AI Mock Interview state
  const roles = Object.keys(MOCK_INTERVIEW_SETS);
  const [role, setRole] = useState(roles[0]);
  const [qIndex, setQIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState(null);

  const currentSet = MOCK_INTERVIEW_SETS[role];
  const currentQ = currentSet[qIndex] || currentSet[0];

  const handleEvaluateAnswer = (e) => {
    e.preventDefault();
    if (!answer.trim()) return;
    const words = answer.trim().split(/\s+/).length;
    const score = Math.min(96, Math.max(72, 70 + Math.round(words * 0.8)));
    setFeedback({
      score,
      strength:
        "Câu trả lời có trọng tâm, thể hiện tinh thần chủ động và tư duy giải quyết vấn đề rõ ràng.",
      improve:
        words < 25
          ? "Bạn nên mở rộng thêm con số kết quả cụ thể (%, thời gian hoặc số lượng người dùng) theo mô hình STAR."
          : "Có thể tóm tắt ngắn gọn hơn ở phần mở đầu để nhấn mạnh tác động thực tế của giải pháp.",
    });
  };

  return (
    <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-8 sm:px-6 lg:px-8">
      {/* Banner Header */}
      <div className="rounded-3xl border border-brand-blue-border bg-gradient-to-r from-[#EBF6FC] via-[#F8FAFC] to-[#FEF2F2]/60 p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-red px-3 py-1 text-xs font-extrabold text-white">
              <SparklesIcon className="h-3.5 w-3.5" />
              Trợ lý AI JobConnect · Mới
            </span>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-[#12263F] sm:text-3xl">
              Trung tâm AI Nghề nghiệp cho Sinh viên
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-ink-secondary">
              Phân tích điểm mạnh/yếu CV, đối sánh việc làm có giải thích rõ ràng và luyện
              phỏng vấn 1-1 theo đúng JD bạn muốn ứng tuyển.
            </p>
          </div>
          <div className="rounded-2xl border border-brand-blue-border bg-surface px-4 py-3 text-xs">
            <p className="font-bold text-ink-muted">Lượt AI còn lại tháng này (Free)</p>
            <p className="mt-1 font-mono text-lg font-extrabold text-brand-blue-dark">
              4 / 5 lượt
            </p>
          </div>
        </div>

        {/* Mode Switcher Tabs */}
        <div className="mt-6 flex flex-wrap gap-2">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-extrabold transition-all cursor-pointer ${
                  active
                    ? "bg-brand-blue text-white shadow-md shadow-brand-blue/25"
                    : "border border-line bg-surface text-ink-secondary hover:border-brand-blue hover:text-brand-blue-dark"
                }`}
              >
                <Icon className="h-4 w-4" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: PHÂN TÍCH CV THÔNG MINH */}
      {tab === "cv" && (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-3xl border border-line bg-surface p-6 lg:col-span-6">
            <h2 className="text-base font-extrabold text-[#12263F]">
              Nội dung CV hoặc tải tệp PDF
            </h2>
            <p className="mt-1 text-xs text-ink-secondary">
              Dán tóm tắt CV của bạn để AI nhận xét điểm mạnh, lỗi trình bày và từ khóa ATS.
            </p>
            <textarea
              rows={8}
              value={cvText}
              onChange={(e) => {
                setCvText(e.target.value);
                setCvAnalyzed(false);
              }}
              className="mt-4 w-full rounded-2xl border border-line bg-canvas p-4 text-sm leading-6 text-ink outline-none focus:border-brand-blue focus:bg-surface"
            />
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-semibold text-ink-muted">
                Bảo mật CV · Chỉ phân tích khi có sự đồng ý của bạn
              </span>
              <button
                type="button"
                onClick={() => setCvAnalyzed(true)}
                className="inline-flex items-center gap-2 rounded-full bg-brand-red px-6 py-2.5 text-sm font-bold text-white shadow-sm shadow-brand-red/25 hover:bg-brand-red-hover cursor-pointer"
              >
                <SparklesIcon className="h-4 w-4" />
                Phân tích CV ngay
              </button>
            </div>
          </div>

          <div className="rounded-3xl border border-line bg-surface p-6 lg:col-span-6">
            <div className="flex items-center justify-between border-b border-line pb-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-brand-blue">
                  Báo cáo AI Reviewer
                </p>
                <h2 className="mt-1 text-lg font-extrabold text-[#12263F]">
                  Đánh giá chất lượng CV
                </h2>
              </div>
              <div className="flex h-16 w-16 flex-col items-center justify-center rounded-2xl bg-brand-blue-soft border border-brand-blue-border">
                <span className="font-mono text-xl font-extrabold text-brand-blue-dark">
                  {cvAnalyzed ? "89" : "--"}
                </span>
                <span className="text-[10px] font-bold text-brand-blue">/ 100</span>
              </div>
            </div>

            <div className="mt-4 space-y-4">
              <div className="rounded-2xl border border-brand-blue-border bg-brand-blue-soft/50 p-4">
                <p className="flex items-center gap-1.5 text-xs font-extrabold text-brand-blue-dark">
                  <CheckCircleIcon className="h-4 w-4 text-brand-blue" />
                  Điểm mạnh nổi bật
                </p>
                <ul className="mt-2 space-y-1.5 text-xs leading-5 text-ink-secondary">
                  <li>• Có số liệu định lượng rõ ràng (&ldquo;tối ưu tốc độ tải trang 32%&rdquo;).</li>
                  <li>• Bộ kỹ năng React, Next.js, Java và SQL khớp cao với nhóm vị trí IT sinh viên.</li>
                  <li>• GPA 3.68/4.0 là lợi thế lớn khi ứng tuyển thực tập & Fresher.</li>
                </ul>
              </div>

              <div className="rounded-2xl border border-brand-red-border bg-brand-red-soft/60 p-4">
                <p className="flex items-center gap-1.5 text-xs font-extrabold text-brand-red">
                  <AlertTriangleIcon className="h-4 w-4 text-brand-red" />
                  Gợi ý cải thiện tức thì (+11 điểm)
                </p>
                <ul className="mt-2 space-y-1.5 text-xs leading-5 text-ink-secondary">
                  <li>• Bổ sung đường dẫn GitHub / Portfolio trực tiếp cho các dự án web.</li>
                  <li>• Tách rõ 2 phiên bản CV riêng cho IT và Marketing để tránh loãng từ khóa.</li>
                  <li>• Thêm kỹ năng Docker hoặc Unit Testing nếu ứng tuyển FPT Software.</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ĐỐI SÁNH VIỆC LÀM CÓ GIẢI THÍCH */}
      {tab === "match" && (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-3xl border border-line bg-surface p-6 lg:col-span-5">
            <h2 className="text-base font-extrabold text-[#12263F]">
              Chọn công việc cần đối sánh
            </h2>
            <p className="mt-1 text-xs text-ink-secondary">
              So sánh trực tiếp CV hiện tại với yêu cầu thực tế của doanh nghiệp.
            </p>
            <div className="mt-4 space-y-2.5">
              {JOBS.map((job) => (
                <button
                  key={job.id}
                  type="button"
                  onClick={() => setSelectedJobId(job.id)}
                  className={`flex w-full items-center justify-between rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                    selectedJobId === job.id
                      ? "border-brand-blue bg-brand-blue-soft/60 shadow-2xs"
                      : "border-line bg-canvas hover:border-brand-blue-border"
                  }`}
                >
                  <div>
                    <p className="text-sm font-extrabold text-[#12263F]">{job.title}</p>
                    <p className="text-xs font-medium text-ink-secondary">
                      {job.company} · {job.location}
                    </p>
                  </div>
                  <span className="rounded-full bg-surface px-2.5 py-1 font-mono text-xs font-extrabold text-brand-blue-dark border border-brand-blue-border">
                    {job.matchScore}%
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-line bg-surface p-6 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-5">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-brand-blue">
                  Kết quả đối sánh CV - JD
                </p>
                <h2 className="mt-1 text-xl font-extrabold text-[#12263F]">
                  {selectedJob.title} — {selectedJob.company}
                </h2>
              </div>
              <div className="flex items-center gap-3 rounded-2xl bg-brand-blue-soft px-4 py-2.5 border border-brand-blue-border">
                <span className="font-mono text-2xl font-black text-brand-blue-dark">
                  {selectedJob.matchScore}%
                </span>
                <span className="text-xs font-bold text-brand-blue-dark leading-tight">
                  Mức độ
                  <br />
                  phù hợp
                </span>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-brand-blue-border bg-brand-blue-soft/45 p-4">
                <p className="flex items-center gap-1.5 text-xs font-extrabold text-brand-blue-dark">
                  <CheckCircleIcon className="h-4 w-4 text-brand-blue" />
                  Kỹ năng phù hợp ({selectedJob.matchedSkills.length})
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {selectedJob.matchedSkills.map((s) => (
                    <span
                      key={s}
                      className="rounded-full bg-surface px-3 py-1 text-xs font-bold text-brand-blue-dark border border-brand-blue-border"
                    >
                      ✓ {s}
                    </span>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-brand-red-border bg-brand-red-soft/55 p-4">
                <p className="flex items-center gap-1.5 text-xs font-extrabold text-brand-red">
                  <AlertTriangleIcon className="h-4 w-4 text-brand-red" />
                  Kỹ năng còn thiếu ({selectedJob.missingSkills.length})
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {selectedJob.missingSkills.map((s) => (
                    <span
                      key={s}
                      className="rounded-full bg-surface px-3 py-1 text-xs font-bold text-brand-red border border-brand-red-border"
                    >
                      + {s}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-5 rounded-2xl border border-line bg-canvas p-4">
              <p className="text-xs font-extrabold uppercase tracking-wider text-ink">
                Giải thích từ Trợ lý AI
              </p>
              <p className="mt-2 text-sm leading-6 text-ink-secondary">
                Hồ sơ của bạn đáp ứng tốt phần lớn yêu cầu cốt lõi của{" "}
                <strong className="text-ink">{selectedJob.company}</strong>. Để tăng tỷ lệ qua
                vòng lọc CV lên trên 98%, bạn nên làm rõ kinh nghiệm liên quan tới{" "}
                <strong className="text-brand-red">
                  {selectedJob.missingSkills.join(", ")}
                </strong>{" "}
                và luyện trước 2–3 câu hỏi tình huống thực tế.
              </p>
              <button
                type="button"
                onClick={() => setTab("interview")}
                className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-brand-red px-5 py-2 text-xs font-bold text-white hover:bg-brand-red-hover cursor-pointer"
              >
                Luyện phỏng vấn ngay cho vị trí này
                <ArrowRightIcon className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: LUYỆN PHỎNG VẤN THEO JD */}
      {tab === "interview" && (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-3xl border border-line bg-surface p-6 lg:col-span-4">
            <h2 className="text-base font-extrabold text-[#12263F]">Chọn vị trí luyện tập</h2>
            <div className="mt-4 space-y-2">
              {roles.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    setRole(r);
                    setQIndex(0);
                    setAnswer("");
                    setFeedback(null);
                  }}
                  className={`w-full rounded-2xl border px-4 py-3 text-left text-sm font-bold transition-all cursor-pointer ${
                    role === r
                      ? "border-brand-blue bg-brand-blue text-white shadow-sm"
                      : "border-line bg-canvas text-ink hover:border-brand-blue-border"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>

            <div className="mt-5 rounded-2xl border border-brand-blue-border bg-brand-blue-soft/60 p-4">
              <p className="text-xs font-extrabold text-brand-blue-dark">Mẹo trả lời STAR</p>
              <p className="mt-1.5 text-xs leading-5 text-ink-secondary">{currentQ.tips}</p>
            </div>
          </div>

          <div className="rounded-3xl border border-line bg-surface p-6 lg:col-span-8">
            <div className="flex items-center justify-between border-b border-line pb-4">
              <div>
                <span className="text-xs font-bold text-brand-blue">
                  Câu hỏi {qIndex + 1} / {currentSet.length} · {role}
                </span>
                <h2 className="mt-1 text-lg font-extrabold text-[#12263F]">
                  AI Mock Interview Session
                </h2>
              </div>
              {currentSet.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    setQIndex((prev) => (prev + 1) % currentSet.length);
                    setAnswer("");
                    setFeedback(null);
                  }}
                  className="rounded-full border border-line bg-canvas px-4 py-1.5 text-xs font-bold text-ink hover:border-brand-blue cursor-pointer"
                >
                  Đổi câu hỏi →
                </button>
              )}
            </div>

            <div className="mt-5 rounded-2xl border border-brand-blue-border bg-brand-blue-soft/45 p-4">
              <p className="text-sm font-bold leading-6 text-[#12263F]">{currentQ.question}</p>
            </div>

            <form onSubmit={handleEvaluateAnswer} className="mt-4">
              <textarea
                rows={4}
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                placeholder="Nhập câu trả lời của bạn tại đây (AI sẽ chấm điểm và nhận xét tức thì)..."
                className="w-full rounded-2xl border border-line bg-canvas p-4 text-sm text-ink outline-none focus:border-brand-blue focus:bg-surface"
              />
              <div className="mt-3 flex justify-end">
                <button
                  type="submit"
                  className="rounded-full bg-brand-red px-6 py-2.5 text-sm font-bold text-white shadow-sm shadow-brand-red/25 hover:bg-brand-red-hover cursor-pointer"
                >
                  Chấm điểm câu trả lời
                </button>
              </div>
            </form>

            {feedback && (
              <div className="mt-5 rounded-2xl border border-brand-blue-border bg-canvas p-5">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-extrabold text-[#12263F]">Nhận xét từ AI Interviewer</p>
                  <span className="rounded-full bg-brand-blue px-3 py-1 font-mono text-xs font-extrabold text-white">
                    {feedback.score} / 100 điểm
                  </span>
                </div>
                <p className="mt-2.5 text-xs leading-5 text-ink-secondary">
                  <strong className="text-brand-blue-dark">Điểm tốt:</strong> {feedback.strength}
                </p>
                <p className="mt-1.5 text-xs leading-5 text-ink-secondary">
                  <strong className="text-brand-red">Cần nâng cấp:</strong> {feedback.improve}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
