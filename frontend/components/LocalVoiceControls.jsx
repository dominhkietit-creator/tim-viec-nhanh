"use client";

import Image from "next/image";
import { useEffect, useReducer, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  MessageSquareText,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Square,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  LOCAL_VOICE_STATES,
  classifyLocalVoiceError,
  createInitialVoiceState,
  detectBrowserAudioSupport,
  localVoiceReducer,
} from "@/lib/local-voice-client";
import { recordInterviewAnswer } from "@/lib/interview-recording";

export const HUMAN_SPEECH_TEST_SENTENCES = [
  "Xin chào, tôi là kỹ sư phần mềm với hai năm kinh nghiệm phát triển ứng dụng web.",
  "Trong dự án gần nhất, tôi phụ trách thiết kế API và tối ưu hiệu năng cơ sở dữ liệu.",
  "Tôi sử dụng Java và Spring Boot để xây dựng các dịch vụ backend ổn định.",
  "Hệ thống áp dụng kiến trúc Microservices giúp các nhóm phát triển và triển khai độc lập.",
  "Chúng tôi dùng RabbitMQ để xử lý hàng đợi gửi email thông báo bất đồng bộ.",
  "Tôi đã đóng gói ứng dụng bằng Docker và tìm hiểu cách vận hành với Kubernetes.",
  "Tôi làm việc với PostgreSQL và tối ưu truy vấn SQL bằng chỉ mục phù hợp.",
  "Khi REST API phản hồi chậm, tôi kiểm tra log, caching và truy vấn database.",
  "Trong dự án thương mại điện tử, tôi phối hợp cùng đội frontend, QA và BA từ giai đoạn phân tích yêu cầu đến kiểm thử tích hợp, giúp giảm lỗi phát sinh và rút ngắn thời gian bàn giao.",
  "Tôi phụ trách chăm sóc khách hàng doanh nghiệp, lắng nghe phản hồi và theo dõi chỉ tiêu doanh số hàng quý.",
];

function stateLabel(status) {
  switch (status) {
    case LOCAL_VOICE_STATES.REQUESTING_PERMISSION:
      return "Đang xin quyền micro…";
    case LOCAL_VOICE_STATES.RECORDING:
      return "Đang thu âm câu trả lời";
    case LOCAL_VOICE_STATES.TRANSCRIBING:
      return "Đang chuyển giọng nói thành văn bản (Faster-Whisper)…";
    case LOCAL_VOICE_STATES.REVIEW_TRANSCRIPT:
      return "Vui lòng kiểm tra & xác nhận bản chép lời";
    case LOCAL_VOICE_STATES.SUBMITTING_ANSWER:
      return "Đang gửi câu trả lời vào Interview Engine…";
    case LOCAL_VOICE_STATES.GENERATING_AUDIO:
      return "Đang tạo giọng đọc câu hỏi (Piper TTS)…";
    case LOCAL_VOICE_STATES.PLAYING_AUDIO:
      return "Đang phát câu hỏi — tạm khóa ghi âm";
    case LOCAL_VOICE_STATES.ERROR:
      return "Tạm gián đoạn giọng nói — có thể chuyển sang nhập văn bản";
    case LOCAL_VOICE_STATES.CANCELLED:
      return "Đã hủy lượt ghi âm";
    case LOCAL_VOICE_STATES.COMPLETED:
      return "Đã hoàn tất phiên phỏng vấn";
    default:
      return "Sẵn sàng (chế độ tuần tự)";
  }
}

export default function LocalVoiceControls({
  sessionId,
  turnOrder,
  questionText,
  jobTerms = [],
  accessToken,
  answerText,
  onAnswerTextChange,
  onConfirmSubmit,
  onSwitchToText,
  submitting = false,
}) {
  const [voiceState, dispatch] = useReducer(
    localVoiceReducer,
    createInitialVoiceState(sessionId, turnOrder ?? 0)
  );
  const [recordSec, setRecordSec] = useState(0);
  const [showSelfTest, setShowSelfTest] = useState(false);

  const micRef = useRef(null);
  const recCaptureRef = useRef(null);
  const sttAbortRef = useRef(null);
  const ttsAbortRef = useRef(null);
  const audioRef = useRef(null);
  const audioUrlRef = useRef(null);
  const recTimerRef = useRef(null);
  const turnTokenRef = useRef(voiceState.turnToken);

  useEffect(() => {
    turnTokenRef.current = voiceState.turnToken;
  }, [voiceState.turnToken]);

  function stopAudioPlayback() {
    ttsAbortRef.current?.abort();
    ttsAbortRef.current = null;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
  }

  function closeMicResources(resetCounter = true) {
    clearInterval(recTimerRef.current);
    recTimerRef.current = null;
    if (resetCounter) setRecordSec(0);
    recCaptureRef.current?.abort();
    recCaptureRef.current = null;
    const mic = micRef.current;
    micRef.current = null;
    mic?.stream?.getTracks().forEach((t) => t.stop());
    if (mic?.context && mic.context.state !== "closed") {
      void mic.context.close().catch(() => {});
    }
  }

  // Release external audio/mic/fetch resources on unmount or turn change
  useEffect(() => {
    return () => {
      stopAudioPlayback();
      sttAbortRef.current?.abort();
      sttAbortRef.current = null;
      closeMicResources(false);
    };
  }, [sessionId, turnOrder]);

  async function handlePlayQuestion(customText) {
    const textToSpeak = String(customText || questionText || "").trim();
    if (!textToSpeak || !accessToken) return;
    if (voiceState.status === LOCAL_VOICE_STATES.RECORDING) return;

    stopAudioPlayback();
    const token = turnTokenRef.current + 1;
    dispatch({ type: "BEGIN_TTS" });
    const controller = new AbortController();
    ttsAbortRef.current = controller;

    try {
      const res = await fetch("/api/interview-voice", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ text: textToSpeak.slice(0, 1200) }),
        signal: controller.signal,
      });
      if (!res.ok) {
        const info = classifyLocalVoiceError(res.status);
        dispatch({ type: "VOICE_ERROR", code: info.code, message: info.message });
        return;
      }
      const blob = await res.blob();
      if (controller.signal.aborted) return;

      const url = URL.createObjectURL(blob);
      audioUrlRef.current = url;
      const audio = new Audio(url);
      audioRef.current = audio;

      audio.onended = () => {
        stopAudioPlayback();
        dispatch({ type: "TTS_ENDED", turnToken: token });
      };
      audio.onerror = () => {
        stopAudioPlayback();
        dispatch({
          type: "VOICE_ERROR",
          code: "PLAYBACK_FAILED",
          message: "Không thể phát âm thanh câu hỏi. Bạn vẫn có thể đọc câu hỏi bằng văn bản bên trên.",
        });
      };

      dispatch({ type: "TTS_PLAYING", turnToken: token });
      await audio.play();
    } catch (err) {
      if (controller.signal.aborted) return;
      const info = classifyLocalVoiceError(err);
      dispatch({ type: "VOICE_ERROR", code: info.code, message: info.message });
    }
  }

  function handleStopPlayback() {
    stopAudioPlayback();
    dispatch({ type: "TTS_ENDED", turnToken: turnTokenRef.current });
  }

  async function handleStartRecording() {
    if (
      voiceState.status === LOCAL_VOICE_STATES.PLAYING_AUDIO ||
      voiceState.status === LOCAL_VOICE_STATES.GENERATING_AUDIO ||
      voiceState.status === LOCAL_VOICE_STATES.TRANSCRIBING ||
      voiceState.status === LOCAL_VOICE_STATES.RECORDING ||
      submitting
    ) {
      return;
    }

    const support = detectBrowserAudioSupport(window);
    if (!support.supported) {
      dispatch({
        type: "VOICE_ERROR",
        code: support.reason || "UNSUPPORTED_BROWSER",
        message:
          support.reason === "INSECURE_CONTEXT"
            ? "Trình duyệt yêu cầu HTTPS hoặc localhost để sử dụng micro. Hãy chuyển sang nhập văn bản."
            : "Trình duyệt hiện không hỗ trợ ghi âm MediaRecorder. Hãy dùng chế độ Phỏng vấn văn bản.",
      });
      return;
    }

    dispatch({ type: "REQUEST_PERMISSION" });
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const context = new AudioCtx();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      micRef.current = { context, stream };
      dispatch({ type: "PERMISSION_GRANTED" });

      const recToken = turnTokenRef.current + 1;
      dispatch({ type: "START_RECORDING" });
      setRecordSec(0);
      recTimerRef.current = setInterval(() => setRecordSec((s) => s + 1), 1000);

      // Pre-warm Whisper worker while user speaks (best-effort)
      void fetch("/api/interview-transcript", {
        method: "PUT",
        headers: { Authorization: `Bearer ${accessToken}` },
      }).catch(() => {});

      recCaptureRef.current = recordInterviewAnswer(stream, context, {
        automatic: false,
        onStop: (blob) => {
          closeMicResources();
          void handleTranscribeBlob(blob, recToken);
        },
        onError: () => {
          closeMicResources();
          dispatch({
            type: "VOICE_ERROR",
            code: "RECORD_ERROR",
            message: "Ghi âm gặp sự cố thiết bị. Nội dung nháp của bạn vẫn được giữ nguyên.",
          });
        },
      });
    } catch (err) {
      closeMicResources();
      const msg =
        err?.name === "NotAllowedError"
          ? "Trình duyệt đã từ chối quyền micro. Bạn có thể cấp quyền lại hoặc chuyển ngay sang nhập văn bản."
          : err?.name === "NotFoundError"
            ? "Không tìm thấy micro trên thiết bị. Hãy dùng chế độ Phỏng vấn văn bản."
            : "Không thể khởi động micro. Hãy kiểm tra thiết bị hoặc chuyển sang nhập văn bản.";
      dispatch({ type: "PERMISSION_DENIED", message: msg });
    }
  }

  function handleStopRecording() {
    if (voiceState.status !== LOCAL_VOICE_STATES.RECORDING) return;
    dispatch({ type: "STOP_RECORDING_AND_TRANSCRIBE" });
    recCaptureRef.current?.stop();
  }

  function handleCancelRecording() {
    closeMicResources();
    sttAbortRef.current?.abort();
    sttAbortRef.current = null;
    dispatch({ type: "CANCEL" });
  }

  async function handleTranscribeBlob(blob, expectedToken) {
    if (!blob || blob.size === 0) {
      dispatch({
        type: "VOICE_ERROR",
        code: "EMPTY_RECORDING",
        message: "Đoạn ghi âm trống. Bạn có thể ghi âm lại hoặc nhập câu trả lời bằng văn bản.",
      });
      return;
    }

    sttAbortRef.current?.abort();
    const controller = new AbortController();
    sttAbortRef.current = controller;

    try {
      const safeTerms = jobTerms.slice(0, 12).join(",");
      const mime = (blob.type || "audio/webm").split(";")[0];
      const res = await fetch("/api/interview-transcript", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": mime,
          ...(safeTerms ? { "X-Interview-Terms": encodeURIComponent(safeTerms) } : {}),
        },
        body: blob,
        signal: controller.signal,
      });

      if (!res.ok) {
        const info = classifyLocalVoiceError(res.status);
        dispatch({ type: "VOICE_ERROR", code: info.code, message: info.message });
        return;
      }

      const json = await res.json().catch(() => ({}));
      if (controller.signal.aborted) return;

      const text = String(json?.text || "").trim();
      dispatch({ type: "TRANSCRIPT_RECEIVED", turnToken: expectedToken, text });
      if (text) {
        onAnswerTextChange?.(answerText?.trim() ? `${answerText.trim()} ${text}` : text);
      } else {
        dispatch({
          type: "VOICE_ERROR",
          code: "EMPTY_TRANSCRIPT",
          message: "Không nhận diện được lời nói rõ ràng trong đoạn thu âm. Bạn có thể ghi âm lại hoặc gõ trực tiếp.",
        });
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      const info = classifyLocalVoiceError(err);
      dispatch({ type: "VOICE_ERROR", code: info.code, message: info.message });
    }
  }

  const isPlaying = voiceState.status === LOCAL_VOICE_STATES.PLAYING_AUDIO;
  const isGeneratingTts = voiceState.status === LOCAL_VOICE_STATES.GENERATING_AUDIO;
  const isRecording = voiceState.status === LOCAL_VOICE_STATES.RECORDING;
  const isTranscribing = voiceState.status === LOCAL_VOICE_STATES.TRANSCRIBING;
  const isReviewing = voiceState.status === LOCAL_VOICE_STATES.REVIEW_TRANSCRIPT;

  return (
    <div
      data-testid="local-voice-panel"
      className="rounded-2xl border border-sky-200/90 bg-gradient-to-b from-sky-50/40 to-white p-4 sm:p-5 space-y-4"
    >
      {/* Immersive Mascot + Turn-Based Status Header */}
      <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center">
        <div
          className={`relative shrink-0 overflow-hidden rounded-2xl border bg-white p-2 shadow-2xs transition-colors ${
            isRecording
              ? "border-red-300 ring-2 ring-red-200/70"
              : isPlaying
                ? "border-sky-300 ring-2 ring-sky-200/70"
                : "border-slate-200"
          }`}
        >
          <Image
            src="/images/hero-ai-mascot.webp"
            alt="Linh vật AI phỏng vấn Tìm Việc Nhanh"
            width={180}
            height={180}
            className="size-32 object-contain sm:size-44"
          />
          <span
            data-testid="local-voice-state-badge"
            className={`absolute bottom-1.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[10px] font-extrabold shadow-2xs ${
              isRecording
                ? "bg-red-600 text-white"
                : isPlaying
                  ? "bg-[#329DD2] text-white"
                  : isTranscribing || isGeneratingTts
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-800/90 text-white"
            }`}
          >
            {voiceState.status}
          </span>
        </div>

        <div className="min-w-0 flex-1 space-y-2 text-center sm:text-left">
          <p className="text-xs font-extrabold uppercase tracking-wide text-[#0369A1]">
            Phỏng vấn giọng nói cục bộ · Tuần tự (Turn-Based)
          </p>
          <p className="text-sm font-bold text-[#12263F]">{stateLabel(voiceState.status)}</p>
          <p className="text-[11px] leading-relaxed text-slate-600">
            Âm thanh được xử lý trên máy chủ cục bộ (Faster-Whisper &amp; Piper), không lưu file ghi âm và không gửi sang Gemini. Bạn luôn kiểm tra và chỉnh sửa bản chép lời trước khi nộp.
          </p>

          {/* Primary Voice Controls */}
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1 sm:justify-start">
            {!isRecording ? (
              <button
                type="button"
                data-testid="lv-start-record"
                disabled={isPlaying || isGeneratingTts || isTranscribing || submitting}
                onClick={() => void handleStartRecording()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#329DD2] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#2388BC] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              >
                <Mic className="size-4" aria-hidden="true" />
                <span>{isReviewing ? "Ghi âm bổ sung" : "Bắt đầu nói"}</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  data-testid="lv-stop-record"
                  onClick={handleStopRecording}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-red-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-red-700 cursor-pointer"
                >
                  <Square className="size-3.5" aria-hidden="true" />
                  <span>
                    Dừng &amp; Chép lời ({String(Math.floor(recordSec / 60)).padStart(2, "0")}:
                    {String(recordSec % 60).padStart(2, "0")} / 01:30)
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleCancelRecording}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <MicOff className="size-3.5" aria-hidden="true" />
                  <span>Hủy</span>
                </button>
              </>
            )}

            {isPlaying ? (
              <button
                type="button"
                data-testid="lv-stop-tts"
                onClick={handleStopPlayback}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-sky-300 bg-sky-50 px-3.5 py-2 text-xs font-bold text-sky-900 hover:bg-sky-100 cursor-pointer"
              >
                <VolumeX className="size-4" aria-hidden="true" />
                <span>Dừng đọc</span>
              </button>
            ) : (
              <button
                type="button"
                data-testid="lv-play-tts"
                disabled={isRecording || isGeneratingTts || isTranscribing}
                onClick={() => void handlePlayQuestion()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-[#12263F] hover:border-sky-200 hover:bg-sky-50 disabled:opacity-50 cursor-pointer"
              >
                {isGeneratingTts ? (
                  <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                ) : (
                  <Volume2 className="size-4" aria-hidden="true" />
                )}
                <span>Nghe câu hỏi (Piper)</span>
              </button>
            )}

            <button
              type="button"
              data-testid="lv-switch-text"
              onClick={() => {
                stopAudioPlayback();
                closeMicResources();
                dispatch({ type: "SWITCH_TO_TEXT" });
                onSwitchToText?.();
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:border-slate-300 cursor-pointer"
            >
              <MessageSquareText className="size-3.5" aria-hidden="true" />
              <span>Chuyển sang nhập văn bản</span>
            </button>
          </div>
        </div>
      </div>

      {/* Transcribing indicator */}
      {isTranscribing && (
        <div
          role="status"
          data-testid="lv-transcribing-banner"
          className="flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-2.5 text-xs font-semibold text-indigo-900"
        >
          <Loader2 className="size-4 animate-spin motion-reduce:animate-none shrink-0" aria-hidden="true" />
          <span>Đang nhận dạng giọng nói bằng Faster-Whisper (cục bộ)… Không đóng trang lúc này.</span>
        </div>
      )}

      {/* Voice Error Banner with instant Text Fallback */}
      {voiceState.lastError && (
        <div
          role="alert"
          data-testid="lv-error-banner"
          className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/90 px-3.5 py-2.5 text-xs text-amber-950"
        >
          <div className="flex items-start gap-2 min-w-0 flex-1">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
            <span>{voiceState.lastError.message}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              dispatch({ type: "SWITCH_TO_TEXT" });
              onSwitchToText?.();
            }}
            className="rounded-full bg-amber-700 px-3 py-1 text-[11px] font-bold text-white hover:bg-amber-800 cursor-pointer"
          >
            Nhập văn bản ngay
          </button>
        </div>
      )}

      {/* Mandatory Transcript Review & Edit Box (Never Auto-Submitted) */}
      <div className="space-y-2 border-t border-slate-100 pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="lv-transcript-editor" className="text-xs font-extrabold text-[#12263F]">
            Bản chép lời câu trả lời (kiểm tra &amp; chỉnh sửa trước khi nộp)
          </label>
          {isReviewing && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
              <CheckCircle2 className="size-3" aria-hidden="true" />
              Chưa gửi · Bạn có thể sửa tự do
            </span>
          )}
        </div>

        <textarea
          id="lv-transcript-editor"
          data-testid="lv-transcript-editor"
          rows={4}
          maxLength={8000}
          disabled={submitting}
          value={answerText}
          onChange={(e) => onAnswerTextChange?.(e.target.value)}
          placeholder="Nhấn 'Bắt đầu nói' để chuyển giọng nói thành chữ, hoặc gõ trực tiếp tại đây…"
          className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs leading-relaxed text-slate-900 outline-none focus:border-[#329DD2] sm:text-sm"
        />

        {/* Optional opt-in technical term chips (never auto-mutates transcript!) */}
        {jobTerms.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="font-semibold text-slate-500">Chèn nhanh thuật ngữ tin tuyển dụng (tùy chọn):</span>
            {jobTerms.slice(0, 8).map((term) => (
              <button
                key={term}
                type="button"
                onClick={() =>
                  onAnswerTextChange?.(answerText?.trim() ? `${answerText.trim()} ${term}` : term)
                }
                className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-semibold text-slate-700 hover:border-sky-300 hover:bg-sky-50 hover:text-[#0284C7] cursor-pointer"
              >
                + {term}
              </button>
            ))}
          </div>
        )}

        <div className="sticky bottom-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/95 pt-1">
          <button
            type="button"
            onClick={() => setShowSelfTest((v) => !v)}
            className="text-[11px] font-bold text-slate-500 underline underline-offset-2 hover:text-[#0284C7] cursor-pointer"
          >
            {showSelfTest ? "Ẩn danh sách 10 câu kiểm thử giọng thật" : "10 câu mẫu tự kiểm thử micro & giọng đọc"}
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {answerText?.trim() && (
              <button
                type="button"
                disabled={submitting || isRecording || isTranscribing}
                onClick={() => onAnswerTextChange?.("")}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                <RotateCcw className="size-3.5" aria-hidden="true" />
                <span>Xóa nháp</span>
              </button>
            )}
            <button
              type="button"
              data-testid="lv-confirm-submit"
              disabled={submitting || isRecording || isTranscribing || !answerText?.trim()}
              onClick={() => onConfirmSubmit?.()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#329DD2] px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#2388BC] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
              ) : (
                <Send className="size-3.5" aria-hidden="true" />
              )}
              <span>Xác nhận &amp; Gửi câu trả lời</span>
            </button>
          </div>
        </div>
      </div>

      {/* Human Speech Self-Test Drawer (Owner-initiated only, never auto-starts mic) */}
      {showSelfTest && (
        <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-2 text-xs">
          <p className="font-extrabold text-[#12263F]">
            Bộ 10 câu kiểm thử giọng nói người thật (chủ động cấp quyền micro, không lưu audio):
          </p>
          <ol className="list-decimal pl-4 space-y-1 text-slate-700">
            {HUMAN_SPEECH_TEST_SENTENCES.map((s, idx) => (
              <li key={idx} className="flex items-start justify-between gap-2">
                <span>{s}</span>
                <button
                  type="button"
                  onClick={() => void handlePlayQuestion(s)}
                  className="shrink-0 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-bold text-[#0284C7] hover:bg-sky-50 cursor-pointer"
                >
                  Nghe Piper
                </button>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
