"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { JOBS, MOCK_INTERVIEW_SETS } from "@/lib/mockData";
import { ACCEPTANCE_DEMO_CVS, matchCandidateToJobTiers } from "@/lib/cvReviewerEngine";
import CvReviewerPanel from "./CvReviewerPanel";
import {
  SparklesIcon,
  FileTextIcon,
  BriefcaseIcon,
  ChatIcon,
  CheckCircleIcon,
  AlertTriangleIcon,
  ArrowRightIcon,
  GradCapIcon,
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
    ["cv", "match", "interview"].includes(initialTab) ? initialTab : "cv"
  );
  const [quotaLeft, setQuotaLeft] = useState(5);

  // Tab 2: CV-JD Matching state
  const [selectedJobId, setSelectedJobId] = useState(JOBS[1].id);
  const selectedJob = JOBS.find((j) => j.id === selectedJobId) || JOBS[0];
  const selectedTierFit = matchCandidateToJobTiers(
    ACCEPTANCE_DEMO_CVS.good.text,
    selectedJob
  );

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
              Trợ lý AI Tìm Việc Nhanh · Mới
            </span>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-[#12263F] sm:text-3xl">
              Trung tâm AI Nghề nghiệp cho Sinh viên
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-ink-secondary">
              Đánh giá chất lượng & tính thuyết phục của CV, đối sánh việc làm có giải thích rõ
              ràng và luyện phỏng vấn 1-1 theo đúng JD bạn muốn ứng tuyển.
            </p>
          </div>
          <div className="rounded-2xl border border-brand-blue-border bg-surface px-4 py-3 text-xs">
            <p className="font-bold text-ink-muted">Lượt AI còn lại tháng này (Free)</p>
            <p className="mt-1 font-mono text-lg font-extrabold text-brand-blue-dark">
              {quotaLeft} / 5 lượt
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

      {/* TAB 1: AI CV REVIEWER & AI CAREER MENTOR */}
      {tab === "cv" && (
        <CvReviewerPanel
          onConsumeQuota={() => setQuotaLeft((prev) => Math.max(0, prev - 1))}
        />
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
            <div className="mt-4 max-h-[540px] space-y-2.5 overflow-y-auto pr-1">
              {JOBS.slice(0, 10).map((job) => (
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

            {/* AI Salary Tier Fit Table for Selected JD */}
            {selectedTierFit && (
              <div className="mt-5 rounded-2xl border border-brand-blue-border bg-brand-blue-soft/35 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-brand-blue-dark">
                    <GradCapIcon className="h-4 w-4 text-brand-blue" />
                    Khung lương theo vị trí & trình độ học vấn
                  </p>
                  <span className="rounded-full bg-brand-blue px-3 py-0.5 text-[11px] font-extrabold text-white">
                    Phù hợp nhất: {selectedTierFit.recommendedTier.levelLabel} ({selectedTierFit.recommendedTier.salaryText})
                  </span>
                </div>
                <p className="mt-2 text-xs leading-5 text-ink-secondary">
                  {selectedTierFit.reason}
                </p>

                <div className="mt-3 space-y-2">
                  {selectedTierFit.allTiers.map((tier) => {
                    const isBest = tier.id === selectedTierFit.recommendedTier.id;
                    return (
                      <div
                        key={tier.id}
                        className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                          isBest
                            ? "border-brand-blue bg-surface shadow-2xs"
                            : "border-line bg-canvas/80 text-ink-secondary"
                        }`}
                      >
                        <div>
                          <span className="font-extrabold text-[#12263F]">{tier.levelLabel}</span>
                          <span className="mx-1.5 text-ink-muted">·</span>
                          <span className="font-semibold text-brand-blue-dark">{tier.educationLabel}</span>
                          {isBest && (
                            <span className="ml-2 rounded-full bg-brand-blue-soft px-2 py-0.5 text-[10px] font-extrabold text-brand-blue-dark">
                              Bậc hiện tại của bạn
                            </span>
                          )}
                        </div>
                        <span className="font-mono font-extrabold text-brand-blue-dark">
                          {tier.salaryText}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {selectedTierFit.nextTier && (
                  <div className="mt-3 rounded-xl border border-brand-red-border/70 bg-brand-red-soft/50 p-3 text-xs leading-5 text-ink-secondary">
                    <p className="font-extrabold text-brand-red">
                      Gợi ý nâng lên bậc {selectedTierFit.nextTier.levelLabel} ({selectedTierFit.nextTier.salaryText}):
                    </p>
                    <ul className="mt-1 space-y-0.5 text-[11px]">
                      {selectedTierFit.upgradeSteps.map((st) => (
                        <li key={st}>• {st}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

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
