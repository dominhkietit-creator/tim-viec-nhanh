"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import "./cv-photo-slider.css";
import {
  AlertCircle,
  Check,
  ClipboardPaste,
  Crop,
  Download,
  EyeOff,
  FlipHorizontal2,
  Frame,
  Grid3x3,
  Image as ImageIcon,
  Layers,
  Loader2,
  Maximize2,
  Redo2,
  RotateCcw,
  RotateCw,
  Sliders,
  SplitSquareHorizontal,
  Trash2,
  Undo2,
  Upload,
  UserRound,
  X,
} from "lucide-react";
import {
  commitPhotoGestureHistory,
  createPhotoHistory,
  decodeSourceToWorkingCanvas,
  DEFAULT_PHOTO_STATE,
  exportEditedPhotoBlob,
  getAspectRatioValue,
  PHOTO_ASPECT_OPTIONS,
  PHOTO_BG_OPTIONS,
  PHOTO_BORDER_OPTIONS,
  PHOTO_FRAME_OPTIONS,
  PHOTO_SIZE_OPTIONS,
  pushPhotoHistory,
  redoPhotoHistory,
  renderPhotoToCanvas,
  undoPhotoHistory,
  updatePhotoPresentTransient,
  validatePhotoFile,
} from "@/lib/cv-photo-studio";

const TOOL_TABS = [
  { key: "crop", label: "Cắt & Xoay", icon: Crop },
  { key: "adjust", label: "Điều chỉnh", icon: Sliders },
  { key: "frame", label: "Khung ảnh", icon: Frame },
  { key: "bg", label: "Nền ảnh", icon: Layers },
];

function frameRadiusStyle(shape) {
  if (shape === "circle") return "9999px";
  if (shape === "square") return "6px";
  return "16px";
}

export default function CvPhotoStudioModal({
  open,
  onClose,
  mode = "cv", // "cv" | "avatar"
  currentAvatarUrl = "",
  profileAvatarUrl = "",
  initialFrameShape = "rounded",
  initialFrameBorder = "thin",
  initialFramePadding = 0,
  initialFrameSize = "md",
  templateAccent = "#12263F",
  templateName = "CV",
  candidateName = "Ứng viên",
  candidateTitle = "Vị trí ứng tuyển",
  footerNotice = "",
  applyLabel = "",
  onApply,
  onRemovePhoto,
  onHideAvatar,
}) {
  const isAccountAvatar = mode === "avatar";
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const [toolTab, setToolTab] = useState("crop");
  const [history, setHistory] = useState(() =>
    createPhotoHistory({
      ...DEFAULT_PHOTO_STATE,
      frameShape: initialFrameShape || "rounded",
      frameBorder: initialFrameBorder || "thin",
      framePadding: initialFramePadding ?? 0,
      frameSize: initialFrameSize || "md",
      aspect: initialFrameShape === "portrait" ? "3:4" : "1:1",
    })
  );
  const state = history.present;

  const [hasSource, setHasSource] = useState(false);
  const [sourceMeta, setSourceMeta] = useState(null); // { width, height, originalWidth, originalHeight, inputKB, label }
  const [loadingImg, setLoadingImg] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [showGrid, setShowGrid] = useState(true);
  const [showBefore, setShowBefore] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const sourceCanvasRef = useRef(null);
  const previewCanvasRef = useRef(null);
  const stageContainerRef = useRef(null);
  const fileInputRef = useRef(null);
  const pointersRef = useRef(new Map());
  const dragStartRef = useRef(null);
  const pinchStartRef = useRef(null);
  const gestureBaselineRef = useRef(null);
  const loadedUrlRef = useRef("");
  const loadSeqRef = useRef(0);
  const mountedRef = useRef(true);

  const releaseSourceCanvas = useCallback(() => {
    if (sourceCanvasRef.current) {
      sourceCanvasRef.current.width = 0;
      sourceCanvasRef.current.height = 0;
      sourceCanvasRef.current = null;
    }
    loadedUrlRef.current = "";
  }, []);

  const commitState = useCallback((patchOrFn) => {
    gestureBaselineRef.current = null;
    setHistory((prev) => pushPhotoHistory(prev, patchOrFn));
  }, []);

  const updateTransient = useCallback((patchOrFn) => {
    setHistory((prev) => {
      if (!gestureBaselineRef.current) {
        gestureBaselineRef.current = prev.present;
      }
      return updatePhotoPresentTransient(prev, patchOrFn);
    });
  }, []);

  const flushGesture = useCallback(() => {
    const baseline = gestureBaselineRef.current;
    if (!baseline) return;
    gestureBaselineRef.current = null;
    setHistory((prev) => commitPhotoGestureHistory(prev, baseline));
  }, []);

  const loadImageSource = useCallback(
    async (src, { inputKB = null, label = "Ảnh đã chọn" } = {}) => {
      const seq = ++loadSeqRef.current;
      setLoadingImg(true);
      setError("");
      try {
        const decoded = await decodeSourceToWorkingCanvas(src);
        // If another image load started or modal unmounted while decoding, immediately free backing store
        if (!mountedRef.current || seq !== loadSeqRef.current) {
          decoded.canvas.width = 0;
          decoded.canvas.height = 0;
          return;
        }
        releaseSourceCanvas();
        sourceCanvasRef.current = decoded.canvas;
        gestureBaselineRef.current = null;
        setSourceMeta({
          width: decoded.width,
          height: decoded.height,
          originalWidth: decoded.originalWidth,
          originalHeight: decoded.originalHeight,
          inputKB,
          label,
        });
        setHasSource(true);
        setShowBefore(false);
        setHistory(
          createPhotoHistory({
            ...DEFAULT_PHOTO_STATE,
            frameShape: initialFrameShape || "rounded",
            frameBorder: initialFrameBorder || "thin",
            framePadding: initialFramePadding ?? 0,
            frameSize: initialFrameSize || "md",
            aspect: initialFrameShape === "portrait" ? "3:4" : "1:1",
            freeRatio: Number((decoded.width / Math.max(1, decoded.height)).toFixed(2)),
          })
        );
      } catch (err) {
        if (!mountedRef.current || seq !== loadSeqRef.current) return;
        setError(err.message || "Không thể mở ảnh. Vui lòng chọn tệp JPG, PNG hoặc WebP hợp lệ.");
      } finally {
        if (mountedRef.current && seq === loadSeqRef.current) {
          setLoadingImg(false);
        }
      }
    },
    [initialFrameBorder, initialFramePadding, initialFrameShape, initialFrameSize, releaseSourceCanvas]
  );

  const handleFileSelected = useCallback(
    async (file) => {
      if (!file) return;
      const check = await validatePhotoFile(file);
      if (!check.ok) {
        setError(check.error);
        return;
      }
      await loadImageSource(file, {
        inputKB: Math.max(1, Math.round(file.size / 1024)),
        label: file.name || "Ảnh tải lên",
      });
    },
    [loadImageSource]
  );

  // Load existing CV photo when modal opens
  useEffect(() => {
    if (!open) return undefined;
    if (currentAvatarUrl && loadedUrlRef.current !== currentAvatarUrl) {
      loadedUrlRef.current = currentAvatarUrl;
      void loadImageSource(currentAvatarUrl, { label: "Ảnh hiện tại trên CV" });
    }
    return undefined;
  }, [open, currentAvatarUrl, loadImageSource]);

  // Cleanup canvas backing stores (source + preview) on unmount
  useEffect(() => {
    mountedRef.current = true;
    const previewEl = previewCanvasRef.current;
    return () => {
      mountedRef.current = false;
      releaseSourceCanvas();
      if (previewEl) {
        previewEl.width = 0;
        previewEl.height = 0;
      }
    };
  }, [releaseSourceCanvas]);

  // Non-passive wheel zoom listener on preview stage (avoids React passive listener console warning)
  useEffect(() => {
    const el = stageContainerRef.current;
    if (!open || !hasSource || !el) return undefined;
    const handleWheel = (e) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.1 : -0.1;
      commitState((cur) => ({ ...cur, zoom: cur.zoom + delta }));
    };
    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, [open, hasSource, commitState]);

  // Render live canvas preview whenever state, source, or Before/After changes
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    const src = sourceCanvasRef.current;
    if (!open || !hasSource || !canvas || !src) return;

    const ratio = getAspectRatioValue(state, src.width, src.height);
    const maxDim = 420;
    if (ratio >= 1) {
      canvas.width = maxDim;
      canvas.height = Math.max(180, Math.round(maxDim / ratio));
    } else {
      canvas.height = maxDim;
      canvas.width = Math.max(180, Math.round(maxDim * ratio));
    }
    renderPhotoToCanvas(canvas, src, state, { bypassAdjustments: showBefore });
  }, [open, hasSource, state, showBefore]);

  // Keyboard shortcuts: Escape, Ctrl+Z, Ctrl+Y, Ctrl+V (paste image)
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) setHistory((prev) => redoPhotoHistory(prev));
        else setHistory((prev) => undoPhotoHistory(prev));
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        setHistory((prev) => redoPhotoHistory(prev));
      }
    };
    const onPaste = (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            void handleFileSelected(file);
            break;
          }
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("paste", onPaste);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("paste", onPaste);
    };
  }, [open, onClose, handleFileSelected]);

  const handleClipboardButton = async () => {
    setError("");
    if (!navigator.clipboard?.read) {
      setError("Trình duyệt chưa hỗ trợ nút dán trực tiếp — bạn có thể nhấn Ctrl+V để dán ảnh.");
      return;
    }
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const imgType = item.types.find((t) => t.startsWith("image/"));
        if (imgType) {
          const blob = await item.getType(imgType);
          const file = new File([blob], "clipboard-photo.png", { type: imgType });
          await handleFileSelected(file);
          return;
        }
      }
      setError("Không tìm thấy hình ảnh trong clipboard.");
    } catch {
      setError("Chưa cấp quyền đọc clipboard. Hãy nhấn Ctrl+V để dán ảnh trực tiếp.");
    }
  };

  // Pointer drag-to-pan & 2-finger pinch-to-zoom on preview canvas
  const onPointerDown = (e) => {
    if (!hasSource) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 1) {
      dragStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        offsetX: state.offsetX,
        offsetY: state.offsetY,
      };
      pinchStartRef.current = null;
    } else if (pointersRef.current.size === 2) {
      const pts = [...pointersRef.current.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      pinchStartRef.current = { dist: Math.max(1, dist), zoom: state.zoom };
      dragStartRef.current = null;
    }
  };

  const onPointerMove = (e) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = [...pointersRef.current.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const nextZoom = pinchStartRef.current.zoom * (dist / pinchStartRef.current.dist);
      updateTransient({ zoom: nextZoom });
      return;
    }
    if (pointersRef.current.size === 1 && dragStartRef.current) {
      const rect = e.currentTarget.getBoundingClientRect();
      const dx = (e.clientX - dragStartRef.current.x) / Math.max(100, rect.width * 0.65);
      const dy = (e.clientY - dragStartRef.current.y) / Math.max(100, rect.height * 0.65);
      updateTransient({
        offsetX: dragStartRef.current.offsetX + dx,
        offsetY: dragStartRef.current.offsetY + dy,
      });
    }
  };

  const onPointerUpOrCancel = (e) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) pinchStartRef.current = null;
    if (pointersRef.current.size === 0) {
      dragStartRef.current = null;
      flushGesture();
    }
  };

  const handleApply = async () => {
    if (!sourceCanvasRef.current || exporting) return;
    setExporting(true);
    setError("");
    try {
      const result = await exportEditedPhotoBlob(sourceCanvasRef.current, state);
      const outcome = await onApply({
        blob: result.blob,
        mime: result.mime,
        width: result.width,
        height: result.height,
        sizeKB: result.sizeKB,
        inputKB: sourceMeta?.inputKB ?? null,
        frameShape: state.frameShape,
        frameBorder: state.frameBorder,
        framePadding: state.framePadding,
        frameSize: state.frameSize,
      });
      if (outcome !== false) {
        onClose();
      }
    } catch (err) {
      setError(err.message || "Không thể áp dụng ảnh lúc này.");
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadEdited = async () => {
    if (!sourceCanvasRef.current || exporting) return;
    setExporting(true);
    try {
      const result = await exportEditedPhotoBlob(sourceCanvasRef.current, state);
      const url = URL.createObjectURL(result.blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `anh-cv-${Date.now()}.${result.mime === "image/png" ? "png" : "jpg"}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch (err) {
      setError(err.message || "Không thể tải ảnh về máy.");
    } finally {
      setExporting(false);
    }
  };

  if (!open) return null;

  const canUndo = history.past.length > 0;
  const canRedo = history.future.length > 0;
  const previewBorderColor =
    state.frameBorder === "accent"
      ? templateAccent
      : state.frameBorder === "thin"
        ? "#CBD5E1"
        : "transparent";

  return (
    <div
      className="cv-no-print fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/65 sm:p-4 backdrop-blur-[1.5px]"
      role="dialog"
      aria-modal="true"
      aria-label="Trình chỉnh sửa ảnh chân dung CV"
      onClick={onClose}
    >
      <div
        className="flex h-[100dvh] w-full flex-col overflow-hidden bg-white sm:h-[min(88vh,740px)] sm:max-w-5xl sm:rounded-2xl sm:border sm:border-slate-200 sm:shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <header className="shrink-0 flex items-center justify-between gap-2 border-b border-slate-200 px-3.5 py-2.5 sm:px-5 sm:py-3">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-[#329DD2]">
              <ImageIcon size={16} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-extrabold text-[#12263F] sm:text-base">
                <span className="sm:hidden">{isAccountAvatar ? "Ảnh đại diện" : "Chỉnh ảnh CV"}</span>
                <span className="hidden sm:inline">
                  {isAccountAvatar ? "Chỉnh sửa ảnh đại diện tài khoản" : "Chỉnh sửa ảnh chân dung CV"}
                </span>
              </h2>
              <p className="hidden text-xs text-slate-600 sm:block">
                {isAccountAvatar
                  ? "Cắt khung vuông hoặc tròn, căn sáng và lưu trực tiếp cho tài khoản của bạn"
                  : `Cắt khung, căn sáng và xem trước trực tiếp cho mẫu ${templateName}`}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {hasSource && (
              <>
                <button
                  type="button"
                  disabled={!canUndo}
                  onClick={() => setHistory((p) => undoPhotoHistory(p))}
                  aria-label="Hoàn tác chỉnh ảnh"
                  title="Hoàn tác (Ctrl+Z)"
                  className="inline-flex size-8 sm:size-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-35 cursor-pointer"
                >
                  <Undo2 size={15} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={!canRedo}
                  onClick={() => setHistory((p) => redoPhotoHistory(p))}
                  aria-label="Làm lại chỉnh ảnh"
                  title="Làm lại (Ctrl+Y)"
                  className="inline-flex size-8 sm:size-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-35 cursor-pointer"
                >
                  <Redo2 size={15} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowBefore((v) => !v)}
                  onPointerDown={() => setShowBefore(true)}
                  onPointerUp={() => setShowBefore(false)}
                  onPointerLeave={() => {
                    if (showBefore) setShowBefore(false);
                  }}
                  aria-pressed={showBefore}
                  title="Giữ hoặc nhấn để so sánh với ảnh gốc"
                  className={`inline-flex min-h-[32px] sm:min-h-[34px] items-center gap-1 rounded-lg border px-2 sm:px-2.5 text-xs font-bold transition-colors cursor-pointer ${
                    showBefore
                      ? "border-[#329DD2] bg-sky-50 text-[#1A73A8]"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <SplitSquareHorizontal size={14} aria-hidden="true" />
                  <span className="hidden sm:inline">{showBefore ? "Đang xem ảnh gốc" : "So sánh gốc"}</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng trình chỉnh sửa ảnh"
              className="inline-flex size-8 sm:size-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Body: Center Canvas Stage + Right Tool Panel (Mobile stacked, single scroll area for tools) */}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
          {/* Center Stage */}
          <div
            className={`relative flex flex-col items-center justify-center overflow-hidden bg-slate-100/90 px-3 py-2.5 sm:p-5 ${
              hasSource ? "shrink-0 lg:min-h-0 lg:flex-1" : "flex-1"
            } ${dragActive ? "ring-2 ring-inset ring-[#329DD2] bg-sky-50/70" : ""}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              const f = e.dataTransfer?.files?.[0];
              if (f) void handleFileSelected(f);
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void handleFileSelected(f);
              }}
            />

            {error && (
              <div
                role="alert"
                className="mb-3 flex max-w-md items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700"
              >
                <AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {loadingImg ? (
              <div className="flex flex-col items-center gap-2 text-xs font-semibold text-slate-600">
                <Loader2 size={24} className="animate-spin text-[#329DD2]" aria-hidden="true" />
                Đang đọc và tối ưu ảnh…
              </div>
            ) : !hasSource ? (
              <div className="flex w-full max-w-md flex-col items-center rounded-2xl border-2 border-dashed border-slate-300 bg-white/90 px-6 py-8 text-center">
                <span className="flex size-12 items-center justify-center rounded-2xl bg-sky-50 text-[#329DD2]">
                  <Upload size={22} aria-hidden="true" />
                </span>
                <h3 className="mt-3 text-sm font-extrabold text-[#12263F]">
                  Tải ảnh chân dung cho CV của bạn
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Kéo thả ảnh vào đây, chọn từ thiết bị hoặc nhấn <strong>Ctrl+V</strong> để dán ảnh. Hỗ trợ JPG, PNG, WebP (tối đa 10 MB).
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#329DD2] px-5 text-xs font-bold text-white hover:bg-[#2388BC] cursor-pointer"
                  >
                    <Upload size={14} aria-hidden="true" />
                    Chọn ảnh từ máy
                  </button>
                  <button
                    type="button"
                    onClick={handleClipboardButton}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <ClipboardPaste size={14} aria-hidden="true" />
                    Dán từ clipboard
                  </button>
                  {profileAvatarUrl && (
                    <button
                      type="button"
                      onClick={() => void loadImageSource(profileAvatarUrl, { label: "Ảnh từ hồ sơ cá nhân" })}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-4 text-xs font-bold text-[#1A73A8] hover:bg-sky-100 cursor-pointer"
                    >
                      <UserRound size={14} aria-hidden="true" />
                      Dùng ảnh hồ sơ
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3">
                {/* Interactive Crop & Frame Preview Container */}
                <div
                  ref={stageContainerRef}
                  className="relative select-none touch-none overflow-hidden shadow-md"
                  style={{
                    borderRadius: frameRadiusStyle(state.frameShape),
                    padding: `${state.framePadding}px`,
                    border: state.frameBorder === "none" ? "1px solid rgba(15,23,42,0.08)" : `2px solid ${previewBorderColor}`,
                    background:
                      state.canvasBg === "transparent"
                        ? "repeating-conic-gradient(#e2e8f0 0% 25%, #ffffff 0% 50%) 50% / 14px 14px"
                        : state.canvasBg,
                    cursor: "grab",
                  }}
                  onPointerDown={onPointerDown}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUpOrCancel}
                  onPointerCancel={onPointerUpOrCancel}
                >
                  <canvas
                    ref={previewCanvasRef}
                    aria-label="Khung xem trước chỉnh sửa ảnh chân dung"
                    className="block max-h-[28dvh] max-w-[68vw] sm:max-h-[40vh] lg:max-h-[50vh] lg:max-w-[420px]"
                    style={{
                      borderRadius: state.framePadding > 0 ? "10px" : frameRadiusStyle(state.frameShape),
                    }}
                  />

                  {/* 3x3 Rule-of-Thirds Alignment Grid */}
                  {showGrid && !showBefore && (
                    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
                      <div className="absolute left-1/3 top-0 bottom-0 w-px bg-white/45 shadow-[0_0_1px_rgba(0,0,0,0.35)]" />
                      <div className="absolute left-2/3 top-0 bottom-0 w-px bg-white/45 shadow-[0_0_1px_rgba(0,0,0,0.35)]" />
                      <div className="absolute top-1/3 left-0 right-0 h-px bg-white/45 shadow-[0_0_1px_rgba(0,0,0,0.35)]" />
                      <div className="absolute top-2/3 left-0 right-0 h-px bg-white/45 shadow-[0_0_1px_rgba(0,0,0,0.35)]" />
                    </div>
                  )}

                  {showBefore && (
                    <span className="pointer-events-none absolute left-2.5 top-2.5 rounded-full bg-slate-900/75 px-2.5 py-0.5 text-[11px] font-bold text-white">
                      Ảnh gốc
                    </span>
                  )}
                </div>

                {/* Quick Stage Actions */}
                <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-slate-200 bg-white px-3 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <Upload size={12} aria-hidden="true" />
                    Đổi ảnh khác
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowGrid((v) => !v)}
                    aria-pressed={showGrid}
                    className={`inline-flex min-h-[32px] items-center gap-1 rounded-full border px-3 font-semibold cursor-pointer ${
                      showGrid ? "border-sky-300 bg-sky-50 text-[#1A73A8]" : "border-slate-200 bg-white text-slate-600"
                    }`}
                  >
                    <Grid3x3 size={12} aria-hidden="true" />
                    Lưới 3×3
                  </button>
                  <button
                    type="button"
                    onClick={() => commitState({ offsetX: 0, offsetY: 0, zoom: 1 })}
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-slate-200 bg-white px-3 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <Maximize2 size={12} aria-hidden="true" />
                    Căn giữa
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      commitState({
                        ...DEFAULT_PHOTO_STATE,
                        frameShape: initialFrameShape || "rounded",
                        frameBorder: initialFrameBorder || "thin",
                        framePadding: initialFramePadding ?? 0,
                        aspect: initialFrameShape === "portrait" ? "3:4" : "1:1",
                        freeRatio: sourceMeta
                          ? Number((sourceMeta.width / Math.max(1, sourceMeta.height)).toFixed(2))
                          : 1,
                      })
                    }
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-slate-200 bg-white px-3 font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Đặt lại tất cả
                  </button>
                </div>
                {sourceMeta && (
                  <p className="hidden text-[11px] text-slate-600 sm:block">
                    Kéo để di chuyển · Cuộn chuột / chụm 2 ngón để phóng to ({sourceMeta.originalWidth}×{sourceMeta.originalHeight}px
                    {sourceMeta.inputKB ? ` · ${sourceMeta.inputKB} KB` : ""})
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Right / Bottom Tool Panel (collapsed on mobile when no photo is loaded; single scroll area) */}
          <aside
            className={`min-h-0 flex-col border-t border-slate-200 bg-white lg:flex lg:w-[348px] lg:flex-none lg:border-l lg:border-t-0 ${
              hasSource ? "flex flex-1" : "hidden"
            }`}
          >
            {/* Tool Tabs */}
            <div role="tablist" aria-label="Công cụ chỉnh sửa ảnh" className="shrink-0 grid grid-cols-4 border-b border-slate-100 bg-slate-50/70">
              {TOOL_TABS.map((t) => {
                const Icon = t.icon;
                const active = toolTab === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    role="tab"
                    disabled={!hasSource}
                    aria-selected={active}
                    onClick={() => {
                      setToolTab(t.key);
                      // Hide alignment grid automatically when switching to color adjustments
                      if (t.key === "adjust") setShowGrid(false);
                      else if (t.key === "crop") setShowGrid(true);
                    }}
                    className={`flex min-h-[42px] flex-col items-center justify-center gap-0.5 border-b-2 px-1 py-1.5 text-[11px] font-bold transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer ${
                      active
                        ? "border-[#329DD2] bg-white text-[#12263F]"
                        : "border-transparent text-slate-600 hover:text-[#12263F]"
                    }`}
                  >
                    <Icon size={14} className={active ? "text-[#329DD2]" : "text-slate-500"} aria-hidden="true" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Tool Controls (single scrollable area) */}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3.5 sm:p-4 space-y-3.5">
              {!hasSource && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
                  Chọn hoặc dán ảnh ở khung bên trái để mở khóa công cụ cắt khung, chỉnh màu và tùy chỉnh kích thước ảnh trên CV.
                </div>
              )}
              <fieldset disabled={!hasSource} className={`space-y-3.5 ${!hasSource ? "opacity-50" : ""}`}>
              {toolTab === "crop" && (
                <>
                  <p className="rounded-xl border border-sky-100 bg-sky-50/70 px-3 py-2 text-[11px] leading-relaxed text-[#1A73A8]">
                    Mẹo cắt ảnh: Ưu tiên khung đầu và vai, tránh để quá nhiều hậu cảnh phía trên.
                  </p>
                  <div>
                    <p className="mb-2 text-xs font-bold text-[#12263F]">Tỷ lệ khung cắt</p>
                    <div className="grid grid-cols-4 gap-1.5">
                      {PHOTO_ASPECT_OPTIONS.map((a) => (
                        <button
                          key={a.key}
                          type="button"
                          onClick={() =>
                            commitState({
                              aspect: a.key,
                              ...(a.key === "3:4"
                                ? { frameShape: "portrait" }
                                : a.key === "1:1" && state.frameShape === "portrait"
                                  ? { frameShape: "rounded" }
                                  : {}),
                            })
                          }
                          className={`min-h-[36px] rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                            state.aspect === a.key
                              ? "border-[#329DD2] bg-sky-50 text-[#1A73A8]"
                              : "border-slate-200 text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          {a.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <SliderRow
                    label="Thu phóng"
                    value={state.zoom}
                    display={`${Math.round(state.zoom * 100)}%`}
                    min={1}
                    max={3}
                    step={0.05}
                    defaultValue={1}
                    onChange={(v) => updateTransient({ zoom: v })}
                    onCommit={flushGesture}
                    onReset={() => commitState({ zoom: 1 })}
                  />

                  <div>
                    <p className="mb-2 text-xs font-bold text-[#12263F]">Xoay &amp; Lật ảnh</p>
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => commitState((cur) => ({ ...cur, rotate90: (cur.rotate90 + 270) % 360 }))}
                        className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <RotateCcw size={13} aria-hidden="true" />
                        -90°
                      </button>
                      <button
                        type="button"
                        onClick={() => commitState((cur) => ({ ...cur, rotate90: (cur.rotate90 + 90) % 360 }))}
                        className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <RotateCw size={13} aria-hidden="true" />
                        +90°
                      </button>
                      <button
                        type="button"
                        onClick={() => commitState((cur) => ({ ...cur, flipX: !cur.flipX }))}
                        aria-pressed={state.flipX}
                        className={`inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl border text-xs font-semibold cursor-pointer ${
                          state.flipX
                            ? "border-[#329DD2] bg-sky-50 text-[#1A73A8]"
                            : "border-slate-200 text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <FlipHorizontal2 size={13} aria-hidden="true" />
                        Lật ngang
                      </button>
                    </div>
                  </div>

                  <SliderRow
                    label="Căn góc nghiêng"
                    value={state.straighten}
                    display={`${state.straighten > 0 ? "+" : ""}${state.straighten}°`}
                    min={-45}
                    max={45}
                    step={1}
                    defaultValue={0}
                    onChange={(v) => updateTransient({ straighten: v })}
                    onCommit={flushGesture}
                    onReset={() => commitState({ straighten: 0 })}
                  />
                </>
              )}

              {toolTab === "adjust" && (
                <>
                  <SliderRow
                    label="Độ sáng"
                    value={state.brightness}
                    display={`${state.brightness > 0 ? "+" : ""}${state.brightness}`}
                    min={-40}
                    max={40}
                    step={1}
                    defaultValue={0}
                    onChange={(v) => updateTransient({ brightness: v })}
                    onCommit={flushGesture}
                    onReset={() => commitState({ brightness: 0 })}
                  />
                  <SliderRow
                    label="Độ tương phản"
                    value={state.contrast}
                    display={`${state.contrast > 0 ? "+" : ""}${state.contrast}`}
                    min={-40}
                    max={40}
                    step={1}
                    defaultValue={0}
                    onChange={(v) => updateTransient({ contrast: v })}
                    onCommit={flushGesture}
                    onReset={() => commitState({ contrast: 0 })}
                  />
                  <SliderRow
                    label="Độ bão hòa màu"
                    value={state.saturation}
                    display={`${state.saturation > 0 ? "+" : ""}${state.saturation}`}
                    min={-100}
                    max={40}
                    step={1}
                    defaultValue={0}
                    onChange={(v) => updateTransient({ saturation: v })}
                    onCommit={flushGesture}
                    onReset={() => commitState({ saturation: 0 })}
                  />
                  <SliderRow
                    label="Nhiệt độ màu"
                    value={state.temperature}
                    display={`${state.temperature > 0 ? "+" : ""}${state.temperature}`}
                    min={-30}
                    max={30}
                    step={1}
                    defaultValue={0}
                    onChange={(v) => updateTransient({ temperature: v })}
                    onCommit={flushGesture}
                    onReset={() => commitState({ temperature: 0 })}
                  />
                  <label className="flex min-h-[40px] cursor-pointer items-center justify-between rounded-xl border border-slate-200 px-3 text-xs font-bold text-[#12263F]">
                    <span>Chế độ Đen trắng</span>
                    <input
                      type="checkbox"
                      checked={state.grayscale}
                      onChange={(e) => commitState({ grayscale: e.target.checked })}
                      className="size-4 accent-[#329DD2]"
                    />
                  </label>
                </>
              )}

              {toolTab === "frame" && (
                <>
                  <div>
                    <p className="mb-2 text-xs font-bold text-[#12263F]">Kiểu khung ảnh trên CV</p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {PHOTO_FRAME_OPTIONS.map((f) => (
                        <button
                          key={f.key}
                          type="button"
                          onClick={() =>
                            commitState({
                              frameShape: f.key,
                              ...(f.key === "portrait" ? { aspect: "3:4" } : state.aspect === "3:4" ? { aspect: "1:1" } : {}),
                            })
                          }
                          className={`min-h-[36px] rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                            state.frameShape === f.key
                              ? "border-[#329DD2] bg-sky-50 text-[#1A73A8]"
                              : "border-slate-200 text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 text-xs font-bold text-[#12263F]">Kích thước ảnh trên CV</p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {PHOTO_SIZE_OPTIONS.map((sz) => (
                        <button
                          key={sz.key}
                          type="button"
                          onClick={() => commitState({ frameSize: sz.key })}
                          className={`min-h-[34px] rounded-xl border text-xs font-semibold cursor-pointer ${
                            state.frameSize === sz.key
                              ? "border-[#329DD2] bg-sky-50 text-[#1A73A8]"
                              : "border-slate-200 text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          {sz.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 text-xs font-bold text-[#12263F]">Viền khung</p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {PHOTO_BORDER_OPTIONS.map((b) => (
                        <button
                          key={b.key}
                          type="button"
                          onClick={() => commitState({ frameBorder: b.key })}
                          className={`min-h-[34px] rounded-xl border text-xs font-semibold cursor-pointer ${
                            state.frameBorder === b.key
                              ? "border-[#329DD2] bg-sky-50 text-[#1A73A8]"
                              : "border-slate-200 text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          {b.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 text-xs font-bold text-[#12263F]">Khoảng cách ảnh &amp; viền</p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[0, 2, 4].map((px) => (
                        <button
                          key={px}
                          type="button"
                          onClick={() => commitState({ framePadding: px })}
                          className={`min-h-[34px] rounded-xl border text-xs font-semibold cursor-pointer ${
                            state.framePadding === px
                              ? "border-[#329DD2] bg-sky-50 text-[#1A73A8]"
                              : "border-slate-200 text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          {px === 0 ? "Sát viền" : `${px}px`}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Mini CV Header Context Preview */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                    <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Xem trước trên đầu mẫu {templateName}
                    </p>
                    <div className="flex items-center gap-3 rounded-lg bg-white p-2.5 border border-slate-100">
                      <div
                        className="shrink-0 flex items-center justify-center text-[10px] font-bold text-white"
                        style={{
                          width: "36px",
                          height: state.frameShape === "portrait" ? "48px" : "36px",
                          borderRadius: frameRadiusStyle(state.frameShape),
                          border: state.frameBorder === "none" ? "none" : `2px solid ${previewBorderColor}`,
                          backgroundColor: templateAccent,
                        }}
                      >
                        Ảnh
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-extrabold text-[#12263F]">{candidateName}</p>
                        <p className="truncate text-[11px] font-semibold" style={{ color: templateAccent }}>
                          {candidateTitle}
                        </p>
                      </div>
                    </div>
                  </div>
                </>
              )}

              {toolTab === "bg" && (
                <div className="space-y-3">
                  <div>
                    <p className="mb-2 text-xs font-bold text-[#12263F]">Màu nền khung ảnh</p>
                    <div className="grid grid-cols-2 gap-2">
                      {PHOTO_BG_OPTIONS.map((bg) => (
                        <button
                          key={bg.key}
                          type="button"
                          onClick={() => commitState({ canvasBg: bg.key })}
                          className={`flex min-h-[38px] items-center gap-2 rounded-xl border px-3 text-xs font-semibold cursor-pointer ${
                            state.canvasBg === bg.key
                              ? "border-[#329DD2] bg-sky-50 text-[#1A73A8]"
                              : "border-slate-200 text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          <span
                            className="size-4 shrink-0 rounded-full border border-slate-300"
                            style={{
                              background:
                                bg.swatch === "transparent"
                                  ? "repeating-conic-gradient(#cbd5e1 0% 25%, #fff 0% 50%) 50% / 8px 8px"
                                  : bg.swatch,
                            }}
                          />
                          {bg.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
                    Màu nền áp dụng cho ảnh PNG/WebP có vùng trong suốt hoặc phần canvas dư khi xoay góc.
                  </p>
                </div>
              )}

              </fieldset>

              {/* Remove / Hide Photo Actions */}
              {(currentAvatarUrl || hasSource) && (
                <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                  {!isAccountAvatar && onHideAvatar && (
                    <button
                      type="button"
                      onClick={() => {
                        onHideAvatar();
                        onClose();
                      }}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                    >
                      <EyeOff size={13} aria-hidden="true" />
                      Ẩn ảnh trên CV
                    </button>
                  )}
                  {onRemovePhoto && !confirmingRemove && (
                    <button
                      type="button"
                      disabled={exporting}
                      onClick={() => setConfirmingRemove(true)}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-lg px-3 text-xs font-semibold text-slate-500 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 size={13} aria-hidden="true" />
                      {isAccountAvatar ? "Xóa ảnh đại diện" : "Xóa ảnh khỏi CV"}
                    </button>
                  )}
                  {onRemovePhoto && confirmingRemove && (
                    <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-red-200 bg-red-50/70 px-2.5 py-1.5 text-xs">
                      <span className="font-semibold text-red-800">Xác nhận xóa ảnh?</span>
                      <button
                        type="button"
                        disabled={exporting}
                        onClick={async () => {
                          setExporting(true);
                          setError("");
                          try {
                            const ok = await onRemovePhoto();
                            if (ok !== false) onClose();
                          } catch (err) {
                            setError(err.message || "Không thể xóa ảnh lúc này.");
                          } finally {
                            setExporting(false);
                            setConfirmingRemove(false);
                          }
                        }}
                        className="rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-red-700 cursor-pointer"
                      >
                        Xóa
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmingRemove(false)}
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                      >
                        Giữ lại
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </aside>
        </div>

        {/* Footer Actions + Honest Persistence Notice (compact single row on mobile) */}
        <footer className="shrink-0 flex items-center justify-between gap-2 border-t border-slate-200 bg-white px-3.5 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:px-5 sm:py-3">
          <p className="hidden max-w-md text-[11px] leading-snug text-slate-600 sm:block">
            {footerNotice ||
              (isAccountAvatar
                ? "Ảnh đại diện tài khoản được lưu độc lập với ảnh chân dung trên CV (JPG/PNG tối đa 2 MB)."
                : "Ảnh được xử lý trực tiếp trên trình duyệt và hiển thị khi in PDF.")}
          </p>
          <div className="flex w-full items-center justify-end gap-2 sm:w-auto">
            {hasSource && (
              <button
                type="button"
                disabled={exporting}
                onClick={handleDownloadEdited}
                aria-label="Tải ảnh đã chỉnh về máy"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 sm:px-3.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
              >
                <Download size={14} aria-hidden="true" />
                <span className="hidden sm:inline">Tải ảnh</span>
              </button>
            )}
            <button
              type="button"
              disabled={exporting}
              onClick={onClose}
              className="min-h-[38px] rounded-full border border-slate-200 px-4 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={!hasSource || exporting}
              onClick={handleApply}
              className="inline-flex min-h-[38px] flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-full bg-[#329DD2] px-5 text-xs font-bold text-white shadow-xs hover:bg-[#2388BC] disabled:opacity-45 cursor-pointer"
            >
              {exporting ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <Check size={14} aria-hidden="true" />}
              {exporting
                ? "Đang lưu…"
                : applyLabel || (isAccountAvatar ? "Lưu ảnh đại diện" : "Áp dụng vào CV")}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}

function SliderRow({ label, value, display, min, max, step, defaultValue, onChange, onCommit, onReset }) {
  const modified = Number(value) !== Number(defaultValue);
  const pct = Math.max(0, Math.min(100, ((Number(value) - Number(min)) / Math.max(0.0001, Number(max) - Number(min))) * 100));
  return (
    <label className="block space-y-1.5 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="font-bold text-[#12263F]">{label}</span>
        <div className="flex items-center gap-2">
          <span className="font-semibold tabular-nums text-slate-600">{display}</span>
          {modified && (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                if (onReset) onReset();
                else onChange(defaultValue);
              }}
              className="text-[11px] font-bold text-[#1A73A8] hover:underline cursor-pointer"
            >
              Đặt lại
            </button>
          )}
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        onPointerUp={onCommit}
        onPointerCancel={onCommit}
        onBlur={onCommit}
        onKeyUp={onCommit}
        style={{ "--slider-pct": `${pct.toFixed(1)}%` }}
        className="cv-photo-slider"
      />
    </label>
  );
}
