"use client";

import { useRef, useState } from "react";
import { JOBS } from "@/lib/mockData";
import {
  ACCEPTANCE_DEMO_CVS,
  evaluateMentorAnswer,
  isBinaryOrCorruptedText,
  matchCandidateToJobTiers,
  reviewCvComprehensive,
} from "@/lib/cvReviewerEngine";
import {
  SparklesIcon,
  FileTextIcon,
  CheckCircleIcon,
  AlertTriangleIcon,
  ChatIcon,
  CloseIcon,
  ShieldCheckIcon,
  ArrowRightIcon,
  ChevronDownIcon,
} from "./Icons";

function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function severityStyle(level) {
  if (level === "Cao") {
    return "border-brand-red-border bg-brand-red-soft text-brand-red";
  }
  if (level === "Trung bình") {
    return "border-amber-200 bg-amber-50 text-amber-800";
  }
  return "border-brand-blue-border bg-brand-blue-soft text-brand-blue-dark";
}

function aiToneStyle(tone) {
  if (tone === "high") {
    return {
      badge: "border-brand-red-border bg-brand-red-soft text-brand-red",
      box: "border-brand-red-border/80 bg-brand-red-soft/35",
    };
  }
  if (tone === "medium") {
    return {
      badge: "border-amber-200 bg-amber-50 text-amber-800",
      box: "border-amber-200/90 bg-amber-50/40",
    };
  }
  return {
    badge: "border-brand-blue-border bg-brand-blue-soft text-brand-blue-dark",
    box: "border-brand-blue-border bg-brand-blue-soft/35",
  };
}

export default function CvReviewerPanel({ onConsumeQuota }) {
  const fileInputRef = useRef(null);

  // CV Input & File Extraction State
  const [cvText, setCvText] = useState("");
  const [uploadedFile, setUploadedFile] = useState(null);
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState("");
  const [extractNotice, setExtractNotice] = useState("");
  const [isDragging, setIsDragging] = useState(false);

  // Optional JD Comparison State
  const [showJd, setShowJd] = useState(false);
  const [jdText, setJdText] = useState("");
  const [selectedJdJobId, setSelectedJdJobId] = useState(null);

  // Privacy Consent & Analysis State
  const [consentChecked, setConsentChecked] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [formError, setFormError] = useState("");
  const [report, setReport] = useState(null);

  // AI Career Mentor Interactive State
  const [activeTaskId, setActiveTaskId] = useState(null);
  const [mentorAnswers, setMentorAnswers] = useState({});
  const [mentorResults, setMentorResults] = useState({});
  const [editableRevisions, setEditableRevisions] = useState({});
  const [completedTaskIds, setCompletedTaskIds] = useState([]);

  const handleFileUpload = async (file) => {
    setExtractError("");
    setExtractNotice("");
    setFormError("");
    if (!file) return;

    if (!/\.(pdf|docx|txt)$/i.test(file.name)) {
      setExtractError("Chỉ hỗ trợ tệp PDF, DOCX hoặc TXT.");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setExtractError("Dung lượng tệp vượt quá 8MB. Vui lòng chọn tệp nhỏ hơn.");
      return;
    }

    setExtracting(true);
    setReport(null);
    setUploadedFile({ name: file.name, size: file.size, status: "extracting" });

    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/cv-extract", { method: "POST", body: formData });
      const data = await res.json();

      if (!res.ok || !data.ok || !data.text) {
        setUploadedFile({ name: file.name, size: file.size, status: "error" });
        setCvText("");
        setExtractError(
          data.error ||
            "Không thể trích xuất văn bản từ tệp này. Hệ thống không cho phép phân tích khi tệp chưa đọc được."
        );
        return;
      }

      setUploadedFile({
        name: data.fileName || file.name,
        size: data.size || file.size,
        method: data.method,
        isOcr: Boolean(data.isOcr),
        status: "ready",
      });
      setCvText(data.text);
      setExtractNotice(
        data.isOcr
          ? `Đã tự động nhận diện chữ bằng OCR từ tệp PDF ảnh (${data.fileName || file.name}). Hãy kiểm tra nhanh nội dung bên dưới (có thể sửa dấu tiếng Việt nếu cần) rồi nhấn phân tích.`
          : `Đã trích xuất văn bản sạch từ ${data.fileName || file.name}. Vui lòng kiểm tra lại nội dung bên dưới trước khi nhấn phân tích.`
      );
    } catch {
      setUploadedFile({ name: file.name, size: file.size, status: "error" });
      setCvText("");
      setExtractError(
        "Lỗi kết nối khi đọc tệp CV. Vui lòng thử lại hoặc dán nội dung CV trực tiếp."
      );
    } finally {
      setExtracting(false);
    }
  };

  const resetAll = () => {
    setCvText("");
    setUploadedFile(null);
    setExtractError("");
    setExtractNotice("");
    setFormError("");
    setReport(null);
    setActiveTaskId(null);
    setMentorAnswers({});
    setMentorResults({});
    setEditableRevisions({});
    setCompletedTaskIds([]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const loadSample = (key) => {
    const sample = ACCEPTANCE_DEMO_CVS[key];
    if (!sample) return;
    setUploadedFile(null);
    setExtractError("");
    setExtractNotice("");
    setFormError("");
    setCvText(sample.text);
    setReport(null);
    setMentorAnswers({});
    setMentorResults({});
    setEditableRevisions({});
    setCompletedTaskIds([]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const runAnalysis = (textOverride) => {
    const targetText = typeof textOverride === "string" ? textOverride : cvText;
    setFormError("");

    if (!consentChecked) {
      setFormError(
        "Bạn cần đánh dấu xác nhận đồng ý để AI phân tích nội dung CV của mình."
      );
      return;
    }
    if (extracting) {
      setFormError("Đang trích xuất tệp CV, vui lòng đợi hoàn tất trước khi phân tích.");
      return;
    }
    if (uploadedFile?.status === "error" && !targetText.trim()) {
      setFormError(
        "Tệp CV tải lên chưa trích xuất thành công. Vui lòng chọn tệp hợp lệ hoặc dán nội dung CV trước khi phân tích."
      );
      return;
    }
    if (!targetText.trim()) {
      setReport(null);
      setFormError("Vui lòng tải tệp CV hoặc nhập nội dung CV trước khi nhấn phân tích.");
      return;
    }
    if (isBinaryOrCorruptedText(targetText)) {
      setReport(null);
      setFormError(
        "Nội dung hiện tại có chứa dữ liệu nhị phân hoặc ký tự mã hóa không đọc được. Vui lòng tải tệp PDF văn bản hợp lệ hoặc dán nội dung sạch."
      );
      return;
    }

    setAnalyzing(true);
    setTimeout(() => {
      const nextReport = reviewCvComprehensive({
        cvText: targetText,
        jdText: showJd ? jdText : "",
        fileName: uploadedFile?.status === "ready" ? uploadedFile.name : "",
      });
      const matchedJob = showJd && selectedJdJobId ? JOBS.find((j) => j.id === selectedJdJobId) : null;
      const tierFit = matchedJob ? matchCandidateToJobTiers(targetText, matchedJob) : null;
      setReport(nextReport ? { ...nextReport, tierFit, matchedJobTitle: matchedJob?.title || "" } : null);
      setActiveTaskId(nextReport?.mentorTasks?.[0]?.id || null);
      setAnalyzing(false);
      onConsumeQuota?.();
    }, 280);
  };

  const handleMentorSubmit = (task) => {
    const answer = mentorAnswers[task.id] || "";
    const evalRes = evaluateMentorAnswer(task, answer);
    setMentorResults((prev) => ({ ...prev, [task.id]: evalRes }));
    if (evalRes.readyToApply) {
      setEditableRevisions((prev) => ({
        ...prev,
        [task.id]: evalRes.suggestedRevision,
      }));
    }
  };

  const handleConfirmRevision = (task) => {
    const revision = (editableRevisions[task.id] || "").trim();
    if (!revision) return;

    let updatedText = cvText;
    if (task.quote && updatedText.includes(task.quote)) {
      updatedText = updatedText.replace(task.quote, revision);
    } else {
      updatedText = `${updatedText.trim()}\n- ${revision}`;
    }

    setCvText(updatedText);
    const nextCompleted = completedTaskIds.includes(task.id)
      ? completedTaskIds
      : [...completedTaskIds, task.id];
    setCompletedTaskIds(nextCompleted);

    // Tự động tính lại báo cáo minh bạch dựa trên nội dung CV người dùng vừa xác nhận
    const refreshed = reviewCvComprehensive({
      cvText: updatedText,
      jdText: showJd ? jdText : "",
      fileName: uploadedFile?.status === "ready" ? uploadedFile.name : "",
    });
    setReport(refreshed);
  };

  const canAnalyze =
    consentChecked &&
    !extracting &&
    !analyzing &&
    Boolean(cvText.trim()) &&
    uploadedFile?.status !== "error";

  const activeTask =
    report?.mentorTasks?.find((t) => t.id === activeTaskId) ||
    report?.mentorTasks?.[0] ||
    null;

  const totalMentorTasks = report?.mentorTasks?.length || 0;
  const completedCount = report
    ? Math.min(totalMentorTasks, completedTaskIds.length)
    : 0;

  return (
    <div className="mt-6 space-y-6">
      {/* Core Message Banner */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-brand-blue-border bg-surface px-5 py-3.5 sm:flex-row sm:items-center">
        <p className="text-xs font-semibold leading-5 text-[#12263F]">
          <span className="mr-2 inline-flex rounded-full bg-brand-blue-soft px-2.5 py-0.5 text-[11px] font-extrabold text-brand-blue-dark">
            AI Career Assistant
          </span>
          AI có thể giúp sinh viên viết một CV đẹp, nhưng{" "}
          <strong className="text-brand-blue-dark">Tìm Việc Nhanh</strong> giúp sinh viên hiểu
          tại sao CV của mình chưa đủ tốt và tự hoàn thiện bằng năng lực thật.
        </p>
      </div>

      {/* TOP INPUT & OVERVIEW GRID */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* LEFT: CV INPUT, FILE UPLOAD, OPTIONAL JD & CONSENT */}
        <div className="rounded-3xl border border-line bg-surface p-6 lg:col-span-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold text-[#12263F]">
                1. Nhập nội dung CV hoặc tải tệp lên
              </h2>
              <p className="mt-0.5 text-xs text-ink-secondary">
                Hỗ trợ PDF văn bản, DOCX, TXT (tối đa 8MB). Nội dung trích xuất sẽ hiển thị để bạn kiểm tra trước khi đánh giá.
              </p>
            </div>
            {(cvText || uploadedFile || report) && (
              <button
                type="button"
                onClick={resetAll}
                className="rounded-full border border-line bg-canvas px-3 py-1 text-[11px] font-bold text-ink-secondary hover:border-brand-red-border hover:text-brand-red transition-colors cursor-pointer"
              >
                Xóa tất cả
              </button>
            )}
          </div>

          {/* 3 Acceptance Demo Sample Pills */}
          <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-ink-muted">Thử nhanh mẫu:</span>
            {Object.entries(ACCEPTANCE_DEMO_CVS).map(([key, sample]) => (
              <button
                key={key}
                type="button"
                onClick={() => loadSample(key)}
                className="rounded-full border border-brand-blue-border bg-brand-blue-soft/70 px-2.5 py-1 text-[11px] font-bold text-brand-blue-dark hover:bg-brand-blue hover:text-white transition-colors cursor-pointer"
              >
                {sample.label}
              </button>
            ))}
          </div>

          {/* File Upload Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleFileUpload(e.dataTransfer.files?.[0]);
            }}
            className={`mt-4 rounded-2xl border-2 border-dashed p-3.5 transition-colors ${
              isDragging
                ? "border-brand-blue bg-brand-blue-soft/70"
                : uploadedFile?.status === "error"
                ? "border-brand-red-border bg-brand-red-soft/40"
                : "border-brand-blue-border bg-canvas/80 hover:border-brand-blue"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.txt"
              onChange={(e) => handleFileUpload(e.target.files?.[0])}
              className="hidden"
              id="cv-reviewer-upload"
            />

            {extracting ? (
              <div className="flex items-center gap-3 py-1.5 text-xs font-bold text-brand-blue-dark">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand-blue border-t-transparent" />
                <span>Đang trích xuất văn bản sạch từ tệp CV...</span>
              </div>
            ) : uploadedFile ? (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3 py-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                      uploadedFile.status === "error"
                        ? "bg-brand-red-soft text-brand-red"
                        : "bg-brand-blue-soft text-brand-blue"
                    }`}
                  >
                    <FileTextIcon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-extrabold text-[#12263F]">
                      {uploadedFile.name}
                    </p>
                    <p className="text-[11px] font-medium text-ink-muted">
                      {formatFileSize(uploadedFile.size)} ·{" "}
                      {uploadedFile.status === "ready"
                        ? "Trích xuất thành công"
                        : "Trích xuất thất bại"}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="rounded-full border border-brand-blue-border bg-brand-blue-soft px-2.5 py-1 text-[11px] font-bold text-brand-blue-dark hover:bg-brand-blue hover:text-white cursor-pointer"
                  >
                    Đổi tệp
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setUploadedFile(null);
                      setExtractError("");
                      setExtractNotice("");
                      if (fileInputRef.current) fileInputRef.current.value = "";
                    }}
                    aria-label="Gỡ tệp"
                    className="rounded-full p-1 text-ink-muted hover:bg-brand-red-soft hover:text-brand-red cursor-pointer"
                  >
                    <CloseIcon className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-between gap-2.5 sm:flex-row">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-blue-soft text-brand-blue">
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="h-4 w-4"
                    >
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="17 8 12 3 7 8" />
                      <line x1="12" y1="3" x2="12" y2="15" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-xs font-extrabold text-[#12263F]">
                      Kéo thả tệp CV hoặc chọn từ máy
                    </p>
                    <p className="text-[11px] text-ink-muted">PDF, DOCX, TXT · tối đa 8MB</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="shrink-0 rounded-full bg-brand-blue px-4 py-1.5 text-xs font-bold text-white hover:bg-brand-blue-hover cursor-pointer"
                >
                  Tải tệp CV lên
                </button>
              </div>
            )}

            {extractNotice && (
              <p className="mt-2 text-[11px] font-semibold text-brand-blue-dark">
                ✓ {extractNotice}
              </p>
            )}
            {extractError && (
              <p className="mt-2 text-xs font-bold leading-5 text-brand-red">
                {extractError}
              </p>
            )}
          </div>

          {/* Extracted / Direct CV Text Area */}
          <div className="mt-4">
            <div className="flex items-center justify-between">
              <label
                htmlFor="cv-content-input"
                className="text-xs font-bold text-[#12263F]"
              >
                Nội dung CV dùng để phân tích
              </label>
              <span className="font-mono text-[11px] text-ink-muted">
                {cvText.trim() ? `${cvText.trim().split(/\s+/).length} từ` : "0 từ"}
              </span>
            </div>
            <textarea
              id="cv-content-input"
              rows={9}
              value={cvText}
              onChange={(e) => {
                setCvText(e.target.value);
                setFormError("");
                if (uploadedFile?.status === "error") setUploadedFile(null);
                setReport(null);
              }}
              placeholder="Dán nội dung CV của bạn (Thông tin cá nhân, Mục tiêu, Kỹ năng, Đồ án/Dự án, Học vấn, GitHub/Portfolio) hoặc tải tệp PDF ở trên để hệ thống tự trích xuất..."
              className="mt-1.5 w-full rounded-2xl border border-line bg-canvas p-3.5 text-xs leading-6 text-ink outline-none focus:border-brand-blue focus:bg-surface"
            />
          </div>

          {/* Optional JD Section (Group D) */}
          <div className="mt-3.5 rounded-2xl border border-line bg-canvas p-3.5">
            <button
              type="button"
              onClick={() => setShowJd((prev) => !prev)}
              className="flex w-full items-center justify-between text-left text-xs font-extrabold text-[#12263F] cursor-pointer"
            >
              <span>So sánh với mô tả công việc (JD) — Tùy chọn</span>
              <ChevronDownIcon
                className={`h-4 w-4 text-ink-muted transition-transform ${
                  showJd ? "rotate-180" : ""
                }`}
              />
            </button>
            {showJd && (
              <div className="mt-3 space-y-2.5">
                <div className="flex flex-wrap gap-1.5">
                  {JOBS.slice(0, 5).map((job) => (
                    <button
                      key={job.id}
                      type="button"
                      onClick={() => {
                        setSelectedJdJobId(job.id);
                        setJdText(
                          `${job.title} — ${job.company} (Học vấn từ ${job.minEducationLabel})\nKỹ năng yêu cầu: ${job.matchedSkills.join(", ")}, ${job.missingSkills.join(", ")}\n${job.summary}`
                        );
                      }}
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                        selectedJdJobId === job.id
                          ? "border-brand-blue bg-brand-blue text-white"
                          : "border-line bg-surface text-ink-secondary hover:border-brand-blue hover:text-brand-blue-dark"
                      }`}
                    >
                      + {job.title}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={3}
                  value={jdText}
                  onChange={(e) => {
                    setJdText(e.target.value);
                    setSelectedJdJobId(null);
                  }}
                  placeholder="Dán mô tả công việc (JD) nếu bạn muốn AI đối chiếu kỹ năng đã đáp ứng và còn thiếu. Để trống nếu chỉ muốn đánh giá chất lượng CV tổng thể."
                  className="w-full rounded-xl border border-line bg-surface p-2.5 text-xs leading-5 text-ink outline-none focus:border-brand-blue"
                />
              </div>
            )}
          </div>

          {/* Explicit Privacy Consent Checkbox */}
          <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-2xl border border-brand-blue-border/80 bg-brand-blue-soft/35 p-3 text-xs text-ink-secondary">
            <input
              type="checkbox"
              checked={consentChecked}
              onChange={(e) => {
                setConsentChecked(e.target.checked);
                setFormError("");
              }}
              className="mt-0.5 h-4 w-4 shrink-0 accent-brand-blue"
            />
            <span>
              <strong className="text-[#12263F]">Quyền riêng tư CV:</strong> Tôi đồng ý cho AI
              phân tích nội dung CV này để góp ý cải thiện. Hệ thống không tự ý chia sẻ dữ liệu
              CV cho bên thứ ba.
            </span>
          </label>

          {formError && (
            <div className="mt-3 flex items-start gap-2 rounded-xl border border-brand-red-border bg-brand-red-soft px-3.5 py-2.5 text-xs font-bold text-brand-red">
              <AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <button
            type="button"
            disabled={extracting || analyzing}
            onClick={() => runAnalysis()}
            className={`mt-4 flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-bold text-white transition-all cursor-pointer ${
              canAnalyze
                ? "bg-brand-red shadow-md shadow-brand-red/25 hover:bg-brand-red-hover"
                : "bg-slate-400 hover:bg-slate-500"
            }`}
          >
            <SparklesIcon className="h-4 w-4" />
            {analyzing ? "Đang phân tích chi tiết CV..." : "Phân tích CV ngay"}
          </button>
        </div>

        {/* RIGHT: KHU VỰC 1 – TỔNG QUAN & CHẤM ĐIỂM MINH BẠCH (6 TIÊU CHÍ / 100Đ) */}
        <div className="rounded-3xl border border-line bg-surface p-6 lg:col-span-7">
          {!report ? (
            <div className="flex h-full min-h-[420px] flex-col items-center justify-center text-center px-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-brand-blue-soft text-brand-blue border border-brand-blue-border">
                <FileTextIcon className="h-8 w-8" />
              </div>
              <h2 className="mt-4 text-lg font-extrabold text-[#12263F]">
                Báo cáo AI Reviewer sẵn sàng
              </h2>
              <p className="mt-2 max-w-md text-xs leading-6 text-ink-secondary">
                Tải tệp CV hoặc dán nội dung ở cột bên trái (hoặc bấm thử nhanh 1 trong 3 mẫu
                CV kiểm thử), sau đó nhấn{" "}
                <strong className="text-brand-red">Phân tích CV ngay</strong> để nhận báo cáo 5
                khu vực kèm bảng chấm điểm minh bạch 100 điểm và AI Career Mentor.
              </p>
              <div className="mt-6 grid w-full max-w-lg grid-cols-2 gap-2.5 text-left text-[11px] sm:grid-cols-3">
                {[
                  "Tổng quan & Điểm 6 tiêu chí",
                  "Điểm mạnh & Minh chứng",
                  "Dấu hiệu nội dung khuôn mẫu",
                  "Thiếu sót theo mức độ",
                  "So khớp JD (tùy chọn)",
                  "AI Career Mentor tương tác",
                ].map((item) => (
                  <div
                    key={item}
                    className="rounded-xl border border-line bg-canvas px-3 py-2 font-semibold text-ink-secondary"
                  >
                    • {item}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div>
              {/* Khu vực 1 Header */}
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-brand-blue">
                    Khu vực 1 · Tổng quan CV
                  </span>
                  <h2 className="mt-1 text-xl font-extrabold text-[#12263F]">
                    Báo cáo đánh giá chất lượng & tính thuyết phục
                  </h2>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    Nguồn dữ liệu: {report.sourceLabel}
                  </p>
                </div>

                {/* Transparent Total Score */}
                <div
                  className={`flex h-20 w-24 shrink-0 flex-col items-center justify-center rounded-2xl border ${
                    report.totalScore >= 75
                      ? "border-brand-blue-border bg-brand-blue-soft"
                      : report.totalScore >= 55
                      ? "border-amber-200 bg-amber-50"
                      : "border-brand-red-border bg-brand-red-soft"
                  }`}
                >
                  <span
                    className={`font-mono text-2xl font-black ${
                      report.totalScore >= 75
                        ? "text-brand-blue-dark"
                        : report.totalScore >= 55
                        ? "text-amber-800"
                        : "text-brand-red"
                    }`}
                  >
                    {report.totalScore}
                  </span>
                  <span className="text-[11px] font-bold text-ink-muted">/ 100 điểm</span>
                </div>
              </div>

              {/* 3 Key Status Cards */}
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-line bg-canvas p-3.5">
                  <p className="text-[11px] font-bold text-ink-muted">Mức độ hoàn thiện</p>
                  <p className="mt-1 text-sm font-extrabold text-[#12263F]">
                    {report.completenessLabel}
                  </p>
                </div>
                <div className="rounded-2xl border border-line bg-canvas p-3.5">
                  <p className="text-[11px] font-bold text-ink-muted">Mức độ thuyết phục</p>
                  <p className="mt-1 text-sm font-extrabold text-brand-blue-dark">
                    {report.persuasionLabel}
                  </p>
                </div>
                <div className="rounded-2xl border border-line bg-canvas p-3.5">
                  <p className="text-[11px] font-bold text-ink-muted">Thiếu sót phát hiện</p>
                  <p className="mt-1 text-sm font-extrabold text-brand-red">
                    {report.issueCount} mục cần chú ý
                  </p>
                </div>
              </div>

              <p className="mt-4 rounded-2xl border border-line bg-canvas px-4 py-3 text-xs leading-6 text-ink-secondary">
                <strong className="text-[#12263F]">Tóm tắt tổng quan: </strong>
                {report.overviewSummary}
              </p>

              {/* Transparent 6-Criterion Score Breakdown */}
              <div className="mt-5">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#12263F]">
                  Bảng chấm điểm minh bạch (6 tiêu chí · Tổng 100 điểm)
                </h3>
                <div className="mt-3 space-y-2.5">
                  {report.criteria.map((c) => {
                    const pct = Math.round((c.score / c.maxScore) * 100);
                    return (
                      <div
                        key={c.id}
                        className="rounded-2xl border border-line bg-canvas/70 px-4 py-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-[#12263F]">
                            {c.label}
                          </span>
                          <span className="font-mono text-xs font-extrabold text-brand-blue-dark">
                            {c.score} / {c.maxScore}đ
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-line">
                          <div
                            className={`h-full rounded-full ${
                              pct >= 75
                                ? "bg-brand-blue"
                                : pct >= 45
                                ? "bg-amber-500"
                                : "bg-brand-red"
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <p className="mt-1.5 text-[11px] leading-5 text-ink-secondary">
                          {c.reason}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Optional JD Match Card (only rendered when user provided JD) */}
              {report.jdMatch && (
                <div className="mt-5 rounded-2xl border border-brand-blue-border bg-brand-blue-soft/35 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-brand-blue-dark">
                        Đối chiếu theo JD bạn cung cấp
                      </p>
                      <p className="mt-0.5 text-sm font-extrabold text-[#12263F]">
                        Độ phù hợp kỹ năng: {report.jdMatch.matchPercent}%
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <p className="text-[11px] font-bold text-brand-blue-dark">
                        Kỹ năng đã đáp ứng ({report.jdMatch.matchedSkills.length})
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {report.jdMatch.matchedSkills.length ? (
                          report.jdMatch.matchedSkills.map((s) => (
                            <span
                              key={s}
                              className="rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-bold text-brand-blue-dark border border-brand-blue-border"
                            >
                              ✓ {s}
                            </span>
                          ))
                        ) : (
                          <span className="text-[11px] text-ink-muted">Chưa thấy kỹ năng khớp</span>
                        )}
                      </div>
                    </div>
                    <div>
                      <p className="text-[11px] font-bold text-brand-red">
                        Kỹ năng JD còn thiếu ({report.jdMatch.missingSkills.length})
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {report.jdMatch.missingSkills.length ? (
                          report.jdMatch.missingSkills.map((s) => (
                            <span
                              key={s}
                              className="rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-bold text-brand-red border border-brand-red-border"
                            >
                              + {s}
                            </span>
                          ))
                        ) : (
                          <span className="text-[11px] font-semibold text-brand-blue-dark">
                            Đã đáp ứng đầy đủ kỹ năng chính
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <ul className="mt-3 space-y-1 text-xs leading-5 text-ink-secondary">
                    {report.jdMatch.suggestions.map((tip) => (
                      <li key={tip}>• {tip}</li>
                    ))}
                  </ul>

                  {/* AI Salary Tier Positioning for selected JD */}
                  {report.tierFit && (
                    <div className="mt-4 rounded-xl border border-brand-blue-border bg-surface p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-extrabold text-[#12263F]">
                          Định vị bậc lương phù hợp ({report.matchedJobTitle})
                        </p>
                        <span className="rounded-full bg-brand-blue px-3 py-0.5 font-mono text-xs font-extrabold text-white">
                          {report.tierFit.recommendedTier.levelLabel} · {report.tierFit.recommendedTier.salaryText}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs leading-5 text-ink-secondary">
                        {report.tierFit.reason}
                      </p>
                      {report.tierFit.nextTier && (
                        <div className="mt-2.5 rounded-lg border border-brand-red-border/70 bg-brand-red-soft/45 p-2.5 text-[11px] leading-5 text-ink-secondary">
                          <p className="font-extrabold text-brand-red">
                            Lộ trình lên bậc kế tiếp: {report.tierFit.nextTier.levelLabel} ({report.tierFit.nextTier.salaryText})
                          </p>
                          <ul className="mt-1 space-y-0.5">
                            {report.tierFit.upgradeSteps.map((step) => (
                              <li key={step}>• {step}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* DETAILED SECTIONS 2, 3, 4, 5 (Shown when report exists) */}
      {report && (
        <>
          {/* KHU VỰC 2 (ĐIỂM MẠNH) & KHU VỰC 3 (DẤU HIỆU NỘI DUNG AI / KHUÔN MẪU) */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Khu vực 2 – Điểm mạnh */}
            <section className="rounded-3xl border border-line bg-surface p-6 lg:col-span-6">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-brand-blue">
                Khu vực 2 · Điểm mạnh & Minh chứng
              </span>
              <h2 className="mt-1 text-lg font-extrabold text-[#12263F]">
                Những nội dung được trình bày tốt
              </h2>

              {report.detectedSkills.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  {report.detectedSkills.map((skill) => {
                    const proven = report.provenSkills.includes(skill);
                    return (
                      <span
                        key={skill}
                        title={
                          proven
                            ? "Kỹ năng có minh chứng trong dự án/kinh nghiệm"
                            : "Kỹ năng mới liệt kê, chưa thấy trong dự án"
                        }
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold border ${
                          proven
                            ? "border-brand-blue-border bg-brand-blue-soft text-brand-blue-dark"
                            : "border-line bg-canvas text-ink-secondary"
                        }`}
                      >
                        {proven ? "✓ " : ""}
                        {skill}
                      </span>
                    );
                  })}
                </div>
              )}

              <div className="mt-4 space-y-3">
                {report.strengths.map((st) => (
                  <div
                    key={st.title}
                    className="rounded-2xl border border-brand-blue-border/80 bg-brand-blue-soft/35 p-4"
                  >
                    <p className="flex items-center gap-1.5 text-xs font-extrabold text-brand-blue-dark">
                      <CheckCircleIcon className="h-4 w-4 text-brand-blue" />
                      {st.title}
                    </p>
                    <p className="mt-1 text-xs leading-5 text-ink-secondary">{st.detail}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* Khu vực 3 – Dấu hiệu nội dung khuôn mẫu / AI */}
            <section className="rounded-3xl border border-line bg-surface p-6 lg:col-span-6">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-brand-blue">
                    Khu vực 3 · Tính cá nhân hóa & Dấu hiệu khuôn mẫu
                  </span>
                  <h2 className="mt-1 text-lg font-extrabold text-[#12263F]">
                    Phân tích văn phong & mức độ dẫn chứng
                  </h2>
                </div>
                <span
                  className={`rounded-full border px-3 py-1 text-xs font-extrabold ${
                    aiToneStyle(report.aiAssessment.tone).badge
                  }`}
                >
                  {report.aiAssessment.level}
                </span>
              </div>

              <div
                className={`mt-4 rounded-2xl border p-4 text-xs leading-6 text-ink-secondary ${
                  aiToneStyle(report.aiAssessment.tone).box
                }`}
              >
                {report.aiAssessment.summary}
              </div>

              {report.aiAssessment.signals.length > 0 ? (
                <div className="mt-4 space-y-3">
                  {report.aiAssessment.signals.map((sig, idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl border border-line bg-canvas p-4"
                    >
                      <p className="text-[11px] font-extrabold text-brand-red">
                        {sig.category}
                      </p>
                      <blockquote className="mt-1.5 border-l-2 border-brand-blue pl-3 text-xs italic text-[#12263F]">
                        &ldquo;{sig.quote}&rdquo;
                      </blockquote>
                      <p className="mt-2 text-xs leading-5 text-ink-secondary">
                        {sig.explanation}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="mt-4 rounded-2xl border border-line bg-canvas p-4 text-xs text-ink-secondary">
                  Không phát hiện câu văn sáo rỗng hoặc thuật ngữ cường điệu thiếu dẫn chứng trong CV của bạn.
                </div>
              )}

              <p className="mt-4 flex items-start gap-2 text-[11px] leading-5 text-ink-muted">
                <ShieldCheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-blue" />
                <span>
                  Lưu ý minh bạch: Hệ thống không khẳng định chắc chắn CV do AI viết và không
                  dùng văn phong làm căn cứ duy nhất để trừ điểm. Mục tiêu là giúp bạn tăng dẫn
                  chứng thực tế.
                </span>
              </p>
            </section>
          </div>

          {/* KHU VỰC 4 – NHỮNG THIẾU SÓT CẦN CẢI THIỆN */}
          <section className="rounded-3xl border border-line bg-surface p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-brand-red">
                  Khu vực 4 · Thiếu sót cần cải thiện
                </span>
                <h2 className="mt-1 text-lg font-extrabold text-[#12263F]">
                  Chi tiết các điểm cần hoàn thiện trước khi ứng tuyển ({report.issues.length})
                </h2>
              </div>
            </div>

            {report.issues.length === 0 ? (
              <div className="mt-4 rounded-2xl border border-brand-blue-border bg-brand-blue-soft/40 p-5 text-xs font-semibold text-brand-blue-dark">
                Tuyệt vời! CV của bạn không còn thiếu sót lớn nào ở các mục cốt lõi. Bạn có thể
                dùng AI Career Mentor bên dưới để tinh chỉnh sâu thêm một câu dự án cho thật ấn tượng.
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                {report.issues.map((issue) => (
                  <article
                    key={issue.id}
                    className="rounded-2xl border border-line bg-canvas p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#12263F]">
                        {issue.category}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold ${severityStyle(
                          issue.severity
                        )}`}
                      >
                        Mức độ: {issue.severity}
                      </span>
                    </div>

                    <div className="mt-2.5 rounded-xl border border-line bg-surface px-3 py-2 text-xs">
                      <span className="font-bold text-ink-muted">Nội dung gốc trong CV: </span>
                      <span className="italic text-[#12263F]">&ldquo;{issue.quote}&rdquo;</span>
                    </div>

                    <div className="mt-2.5 space-y-1.5 text-xs leading-5 text-ink-secondary">
                      <p>
                        <strong className="text-brand-red">Vấn đề: </strong>
                        {issue.problem}
                      </p>
                      <p>
                        <strong className="text-[#12263F]">Lý do cần cải thiện: </strong>
                        {issue.reason}
                      </p>
                      <p>
                        <strong className="text-brand-blue-dark">Hướng khắc phục: </strong>
                        {issue.fix}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* KHU VỰC 5 – AI CAREER MENTOR (HƯỚNG DẪN THAY VÌ VIẾT HỘ) */}
          <section className="rounded-3xl border border-brand-blue-border bg-surface p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
              <div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-brand-blue">
                  <ChatIcon className="h-3.5 w-3.5" />
                  Khu vực 5 · AI Career Mentor (Hướng dẫn cải thiện từng đoạn)
                </span>
                <h2 className="mt-1 text-lg font-extrabold text-[#12263F]">
                  Tự nâng cấp CV từ chính trải nghiệm thật của bạn
                </h2>
                <p className="mt-0.5 text-xs text-ink-secondary">
                  Mentor sẽ đặt câu hỏi gợi mở và chỉ gợi ý chỉnh sửa dựa trên thông tin bạn tự
                  cung cấp — tuyệt đối không bịa đặt kinh nghiệm hay số liệu.
                </p>
              </div>

              {/* CV Improvement Progress Tracker */}
              <div className="min-w-[200px] rounded-2xl border border-brand-blue-border bg-brand-blue-soft/45 px-4 py-2.5">
                <div className="flex items-center justify-between text-xs font-extrabold text-brand-blue-dark">
                  <span>Tiến độ hoàn thiện</span>
                  <span className="font-mono">
                    {completedCount} / {totalMentorTasks} đoạn
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-surface">
                  <div
                    className="h-full rounded-full bg-brand-blue transition-all"
                    style={{
                      width: `${
                        totalMentorTasks > 0
                          ? Math.round((completedCount / totalMentorTasks) * 100)
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* Task Selector List */}
              <div className="space-y-2.5 lg:col-span-4">
                <p className="text-xs font-extrabold text-[#12263F]">
                  Chọn đoạn CV cần Mentor hướng dẫn ({report.mentorTasks.length})
                </p>
                {report.mentorTasks.map((task, idx) => {
                  const isActive = activeTask?.id === task.id;
                  const isDone = completedTaskIds.includes(task.id);
                  return (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => setActiveTaskId(task.id)}
                      className={`w-full rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                        isActive
                          ? "border-brand-blue bg-brand-blue-soft/60"
                          : "border-line bg-canvas hover:border-brand-blue-border"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-extrabold text-brand-blue-dark">
                          Đoạn #{idx + 1}
                        </span>
                        {isDone && (
                          <span className="rounded-full bg-[#E8F8F0] px-2 py-0.5 text-[10px] font-extrabold text-[#168A5C]">
                            ✓ Đã cải thiện
                          </span>
                        )}
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs font-semibold text-[#12263F]">
                        &ldquo;{task.quote}&rdquo;
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Active Mentor Dialogue */}
              {activeTask && (
                <div className="space-y-4 rounded-2xl border border-line bg-canvas p-5 lg:col-span-8">
                  <div className="rounded-xl border border-line bg-surface p-3.5">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-ink-muted">
                      Nội dung hiện tại trong CV
                    </p>
                    <p className="mt-1 text-xs font-bold italic text-[#12263F]">
                      &ldquo;{activeTask.quote}&rdquo;
                    </p>
                    <p className="mt-2 text-xs leading-5 text-ink-secondary">
                      <strong className="text-brand-red">Nhận xét: </strong>
                      {activeTask.whyWeak}
                    </p>
                    <p className="mt-1 text-xs leading-5 text-ink-secondary">
                      <strong className="text-[#12263F]">Thông tin còn thiếu: </strong>
                      {activeTask.missingInfo}
                    </p>
                  </div>

                  {/* Mentor Question */}
                  <div className="rounded-2xl border border-brand-blue-border bg-brand-blue-soft/55 p-4">
                    <p className="flex items-center gap-1.5 text-xs font-extrabold text-brand-blue-dark">
                      <SparklesIcon className="h-4 w-4 text-brand-blue" />
                      Câu hỏi từ AI Career Mentor
                    </p>
                    <p className="mt-1.5 text-sm font-bold leading-6 text-[#12263F]">
                      {activeTask.question}
                    </p>
                  </div>

                  {/* User Real Experience Input */}
                  <div>
                    <label className="text-xs font-bold text-[#12263F]">
                      Trải nghiệm thật của bạn:
                    </label>
                    <textarea
                      rows={3}
                      value={mentorAnswers[activeTask.id] || ""}
                      onChange={(e) =>
                        setMentorAnswers((prev) => ({
                          ...prev,
                          [activeTask.id]: e.target.value,
                        }))
                      }
                      placeholder="Ví dụ: Trong đồ án Web nhóm 4 người, khi API tìm kiếm bị chậm 3 giây, mình đã đảm nhận tối ưu truy vấn MySQL và thêm phân trang bằng Spring Boot, giúp giảm thời gian phản hồi xuống còn 0.4 giây..."
                      className="mt-1.5 w-full rounded-xl border border-line bg-surface p-3 text-xs leading-5 text-ink outline-none focus:border-brand-blue"
                    />
                    <div className="mt-2.5 flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleMentorSubmit(activeTask)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-brand-blue px-5 py-2 text-xs font-bold text-white hover:bg-brand-blue-hover cursor-pointer"
                      >
                        Đánh giá câu trả lời & Gợi ý chỉnh sửa
                        <ArrowRightIcon className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Mentor Evaluation & User-Confirmed Revision */}
                  {mentorResults[activeTask.id] && (
                    <div className="rounded-2xl border border-brand-blue-border bg-surface p-4">
                      <p className="text-xs font-semibold leading-5 text-ink-secondary">
                        <strong className="text-brand-blue-dark">Phản hồi của Mentor: </strong>
                        {mentorResults[activeTask.id].feedback}
                      </p>

                      {mentorResults[activeTask.id].readyToApply && (
                        <div className="mt-3 space-y-2.5">
                          <label className="block text-[11px] font-extrabold uppercase tracking-wider text-ink-muted">
                            Bản gợi ý dựa trên thông tin của bạn (bạn có thể chỉnh sửa trước khi xác nhận):
                          </label>
                          <textarea
                            rows={2}
                            value={editableRevisions[activeTask.id] || ""}
                            onChange={(e) =>
                              setEditableRevisions((prev) => ({
                                ...prev,
                                [activeTask.id]: e.target.value,
                              }))
                            }
                            className="w-full rounded-xl border border-brand-blue-border bg-brand-blue-soft/30 p-3 text-xs font-semibold leading-5 text-[#12263F] outline-none focus:bg-surface"
                          />
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] text-ink-muted">
                              Áp dụng xong, hệ thống sẽ tự chấm lại điểm CV theo nội dung mới.
                            </span>
                            <button
                              type="button"
                              onClick={() => handleConfirmRevision(activeTask)}
                              className="inline-flex items-center gap-1.5 rounded-full bg-brand-red px-5 py-2 text-xs font-bold text-white hover:bg-brand-red-hover cursor-pointer"
                            >
                              <CheckCircleIcon className="h-3.5 w-3.5" />
                              Xác nhận áp dụng vào CV
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
