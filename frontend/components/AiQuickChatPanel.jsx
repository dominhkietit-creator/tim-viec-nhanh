"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { JOBS } from "@/lib/mockData";
import { getContextSuggestions } from "@/lib/copilotEngine";
import { apiRequest } from "@/lib/apiClient";
import { classifyAiError } from "@/lib/ai-studio-helpers";
import { useSession } from "@/lib/hooks";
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
      text: "Chào bạn! Mình là **Trợ lý nghề nghiệp Tìm Việc Nhanh**. Bạn có thể hỏi nhanh về cách chuẩn bị CV theo tin tuyển dụng, định hướng phỏng vấn hoặc tập thương lượng lương.",
      jobs: [],
      actions: [],
    };
  }
  if (pathname?.startsWith("/ai-studio")) {
    return {
      role: "ai",
      text: "Chào bạn! Bạn có thể dán một đoạn mô tả kinh nghiệm trong CV để nhận gợi ý diễn đạt súc tích hơn, hoặc đặt câu hỏi nhanh về kỹ năng ứng tuyển.",
      jobs: [],
      actions: [],
    };
  }
  return {
    role: "ai",
    text: "Xin chào! Mình là **Trợ lý nghề nghiệp Tìm Việc Nhanh**. Bạn có thể nhập câu hỏi hoặc dùng **Micro** để trao đổi nhanh về CV, kỹ năng và phỏng vấn.",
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

export default function AiQuickChatPanel({ open, mode, onModeChange, onClose }) {
  const session = useSession();
  return (
    <ChatPanelInner
      key={session?.id ?? "guest"}
      session={session}
      open={open}
      mode={mode}
      setMode={onModeChange}
      onClose={onClose}
    />
  );
}

function ChatPanelInner({ session, open, mode, setMode, onClose }) {
  const pathname = usePathname();
  const canChat = session?.role === "CANDIDATE" && Boolean(session.accessToken);
  const [messages, setMessages] = useState(() => [makeWelcomeMessage(pathname || "/")]);
  const [negJobId, setNegJobId] = useState(NEGOTIATION_JOBS[1]?.id || NEGOTIATION_JOBS[0].id);
  const [negMessages, setNegMessages] = useState(() => [
    makeNegotiationIntro(NEGOTIATION_JOBS[1] || NEGOTIATION_JOBS[0]),
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState("");
  const [copiedIdx, setCopiedIdx] = useState(null);
  const endRef = useRef(null);
  const recognitionRef = useRef(null);
  const abortRef = useRef(null);

  const negJob = NEGOTIATION_JOBS.find((j) => j.id === negJobId) || NEGOTIATION_JOBS[0];
  const activeMessages = mode === "negotiate" ? negMessages : messages;
  const quickSuggestions = getContextSuggestions(pathname);

  // Stop active voice recognition when panel closes
  useEffect(() => {
    if (!open && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore SpeechRecognition stop errors when already stopped
      }
      recognitionRef.current = null;
    }
  }, [open]);

  // Cleanup voice recognition and in-flight chat request on unmount
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort?.();
          recognitionRef.current.stop?.();
        } catch {
          // Ignore SpeechRecognition cleanup errors
        }
        recognitionRef.current = null;
      }
      if (abortRef.current) {
        abortRef.current.abort();
        abortRef.current = null;
      }
    };
  }, []);

  // Smooth auto-scroll on new messages
  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [activeMessages, loading, open]);

  if (!open) return null;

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
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore stop errors
      }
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
    if (!trimmed || loading || !canChat) return;
    setInput("");
    setVoiceNote("");

    const setHistory = mode === "negotiate" ? setNegMessages : setMessages;
    setHistory([...activeMessages, { role: "user", text: trimmed }]);
    setLoading(true);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const data = await apiRequest("/api/ai-chat", {
        method: "POST",
        session,
        signal: controller.signal,
        body: { message: trimmed, pathname, mode, jobId: negJobId, history: activeMessages.slice(-6) },
      });

      if (controller.signal.aborted) return;

      if (data.switchMode === "negotiate") {
        setMode("negotiate");
      }

      setHistory((prev) => [
        ...prev,
        {
          role: "ai",
          text: data.text || "Mình đã nhận câu hỏi của bạn!",
          jobs: Array.isArray(data.jobs) ? data.jobs : [],
          actions: Array.isArray(data.actions) ? data.actions : [],
          engine: data.engine,
        },
      ]);
    } catch (error) {
      if (controller.signal.aborted) return;
      const classified = classifyAiError(error);
      setHistory(activeMessages);
      setInput(trimmed);
      setVoiceNote(classified.message);
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  };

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
              <p className="text-sm font-extrabold leading-tight">Trợ lý nghề nghiệp AI</p>
              <p className="text-[11px] text-white/85">
                Hỗ trợ CV, phỏng vấn &amp; thương lượng lương
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleReset}
              disabled={loading}
              title="Làm mới hội thoại"
              className="rounded-full p-1.5 text-white/85 hover:bg-white/15 hover:text-white cursor-pointer"
            >
              <RefreshIcon className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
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
                disabled={loading}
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
              {msg.role === "ai" && i > 0 && msg.text && (
                <div className="mt-2 flex items-center justify-end border-t border-slate-100 pt-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard?.writeText(msg.text);
                        setCopiedIdx(i);
                        setTimeout(() => setCopiedIdx((cur) => (cur === i ? null : cur)), 1800);
                      } catch {
                        // Ignore clipboard failures in restricted environments
                      }
                    }}
                    className="text-[10px] font-bold text-slate-500 hover:text-brand-blue cursor-pointer"
                  >
                    {copiedIdx === i ? "Đã sao chép" : "Sao chép"}
                  </button>
                </div>
              )}
            </div>

            {/* Interactive Mini Job Cards returned by Copilot */}
            {msg.jobs?.length > 0 && (
              <div className="mt-2 w-full max-w-[94%] space-y-2">
                {msg.jobs.map((job) => (
                  <Link
                    key={job.id}
                    href={job.href}
                    onClick={onClose}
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
                    onClick={onClose}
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
        {mode === "copilot" && canChat && !loading && (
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
        {!canChat && (
          <p className="mb-2 text-xs">
            {session ? "Trợ lý AI dành cho tài khoản ứng viên." : (
              <Link href={`/login?next=${encodeURIComponent(pathname)}`} className="font-bold text-brand-blue hover:underline">
                Đăng nhập để trò chuyện với AI
              </Link>
            )}
          </p>
        )}
        {voiceNote && (
          <p role="status" className="mb-1.5 px-1 text-[11px] font-semibold text-brand-red">{voiceNote}</p>
        )}
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!canChat || loading}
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
            disabled={!canChat || loading}
            maxLength={1200}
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
            disabled={!canChat || loading || !input.trim()}
            className="rounded-full bg-brand-red px-4 py-2 text-xs font-bold text-white hover:bg-brand-red-hover disabled:opacity-50 cursor-pointer"
          >
            Gửi
          </button>
        </div>

        <div className="mt-2 flex items-center justify-between px-1 text-[11px]">
          <span className="text-ink-muted">Góp ý CV và luyện phỏng vấn</span>
          <Link
            href="/ai-studio?tab=cv"
            onClick={onClose}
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
