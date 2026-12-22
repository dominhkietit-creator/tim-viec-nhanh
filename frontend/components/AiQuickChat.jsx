"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { JOBS } from "@/lib/mockData";
import {
  evaluateSalaryNegotiation,
  getContextSuggestions,
} from "@/lib/copilotEngine";
import {
  CloseIcon,
  SparklesIcon,
  ArrowRightIcon,
  RefreshIcon,
  ShieldCheckIcon,
  ChatIcon,
  DollarIcon,
  MapPinIcon,
} from "./Icons";

const NEGOTIATION_JOBS = JOBS.slice(0, 5);

function renderFormattedText(text = "") {
  return text.split("\n").map((line, lineIdx) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <p key={lineIdx} className={lineIdx > 0 ? "mt-1" : ""}>
        {parts.map((part, pIdx) =>
          part.startsWith("**") && part.endsWith("**") ? (
            <strong key={pIdx} className="font-extrabold text-[#12263F]">
              {part.slice(2, -2)}
            </strong>
          ) : (
            <span key={pIdx}>{part}</span>
          )
        )}
      </p>
    );
  });
}

function makeWelcomeMessage(pathname) {
  if (pathname?.startsWith("/jobs")) {
    return {
      role: "ai",
      text: "Chào bạn! Mình là **AI Copilot JobConnect**. Bạn đang xem danh sách việc làm — cần mình lọc việc theo ngành/tỉnh, tra **khung lương theo học vấn** hay chuyển sang **Tập Deal Lương với HR ảo** không?",
      jobs: [],
      actions: [],
    };
  }
  if (pathname?.startsWith("/ai-studio")) {
    return {
      role: "ai",
      text: "Chào bạn! Ở **Trung tâm AI**, bạn có thể dán 1 câu CV vào đây để mình soi nhanh lỗi khuôn mẫu, hoặc hỏi mình về khung lương của bất kỳ doanh nghiệp nào!",
      jobs: [],
      actions: [],
    };
  }
  return {
    role: "ai",
    text: "Xin chào! Mình là **AI Copilot của Tìm Việc Nhanh**. Bạn có thể gõ hoặc bấm **Micro** nói tiếng Việt để tìm việc thật, tra khung lương theo học vấn hoặc tập deal lương với HR ảo!",
    jobs: [],
    actions: [],
  };
}

function makeNegotiationIntro(job) {
  const tierSummary = (job.salaryTiers || [])
    .map((t) => `• **${t.levelLabel}** (${t.educationLabel}): **${t.salaryText}**`)
    .join("\n");
  return {
    role: "ai",
    text: `Xin chào, mình là HR ảo của **${job.company}** phỏng vấn vị trí **${job.title}**.\n\nKhung lương công khai của chúng mình:\n${tierSummary}\n\n👉 *Câu hỏi HR:* Với trình độ học vấn và năng lực hiện tại, bạn kỳ vọng mức lương bao nhiêu và điều gì khiến bạn tự tin với con số đó?`,
    jobs: [],
    actions: [],
  };
}

export default function AiQuickChat() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState("copilot"); // "copilot" | "negotiate"
  const [messages, setMessages] = useState(() => [makeWelcomeMessage("/")]);
  const [negJobId, setNegJobId] = useState(NEGOTIATION_JOBS[1]?.id || NEGOTIATION_JOBS[0].id);
  const [negMessages, setNegMessages] = useState(() => [
    makeNegotiationIntro(NEGOTIATION_JOBS[1] || NEGOTIATION_JOBS[0]),
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState("");
  const endRef = useRef(null);
  const recognitionRef = useRef(null);

  const negJob = NEGOTIATION_JOBS.find((j) => j.id === negJobId) || NEGOTIATION_JOBS[0];
  const activeMessages = mode === "negotiate" ? negMessages : messages;
  const quickSuggestions = getContextSuggestions(pathname);

  // Listen to global open events from Home hero / 24-7 support buttons
  useEffect(() => {
    const onOpenEvent = (e) => {
      setOpen(true);
      if (e?.detail?.mode === "negotiate") {
        setMode("negotiate");
      }
    };
    window.addEventListener("jobconnect:open-chat", onOpenEvent);
    return () => window.removeEventListener("jobconnect:open-chat", onOpenEvent);
  }, []);

  // Smooth auto-scroll on new messages
  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [activeMessages, loading, open]);

  const handleReset = () => {
    setVoiceNote("");
    if (mode === "negotiate") {
      setNegMessages([makeNegotiationIntro(negJob)]);
    } else {
      setMessages([makeWelcomeMessage(pathname)]);
    }
  };

  const toggleVoiceInput = () => {
    setVoiceNote("");
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const SpeechRecognition =
      typeof window !== "undefined" &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SpeechRecognition) {
      setVoiceNote("Trình duyệt chưa hỗ trợ Micro (hãy dùng Chrome hoặc Edge).");
      return;
    }

    try {
      const rec = new SpeechRecognition();
      rec.lang = "vi-VN";
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onstart = () => setListening(true);
      rec.onend = () => setListening(false);
      rec.onerror = () => {
        setListening(false);
        setVoiceNote("Không nghe rõ hoặc chưa cấp quyền Micro.");
      };
      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || "";
        if (transcript.trim()) {
          setInput((prev) => (prev ? `${prev} ${transcript.trim()}` : transcript.trim()));
        }
      };
      recognitionRef.current = rec;
      rec.start();
    } catch {
      setListening(false);
      setVoiceNote("Không thể bật Micro lúc này.");
    }
  };

  const sendMessage = async (rawText) => {
    const trimmed = (rawText || "").trim();
    if (!trimmed || loading) return;
    setInput("");
    setVoiceNote("");

    if (mode === "negotiate") {
      const evalRes = evaluateSalaryNegotiation(negJob, trimmed);
      setNegMessages((prev) => [
        ...prev,
        { role: "user", text: trimmed },
        { role: "ai", text: evalRes.text, score: evalRes.score, jobs: [], actions: [] },
      ]);
      return;
    }

    const nextHistory = [...messages, { role: "user", text: trimmed }];
    setMessages(nextHistory);
    setLoading(true);

    try {
      const res = await fetch("/api/ai-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          pathname,
          history: nextHistory.slice(-6).map((m) => ({ role: m.role, text: m.text })),
        }),
      });
      const data = await res.json();

      if (data.switchMode === "negotiate") {
        setMode("negotiate");
      }

      setMessages((prev) => [
        ...prev,
        {
          role: "ai",
          text: data.text || "Mình đã nhận câu hỏi của bạn!",
          jobs: Array.isArray(data.jobs) ? data.jobs : [],
          actions: Array.isArray(data.actions) ? data.actions : [],
          engine: data.engine,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "ai",
          text: "Kết nối hơi chập chờn một chút — bạn thử gửi lại giúp mình nhé!",
          jobs: [],
          actions: [],
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  // Floating launcher button when closed
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Mở Trợ lý AI Copilot"
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2.5 rounded-full bg-brand-blue px-4 py-3 text-sm font-extrabold text-white shadow-xl shadow-brand-blue/35 transition-all hover:bg-brand-blue-hover hover:scale-[1.03] active:scale-[0.98] cursor-pointer"
      >
        <span className="relative flex h-7 w-7 items-center justify-center rounded-full bg-white/20">
          <SparklesIcon className="h-4 w-4" />
          <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-brand-red ring-2 ring-brand-blue" />
        </span>
        <span className="hidden sm:inline">AI Copilot 24/7</span>
      </button>
    );
  }

  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex w-[calc(100vw-2rem)] max-w-[430px] flex-col overflow-hidden rounded-3xl border border-brand-blue-border bg-surface shadow-2xl"
      style={{ maxHeight: "min(640px, calc(100vh - 2rem))" }}
    >
      {/* Header */}
      <div className="bg-brand-blue px-4 py-3.5 text-white">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20">
              <SparklesIcon className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-extrabold leading-tight">AI Copilot JobConnect</p>
              <p className="text-[11px] text-white/85">
                Hiểu dữ liệu việc làm thật · Hỗ trợ giọng nói
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleReset}
              title="Làm mới hội thoại"
              className="rounded-full p-1.5 text-white/85 hover:bg-white/15 hover:text-white cursor-pointer"
            >
              <RefreshIcon className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Đóng khung chat AI"
              className="rounded-full p-1.5 text-white/85 hover:bg-white/15 hover:text-white cursor-pointer"
            >
              <CloseIcon className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Mode Switcher Tabs */}
        <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-full bg-white/15 p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => setMode("copilot")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-full py-1.5 transition-colors cursor-pointer ${
              mode === "copilot"
                ? "bg-surface text-brand-blue-dark shadow-2xs"
                : "text-white/90 hover:text-white"
            }`}
          >
            <ChatIcon className="h-3.5 w-3.5" />
            Tìm việc & Hỏi đáp
          </button>
          <button
            type="button"
            onClick={() => setMode("negotiate")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-full py-1.5 transition-colors cursor-pointer ${
              mode === "negotiate"
                ? "bg-brand-red text-white shadow-2xs"
                : "text-white/90 hover:text-white"
            }`}
          >
            <DollarIcon className="h-3.5 w-3.5" />
            Tập Deal Lương
          </button>
        </div>
      </div>

      {/* Company Picker in Salary Negotiation Mode */}
      {mode === "negotiate" && (
        <div className="border-b border-line bg-brand-blue-soft/50 px-4 py-2.5">
          <p className="text-[11px] font-bold text-brand-blue-dark">
            Chọn doanh nghiệp để tập thương lượng lương với HR ảo:
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {NEGOTIATION_JOBS.map((j) => (
              <button
                key={j.id}
                type="button"
                onClick={() => {
                  setNegJobId(j.id);
                  setNegMessages([makeNegotiationIntro(j)]);
                }}
                className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                  negJobId === j.id
                    ? "bg-brand-blue text-white"
                    : "border border-brand-blue-border bg-surface text-brand-blue-dark hover:bg-brand-blue-soft"
                }`}
              >
                {j.company.replace(/^Công ty (TNHH )?/i, "")}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Messages Area */}
      <div className="flex-1 space-y-3 overflow-y-auto bg-canvas p-4">
        {activeMessages.map((msg, i) => (
          <div
            key={i}
            className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"}`}
          >
            <div
              className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs leading-5 ${
                msg.role === "user"
                  ? "bg-brand-blue font-medium text-white rounded-br-sm"
                  : "border border-line bg-surface text-ink-secondary rounded-bl-sm shadow-2xs"
              }`}
            >
              {msg.role === "user" ? msg.text : renderFormattedText(msg.text)}
            </div>

            {/* Interactive Mini Job Cards returned by Copilot */}
            {msg.jobs?.length > 0 && (
              <div className="mt-2 w-full max-w-[94%] space-y-2">
                {msg.jobs.map((job) => (
                  <Link
                    key={job.id}
                    href={job.href}
                    onClick={() => setOpen(false)}
                    className="block rounded-2xl border border-brand-blue-border bg-surface p-3 shadow-2xs transition-all hover:border-brand-blue hover:shadow-md"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-extrabold text-[#12263F]">
                          {job.title}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1 text-[11px] font-semibold text-ink-secondary">
                          <span className="truncate">{job.company}</span>
                          {job.verified && (
                            <ShieldCheckIcon className="h-3.5 w-3.5 shrink-0 text-brand-blue" />
                          )}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-brand-blue-soft px-2 py-0.5 font-mono text-[10px] font-extrabold text-brand-blue-dark">
                        AI {job.matchScore}%
                      </span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                      <span className="font-extrabold text-brand-blue-dark">{job.salary}</span>
                      <span className="inline-flex items-center gap-0.5 text-ink-muted">
                        <MapPinIcon className="h-3 w-3" />
                        {job.location}
                      </span>
                      <span className="text-ink-muted">
                        {job.minEducationLabel} · {job.tierCount} bậc lương
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}

            {/* Action Buttons */}
            {msg.actions?.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {msg.actions.map((act) => (
                  <Link
                    key={act.href + act.label}
                    href={act.href}
                    onClick={() => setOpen(false)}
                    className="inline-flex items-center gap-1 rounded-full bg-brand-red-soft px-3 py-1 text-[11px] font-extrabold text-brand-red border border-brand-red-border hover:bg-brand-red hover:text-white transition-colors"
                  >
                    {act.label}
                    <ArrowRightIcon className="h-3 w-3" />
                  </Link>
                ))}
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="flex justify-start">
            <div className="inline-flex items-center gap-1.5 rounded-2xl border border-line bg-surface px-4 py-2.5 text-xs font-semibold text-ink-muted">
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-blue" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-blue [animation-delay:120ms]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-blue [animation-delay:240ms]" />
            </div>
          </div>
        )}

        {/* Contextual Quick Prompts */}
        {mode === "copilot" && !loading && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {quickSuggestions.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => sendMessage(q)}
                className="rounded-full border border-brand-blue-border bg-brand-blue-soft px-3 py-1 text-[11px] font-semibold text-brand-blue-dark hover:bg-brand-blue hover:text-white transition-colors cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Input Form with Vietnamese Voice Mic */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage(input);
        }}
        className="border-t border-line bg-surface p-3"
      >
        {voiceNote && (
          <p className="mb-1.5 px-1 text-[11px] font-semibold text-brand-red">{voiceNote}</p>
        )}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleVoiceInput}
            title={listening ? "Đang nghe tiếng Việt... Bấm để dừng" : "Nói bằng Micro tiếng Việt"}
            aria-label="Nhập bằng giọng nói"
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-all cursor-pointer ${
              listening
                ? "animate-pulse border-brand-red bg-brand-red text-white"
                : "border-line bg-canvas text-ink-secondary hover:border-brand-blue hover:text-brand-blue"
            }`}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-4 w-4"
            >
              <rect x="9" y="2" width="6" height="11" rx="3" />
              <path d="M5 10a7 7 0 0 0 14 0" />
              <line x1="12" y1="17" x2="12" y2="22" />
            </svg>
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              listening
                ? "Đang nghe giọng nói của bạn..."
                : mode === "negotiate"
                ? "Trả lời HR về mức lương bạn kỳ vọng..."
                : "Hỏi tìm việc, khung lương hoặc dán câu CV..."
            }
            className="flex-1 rounded-full border border-line bg-canvas px-3.5 py-2 text-xs font-medium text-ink outline-none focus:border-brand-blue focus:bg-surface"
          />

          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="rounded-full bg-brand-red px-4 py-2 text-xs font-bold text-white hover:bg-brand-red-hover disabled:opacity-50 cursor-pointer"
          >
            Gửi
          </button>
        </div>

        <div className="mt-2 flex items-center justify-between px-1 text-[11px]">
          <span className="text-ink-muted">Chấm điểm CV 6 tiêu chí & AI Mentor</span>
          <Link
            href="/ai-studio?tab=cv"
            onClick={() => setOpen(false)}
            className="inline-flex items-center gap-1 font-bold text-brand-blue hover:underline"
          >
            Mở Trợ lý AI
            <ArrowRightIcon className="h-3 w-3" />
          </Link>
        </div>
      </form>
    </div>
  );
}
