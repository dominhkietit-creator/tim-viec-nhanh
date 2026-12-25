"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  BriefcaseBusiness,
  CheckCircle2,
  Clock,
  FilePenLine,
  FileText,
  Info,
  Loader2,
  MapPin,
  MessageSquareText,
  Mic,
  RotateCcw,
  Search,
  Send,
  Sparkles,
} from "lucide-react";
import { apiRequest } from "@/lib/apiClient";
import {
  classifyAiError,
  filterJobsForPicker,
  getEngineDisclosure,
  mapInterviewEnums,
} from "@/lib/ai-studio-helpers";
import {
  formatElapsedSeconds,
  summarizeInterviewSession,
} from "@/lib/interview-room-helpers";

const DefaultLiveInterview = dynamic(() => import("./LiveInterview"), {
  ssr: false,
  loading: () => (
    <div role="status" className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-5 text-xs font-medium text-slate-600">
      <Loader2 className="size-4 animate-spin motion-reduce:animate-none text-indigo-600" aria-hidden="true" />
      <span>Đang tải phòng phỏng vấn giọng nói AI…</span>
    </div>
  ),
});

const LocalVoiceControls = dynamic(() => import("./LocalVoiceControls"), {
  ssr: false,
  loading: () => (
    <div role="status" className="flex items-center gap-2 rounded-2xl border border-sky-200 bg-sky-50/50 p-4 text-xs font-medium text-sky-900">
      <Loader2 className="size-4 animate-spin motion-reduce:animate-none text-[#329DD2]" aria-hidden="true" />
      <span>Đang tải điều khiển giọng nói cục bộ…</span>
    </div>
  ),
});

export default function AiInterviewRoom({
  LiveInterviewComponent,
  session,
  accessToken,
  cvId,
  currentCv,
  jobId,
  currentJob,
  jobs = [],
  onSelectJob,
  consent,
  allowance,
  allowanceFailed,
  onUsageChange,
  onError,
  onBackToOverview,
}) {
  const [interviewMode, setInterviewMode] = useState("text"); // "text" | "local_voice" | "voice" (Gemini Live)
  const [sessionInputMode, setSessionInputMode] = useState("text"); // "text" | "local_voice" inside active shared session
  const [localVoiceCap, setLocalVoiceCap] = useState({
    loaded: false,
    enabled: false,
    sttReady: false,
    ttsReady: false,
    ready: false,
  });
  const [interviewType, setInterviewType] = useState("Kết hợp");
  const [difficulty, setDifficulty] = useState("Thực tập");
  const [questionCount, setQuestionCount] = useState(3);
  const [showJobPicker, setShowJobPicker] = useState(false);
  const [jobQuery, setJobQuery] = useState("");

  // Text & Local Voice shared interview session state
  const [textSession, setTextSession] = useState(null);
  const [answerText, setAnswerText] = useState("");
  const [confirmAbandon, setConfirmAbandon] = useState(false);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [busy, setBusy] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const busyRef = useRef(false);
  const seqRef = useRef(0);
  const abortRef = useRef(null);

  useEffect(() => {
    if (!accessToken) return undefined;
    const ctrl = new AbortController();
    fetch("/api/local-voice/capabilities", {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: ctrl.signal,
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (ctrl.signal.aborted) return;
        setLocalVoiceCap({
          loaded: true,
          enabled: Boolean(data?.enabled),
          sttReady: Boolean(data?.sttReady),
          ttsReady: Boolean(data?.ttsReady),
          ready: Boolean(data?.ready),
        });
      })
      .catch(() => {
        if (!ctrl.signal.aborted) {
          setLocalVoiceCap({ loaded: true, enabled: false, sttReady: false, ttsReady: false, ready: false });
        }
      });
    return () => ctrl.abort();
  }, [accessToken]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const isTextSessionActive = Boolean(textSession && textSession.status === "IN_PROGRESS");
  const isTextSessionDone = Boolean(textSession && textSession.status !== "IN_PROGRESS");

  // Real elapsed timer while text session is in progress
  useEffect(() => {
    if (!isTextSessionActive) return undefined;
    const id = setInterval(() => {
      setElapsedSeconds((sec) => sec + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [isTextSessionActive]);

  const filteredJobs = useMemo(
    () => filterJobsForPicker(jobs, { query: jobQuery }),
    [jobs, jobQuery]
  );

  const nextPendingTurn = textSession?.messages?.find((m) => !m.candidateAnswer) || null;
  const resultSummary = useMemo(
    () => (isTextSessionDone ? summarizeInterviewSession(textSession, elapsedSeconds) : null),
    [isTextSessionDone, textSession, elapsedSeconds]
  );

  async function runInterviewAction(fn, { refreshUsage = true } = {}) {
    if (busyRef.current) return false;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const seq = ++seqRef.current;
    busyRef.current = true;
    setBusy(true);
    onError?.(null);
    try {
      await fn(controller.signal, () => seqRef.current !== seq);
      return true;
    } catch (err) {
      if (!controller.signal.aborted && seqRef.current === seq) {
        onError?.(classifyAiError(err));
      }
      return false;
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      if (seqRef.current === seq) {
        busyRef.current = false;
        if (!controller.signal.aborted) {
          setBusy(false);
          if (refreshUsage) onUsageChange?.();
        }
      }
    }
  }

  async function handleStartTextInterview() {
    if (!consent || !cvId || !jobId || isTextSessionActive) return;
    const enums = mapInterviewEnums(interviewType, difficulty);
    await runInterviewAction(async (signal, isStale) => {
      const created = await apiRequest("/api/ai/interviews", {
        session,
        method: "POST",
        idempotencyKey: crypto.randomUUID(),
        body: {
          cvId: Number(cvId),
          jobId: Number(jobId),
          interviewType: enums.interviewType,
          difficulty: enums.difficulty,
          questionCount,
        },
        signal,
      });
      if (isStale()) return;
      setElapsedSeconds(0);
      setSessionInputMode(interviewMode === "local_voice" && localVoiceCap.ready ? "local_voice" : "text");
      setTextSession(created);
      setAnswerText("");
      setConfirmAbandon(false);
      setConfirmFinish(false);
    });
  }

  async function handleSubmitTextAnswer(event) {
    event?.preventDefault?.();
    const trimmed = answerText.trim();
    if (!textSession || !trimmed || !nextPendingTurn) return;

    await runInterviewAction(async (signal, isStale) => {
      const updated = await apiRequest(`/api/ai/interviews/${textSession.id}/answers`, {
        session,
        method: "POST",
        body: { turnOrder: nextPendingTurn.turnOrder, answer: trimmed },
        signal,
      });
      if (isStale()) return;
      setTextSession(updated);
      setAnswerText("");
    });
  }

  async function handleEndTextInterview(abandon = false) {
    if (!textSession || textSession.status !== "IN_PROGRESS") return;
    await runInterviewAction(
      async (signal, isStale) => {
        const updated = await apiRequest(
          `/api/ai/interviews/${textSession.id}/${abandon ? "abandon" : "finish"}`,
          { session, method: "POST", signal }
        );
        if (isStale()) return;
        setTextSession(updated);
        setConfirmAbandon(false);
        setConfirmFinish(false);
      },
      { refreshUsage: false }
    );
  }

  const ActiveLiveInterview = LiveInterviewComponent || DefaultLiveInterview;
  const remainingInterviews = allowanceFailed ? null : allowance?.interviews?.remaining;
  const totalInterviews = allowanceFailed ? null : allowance?.interviews?.limit;
  const readyToStart = Boolean(consent && cvId && currentJob);
  const progressPct =
    textSession?.questionCount > 0
      ? Math.round((textSession.answeredCount / textSession.questionCount) * 100)
      : 0;

  return (
    <section id="interview" className="space-y-4">
      {/* ================= PRE-SESSION LOBBY (hidden while active/done text session) ================= */}
      {!textSession && (
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs space-y-5">
          {/* Header + Mode Switcher */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold text-[#12263F]">Phòng chuẩn bị luyện phỏng vấn</h2>
              <p className="mt-0.5 text-xs text-slate-600">
                Thiết lập vị trí, cấp độ và hình thức luyện tập trước khi bắt đầu phiên phỏng vấn thử.
              </p>
            </div>

            <div
              role="group"
              aria-label="Chế độ luyện phỏng vấn"
              data-testid="interview-mode-switcher"
              className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-slate-100/80 p-1 gap-1"
            >
              <button
                type="button"
                data-testid="mode-btn-text"
                aria-pressed={interviewMode === "text"}
                onClick={() => setInterviewMode("text")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  interviewMode === "text"
                    ? "bg-white text-[#12263F] shadow-2xs"
                    : "text-slate-600 hover:text-[#12263F]"
                }`}
              >
                <MessageSquareText className="size-3.5" aria-hidden="true" />
                <span>Văn bản (TEXT)</span>
              </button>
              <button
                type="button"
                data-testid="mode-btn-local-voice"
                aria-pressed={interviewMode === "local_voice"}
                disabled={!localVoiceCap.ready}
                title={
                  localVoiceCap.ready
                    ? "Phỏng vấn giọng nói cục bộ (Faster-Whisper & Piper, tuần tự)"
                    : "Chế độ giọng nói cục bộ chưa sẵn sàng hoặc đang tắt"
                }
                onClick={() => setInterviewMode("local_voice")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
                  interviewMode === "local_voice"
                    ? "bg-white text-[#0284C7] shadow-2xs"
                    : "text-slate-600 hover:text-[#12263F]"
                }`}
              >
                <Mic className="size-3.5" aria-hidden="true" />
                <span>Giọng nói cục bộ</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                    localVoiceCap.ready
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-slate-200 text-slate-600"
                  }`}
                >
                  {localVoiceCap.ready ? "Sẵn sàng" : "Chưa bật"}
                </span>
              </button>
              <button
                type="button"
                data-testid="mode-btn-gemini-live"
                aria-pressed={interviewMode === "voice"}
                onClick={() => setInterviewMode("voice")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  interviewMode === "voice"
                    ? "bg-white text-indigo-700 shadow-2xs"
                    : "text-slate-600 hover:text-[#12263F]"
                }`}
              >
                <Sparkles className="size-3.5" aria-hidden="true" />
                <span>Gemini Live</span>
              </button>
            </div>
          </div>

          {/* 3-Mode Comparison Strip */}
          <div className="grid gap-2.5 sm:grid-cols-3 text-[11px]">
            <div className={`rounded-xl border p-3 ${interviewMode === "text" ? "border-[#329DD2] bg-sky-50/40" : "border-slate-200/80 bg-slate-50/50"}`}>
              <p className="font-extrabold text-[#12263F]">1. Văn bản (TEXT)</p>
              <p className="mt-0.5 text-slate-600">Nhẹ nhất, không cần micro, xem góp ý ngay sau từng câu trả lời.</p>
            </div>
            <div className={`rounded-xl border p-3 ${interviewMode === "local_voice" ? "border-[#329DD2] bg-sky-50/40" : "border-slate-200/80 bg-slate-50/50"}`}>
              <p className="font-extrabold text-[#12263F]">2. Giọng nói cục bộ (LOCAL_VOICE)</p>
              <p className="mt-0.5 text-slate-600">
                Faster-Whisper &amp; Piper trên máy chủ cục bộ, tuần tự, bắt buộc duyệt bản chép lời, 0 chi phí Gemini.
              </p>
            </div>
            <div className={`rounded-xl border p-3 ${interviewMode === "voice" ? "border-indigo-400 bg-indigo-50/40" : "border-slate-200/80 bg-slate-50/50"}`}>
              <p className="font-extrabold text-[#12263F]">3. Đối thoại trực tiếp (GEMINI_LIVE)</p>
              <p className="mt-0.5 text-slate-600">Hội thoại thời gian thực qua Gemini Live (cần cấu hình API Key &amp; quota).</p>
            </div>
          </div>

          {/* Context Summary Cards: Job + CV + Quota */}
          <div className="grid gap-3 md:grid-cols-3">
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wide text-[#0369A1]">
                  <BriefcaseBusiness className="size-3.5" aria-hidden="true" />
                  Vị trí luyện tập
                </span>
                <button
                  type="button"
                  onClick={() => setShowJobPicker((v) => !v)}
                  className="text-[11px] font-bold text-[#0284C7] hover:underline cursor-pointer"
                >
                  {showJobPicker ? "Thu gọn" : "Đổi tin"}
                </button>
              </div>
              <p className="line-clamp-1 text-xs font-extrabold text-[#12263F]">
                {currentJob ? currentJob.title : "Chưa chọn tin tuyển dụng"}
              </p>
              <p className="line-clamp-1 text-[11px] text-slate-500">
                {currentJob?.companyName || "Chọn tin tuyển dụng mục tiêu"}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 space-y-1.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wide text-slate-600">
                <FileText className="size-3.5" aria-hidden="true" />
                CV sử dụng
              </span>
              <p className="line-clamp-1 text-xs font-extrabold text-[#12263F]">
                {currentCv ? currentCv.title : "Chưa có CV"}
              </p>
              <p className="text-[11px] text-slate-500">
                {currentCv?.version ? `Phiên bản v${currentCv.version}` : "Hãy chọn CV ở thanh ngữ cảnh"}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 space-y-1.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wide text-slate-600">
                <Sparkles className="size-3.5" aria-hidden="true" />
                Hạn mức &amp; Trạng thái
              </span>
              <p className="text-xs font-extrabold text-[#12263F]">
                {remainingInterviews != null && totalInterviews != null
                  ? `Còn ${remainingInterviews}/${totalInterviews} lượt phỏng vấn tháng`
                  : "Theo hạn mức tài khoản hiện tại"}
              </p>
              <p className="text-[11px] text-slate-500">
                {interviewMode === "text"
                  ? "Văn bản · Đánh giá theo quy tắc hệ thống"
                  : interviewMode === "local_voice"
                    ? "Giọng nói cục bộ · Faster-Whisper & Piper (tuần tự)"
                    : "Giọng nói · Gemini Live (tối đa 5 phút)"}
              </p>
            </div>
          </div>

          {/* Inline Searchable Job Switcher */}
          {showJobPicker && (
            <div className="space-y-2.5 rounded-xl border border-sky-200/80 bg-sky-50/30 p-3.5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <input
                  type="search"
                  value={jobQuery}
                  onChange={(e) => setJobQuery(e.target.value)}
                  placeholder="Tìm vị trí hoặc công ty để luyện phỏng vấn…"
                  aria-label="Tìm tin tuyển dụng để luyện phỏng vấn"
                  className="min-h-[36px] w-full rounded-xl border border-slate-200 bg-white pl-8 pr-3 text-xs text-slate-900 outline-none focus:border-[#329DD2]"
                />
              </div>
              <div className="grid gap-2 sm:grid-cols-2 max-h-56 overflow-y-auto pr-1">
                {filteredJobs.slice(0, 16).map((job) => {
                  const selected = String(job.id) === String(jobId);
                  return (
                    <button
                      key={job.id}
                      type="button"
                      onClick={() => {
                        onSelectJob?.(String(job.id));
                        setShowJobPicker(false);
                      }}
                      className={`flex flex-col items-start rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                        selected
                          ? "border-[#0284C7] bg-white ring-1 ring-[#0284C7]"
                          : "border-slate-200 bg-white hover:border-sky-300"
                      }`}
                    >
                      <span className="line-clamp-1 text-xs font-extrabold text-[#12263F]">{job.title}</span>
                      <span className="mt-0.5 line-clamp-1 text-[11px] font-semibold text-slate-600">{job.companyName}</span>
                      {job.location && (
                        <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-slate-500">
                          <MapPin className="size-3" aria-hidden="true" />
                          {job.location}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Real Backend Options ONLY */}
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="grid gap-1.5 text-xs font-bold text-slate-700">
              <span>Loại phỏng vấn</span>
              <select
                disabled={busy}
                value={interviewType}
                onChange={(e) => setInterviewType(e.target.value)}
                className="min-h-[40px] rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-medium text-slate-900 outline-none focus:border-[#329DD2] focus:bg-white"
              >
                <option value="Kết hợp">Kết hợp</option>
                <option value="Kỹ thuật">Kỹ thuật</option>
                <option value="Hành vi">Hành vi</option>
              </select>
            </label>

            <label className="grid gap-1.5 text-xs font-bold text-slate-700">
              <span>Cấp độ kinh nghiệm</span>
              <select
                disabled={busy}
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className="min-h-[40px] rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-medium text-slate-900 outline-none focus:border-[#329DD2] focus:bg-white"
              >
                <option value="Thực tập">Thực tập</option>
                <option value="Mới tốt nghiệp">Mới tốt nghiệp</option>
                <option value="Junior">Junior</option>
              </select>
            </label>

            {(interviewMode === "text" || interviewMode === "local_voice") && (
              <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                <span>Số lượng câu hỏi</span>
                <select
                  disabled={busy}
                  value={questionCount}
                  onChange={(e) => setQuestionCount(Number(e.target.value))}
                  className="min-h-[40px] rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-medium text-slate-900 outline-none focus:border-[#329DD2] focus:bg-white"
                >
                  <option value={3}>3 câu hỏi (nhanh)</option>
                  <option value={5}>5 câu hỏi (tiêu chuẩn)</option>
                </select>
              </label>
            )}
          </div>

          {!consent && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-950">
              <Info className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
              <span>Hãy bật quyền cho phép AI phân tích CV ở thanh ngữ cảnh phía trên trước khi bắt đầu.</span>
            </div>
          )}

          {/* Mode Body: Text / Local Voice shared session CTA vs Gemini Live Wrapper */}
          {interviewMode === "text" || interviewMode === "local_voice" ? (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <p className="text-xs text-slate-600">
                {interviewMode === "local_voice"
                  ? "Chế độ giọng nói cục bộ dùng chung phiên với Phỏng vấn văn bản. Micro chỉ bật khi bạn bấm 'Bắt đầu nói'."
                  : "Phỏng vấn văn bản không yêu cầu micro. Bạn có thể xem góp ý ngay sau từng câu trả lời."}
              </p>
              <button
                type="button"
                data-testid="start-interview-submit"
                disabled={busy || !readyToStart || (interviewMode === "local_voice" && !localVoiceCap.ready)}
                onClick={handleStartTextInterview}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#329DD2] px-6 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#2388BC] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              >
                {busy ? (
                  <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                ) : interviewMode === "local_voice" ? (
                  <Mic className="size-4" aria-hidden="true" />
                ) : (
                  <MessageSquareText className="size-4" aria-hidden="true" />
                )}
                <span>
                  {interviewMode === "local_voice"
                    ? "Bắt đầu phỏng vấn giọng nói cục bộ"
                    : "Bắt đầu luyện phỏng vấn"}
                </span>
              </button>
            </div>
          ) : (
            <div className="border-t border-slate-100 pt-4">
              <ActiveLiveInterview
                key={JSON.stringify([cvId, jobId, consent, interviewType, difficulty])}
                accessToken={accessToken}
                cvId={cvId}
                job={currentJob}
                consent={consent}
                interviewType={interviewType}
                difficulty={difficulty}
                remaining={remainingInterviews}
                onUsageChange={onUsageChange}
              />
            </div>
          )}
        </div>
      )}

      {/* ================= ACTIVE TEXT INTERVIEW ROOM ================= */}
      {isTextSessionActive && (
        <div className="space-y-4">
          {/* Compact Session Header */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wide text-[#0369A1]">
                  Phiên phỏng vấn văn bản đang diễn ra
                </p>
                <h2 className="truncate text-base font-extrabold text-[#12263F]">
                  {textSession.targetRole || currentJob?.title}
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 font-bold tabular-nums text-slate-700">
                  <Clock className="size-3.5 text-slate-400" aria-hidden="true" />
                  <span>{formatElapsedSeconds(elapsedSeconds)}</span>
                </span>
                <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 font-bold text-slate-700">
                  {textSession.answeredCount}/{textSession.questionCount} câu
                </span>
                <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700">
                  {getEngineDisclosure(textSession.engine).label}
                </span>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-[#329DD2] transition-all duration-300 motion-reduce:transition-none"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {/* Finish / Abandon Controls with Confirmation */}
            <div className="flex flex-wrap items-center justify-end gap-2 text-xs">
              {confirmFinish ? (
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5">
                  <span className="font-semibold text-emerald-950">Kết thúc &amp; xem tổng kết ngay?</span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleEndTextInterview(false)}
                    className="rounded-full bg-emerald-600 px-3 py-1 font-bold text-white hover:bg-emerald-700 cursor-pointer"
                  >
                    Xác nhận kết thúc
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmFinish(false)}
                    className="rounded-full border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700 cursor-pointer"
                  >
                    Hủy
                  </button>
                </div>
              ) : confirmAbandon ? (
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5">
                  <span className="font-semibold text-amber-950">Bạn chắc chắn muốn thoát phiên này?</span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleEndTextInterview(true)}
                    className="rounded-full bg-red-600 px-3 py-1 font-bold text-white hover:bg-red-700 cursor-pointer"
                  >
                    Thoát phiên
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmAbandon(false)}
                    className="rounded-full border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700 cursor-pointer"
                  >
                    Ở lại
                  </button>
                </div>
              ) : (
                <>
                  {textSession.answeredCount > 0 && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmFinish(true)}
                      className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-bold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                    >
                      Kết thúc &amp; tổng kết
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmAbandon(true)}
                    className="rounded-full border border-slate-200 bg-white px-3 py-1 font-semibold text-slate-600 hover:border-red-200 hover:text-red-700 cursor-pointer"
                  >
                    Thoát phiên
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Answered Turns History */}
          {(textSession.messages || []).some((m) => Boolean(m.candidateAnswer)) && (
            <div className="space-y-3">
              {(textSession.messages || [])
                .filter((m) => Boolean(m.candidateAnswer))
                .map((turn) => (
                  <article key={turn.turnOrder} className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-extrabold text-[#12263F]">
                        Câu {turn.turnOrder}
                        {turn.category ? ` · ${turn.category}` : ""}
                      </span>
                      {turn.score != null && (
                        <span className="rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11px] font-bold text-[#0369A1]">
                          Điểm tham khảo: {Math.round(Number(turn.score))}/100
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-bold text-slate-800">{turn.aiQuestion}</p>
                    <div className="rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
                      <span className="font-bold text-slate-500">Câu trả lời của bạn: </span>
                      {turn.candidateAnswer}
                    </div>
                    {turn.coaching && (
                      <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/40 p-3 text-xs space-y-1.5">
                        {turn.coaching.feedback && (
                          <p className="font-medium text-slate-800">{turn.coaching.feedback}</p>
                        )}
                        {turn.coaching.suggestions?.length > 0 && (
                          <ul className="list-disc space-y-1 pl-4 text-slate-700">
                            {turn.coaching.suggestions.map((tip, idx) => (
                              <li key={idx}>{tip}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </article>
                ))}
            </div>
          )}

          {/* Active Question Input Card (Shared by TEXT & LOCAL_VOICE) */}
          {nextPendingTurn ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-sky-200 bg-white p-5 shadow-2xs space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="rounded-full bg-sky-50 border border-sky-200 px-3 py-0.5 font-extrabold text-[#0369A1]">
                    Câu hỏi {nextPendingTurn.turnOrder}/{textSession.questionCount}
                    {nextPendingTurn.category ? ` · ${nextPendingTurn.category}` : ""}
                  </span>
                  {localVoiceCap.ready && (
                    <button
                      type="button"
                      data-testid="toggle-session-input-mode"
                      onClick={() =>
                        setSessionInputMode((cur) => (cur === "local_voice" ? "text" : "local_voice"))
                      }
                      className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-bold text-slate-700 hover:border-sky-200 hover:bg-sky-50 hover:text-[#0284C7] cursor-pointer"
                    >
                      {sessionInputMode === "local_voice" ? (
                        <>
                          <MessageSquareText className="size-3.5" aria-hidden="true" />
                          <span>Chuyển sang nhập văn bản</span>
                        </>
                      ) : (
                        <>
                          <Mic className="size-3.5" aria-hidden="true" />
                          <span>Dùng giọng nói cục bộ</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
                <p className="text-sm font-extrabold leading-relaxed text-[#12263F] sm:text-base">
                  {nextPendingTurn.aiQuestion}
                </p>

                {sessionInputMode === "local_voice" && localVoiceCap.ready ? (
                  <LocalVoiceControls
                    key={`${textSession.id}-${nextPendingTurn.turnOrder}`}
                    sessionId={textSession.id}
                    turnOrder={nextPendingTurn.turnOrder}
                    questionText={nextPendingTurn.aiQuestion}
                    jobTerms={(currentJob?.skills || []).map((s) => s.skillName || s.name).filter(Boolean)}
                    accessToken={accessToken}
                    answerText={answerText}
                    onAnswerTextChange={setAnswerText}
                    onConfirmSubmit={() => void handleSubmitTextAnswer()}
                    onSwitchToText={() => setSessionInputMode("text")}
                    submitting={busy}
                  />
                ) : (
                  <form onSubmit={handleSubmitTextAnswer} className="space-y-3">
                    <textarea
                      rows={4}
                      maxLength={8000}
                      disabled={busy}
                      value={answerText}
                      onChange={(e) => setAnswerText(e.target.value)}
                      placeholder="Nhập câu trả lời của bạn (nên nêu bối cảnh, hành động cụ thể và kết quả đạt được)…"
                      aria-label="Nhập câu trả lời phỏng vấn"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 text-xs leading-relaxed text-slate-900 outline-none focus:border-[#329DD2] focus:bg-white sm:text-sm"
                    />
                    <div className="sticky bottom-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/95 pt-1">
                      <span className="text-[11px] text-slate-500">
                        Nội dung trả lời sẽ được giữ nguyên nếu mất kết nối mạng.
                      </span>
                      <button
                        type="submit"
                        disabled={busy || !answerText.trim()}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#329DD2] px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#2388BC] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                      >
                        {busy ? (
                          <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                        ) : (
                          <Send className="size-3.5" aria-hidden="true" />
                        )}
                        <span>Gửi câu trả lời</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5">
              <p className="text-xs font-bold text-emerald-900">
                Bạn đã hoàn thành toàn bộ câu hỏi trong phiên này!
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleEndTextInterview(false)}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
              >
                <CheckCircle2 className="size-4" aria-hidden="true" />
                <span>Xem tổng kết phiên phỏng vấn</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* ================= INTERVIEW RESULTS EXPERIENCE ================= */}
      {isTextSessionDone && resultSummary && (
        <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wide text-emerald-700">
                {resultSummary.status === "COMPLETED" ? "Hoàn tất phiên luyện tập" : "Đã kết thúc sớm"}
              </p>
              <h2 className="mt-0.5 text-lg font-extrabold text-[#12263F]">
                Tổng kết phỏng vấn · {textSession.targetRole || currentJob?.title}
              </h2>
            </div>
            <span className="rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-[11px] font-bold text-slate-700">
              {getEngineDisclosure(resultSummary.engine).label}
            </span>
          </div>

          {/* Real Stats Grid */}
          <dl className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
              <dt className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Tiến độ trả lời</dt>
              <dd className="mt-1 text-lg font-extrabold tabular-nums text-[#12263F]">
                {resultSummary.answeredCount}/{resultSummary.questionCount} câu
              </dd>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
              <dt className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Thời gian luyện tập</dt>
              <dd className="mt-1 text-lg font-extrabold tabular-nums text-[#12263F]">
                {resultSummary.durationFormatted}
              </dd>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
              <dt className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Điểm tham khảo</dt>
              <dd className="mt-1 text-lg font-extrabold tabular-nums text-[#0369A1]">
                {resultSummary.hasScore ? `${resultSummary.overallScore}/100` : "Chưa có điểm tổng kết"}
              </dd>
            </div>
          </dl>

          {resultSummary.summaryFeedback && (
            <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-4">
              <h3 className="text-xs font-extrabold uppercase tracking-wide text-emerald-900">
                Nhận xét tổng quan
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-700 sm:text-sm">
                {resultSummary.summaryFeedback}
              </p>
            </div>
          )}

          {/* Per-Question Breakdown */}
          {resultSummary.answeredTurns.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-600">
                Chi tiết phản hồi từng câu
              </h3>
              {resultSummary.answeredTurns.map((turn) => (
                <div key={turn.turnOrder} className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-extrabold text-[#12263F]">
                      Câu {turn.turnOrder}
                      {turn.category ? ` · ${turn.category}` : ""}
                    </span>
                    {turn.score != null && (
                      <span className="font-bold text-[#0369A1]">{Math.round(Number(turn.score))}/100</span>
                    )}
                  </div>
                  <p className="font-semibold text-slate-800">{turn.aiQuestion}</p>
                  <p className="rounded-lg bg-white p-2.5 text-slate-700">
                    <strong>Trả lời:</strong> {turn.candidateAnswer}
                  </p>
                  {turn.coaching?.feedback && (
                    <p className="text-slate-700">
                      <strong>Nhận xét:</strong> {turn.coaching.feedback}
                    </p>
                  )}
                  {turn.coaching?.suggestions?.length > 0 && (
                    <ul className="list-disc space-y-1 pl-4 text-slate-700">
                      {turn.coaching.suggestions.map((tip, i) => (
                        <li key={i}>{tip}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          )}

          <p className="text-[11px] text-slate-500">
            Kết quả đánh giá chỉ mang tính chất luyện tập tham khảo, không phải kết quả phỏng vấn hoặc quyết định tuyển dụng chính thức.
          </p>

          {/* End-of-Session CTAs */}
          <div className="flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-4 text-xs">
            <button
              type="button"
              onClick={() => {
                setTextSession(null);
                setElapsedSeconds(0);
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#329DD2] px-4 py-2 font-bold text-white hover:bg-[#2388BC] cursor-pointer"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              <span>Luyện lại</span>
            </button>
            {currentJob?.slug && (
              <Link
                href={`/jobs/${currentJob.slug}`}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 font-bold text-slate-700 hover:border-sky-200 hover:text-[#0284C7]"
              >
                <BriefcaseBusiness className="size-3.5" aria-hidden="true" />
                <span>Xem lại công việc</span>
              </Link>
            )}
            {cvId && (
              <Link
                href={`/cv-templates/builder?cvId=${cvId}`}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 font-bold text-slate-700 hover:border-sky-200 hover:text-[#0284C7]"
              >
                <FilePenLine className="size-3.5" aria-hidden="true" />
                <span>Chỉnh sửa CV</span>
              </Link>
            )}
            <button
              type="button"
              onClick={onBackToOverview}
              className="ml-auto inline-flex items-center gap-1 font-bold text-slate-600 hover:text-[#0284C7] cursor-pointer"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              <span>Quay về AI Studio</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
