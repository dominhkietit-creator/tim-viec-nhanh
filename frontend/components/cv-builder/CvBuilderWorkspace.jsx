"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  Columns2,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileText,
  GripVertical,
  History,
  Layers,
  LayoutTemplate,
  Loader2,
  Maximize2,
  Palette,
  PenLine,
  Plus,
  Printer,
  Redo2,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Undo2,
  UserRoundCheck,
  WifiOff,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { apiRequest, deleteCvPortrait, duplicateCv, uploadCvPortrait } from "@/lib/apiClient";
import { detectUnreplacedPlaceholders } from "@/lib/cv-quality-engine";
import {
  buildPhotoUploadFormData,
  formatPhotoUploadError,
  isPrivateCvPortraitUrl,
} from "@/lib/cv-photo-studio";
import { useAuthorizedPortraitUrl } from "@/lib/useAuthorizedPortraitUrl";
import {
  checkAccentReadability,
  createEmptyCvDocument,
  createHistoryState,
  createMultiPageDemoCv,
  createSampleCvDocument,
  CV_FONT_OPTIONS,
  CV_SECTION_DEFS,
  CV_SPACING_PRESETS,
  CV_TEMPLATES_V2,
  getTemplateByKey,
  normalizeCvDocument,
  prepareDuplicateCvDocument,
  pushHistory,
  redoHistory,
  reorderList,
  switchCvTemplate,
  toBackendCvPayload,
  undoHistory,
  validateCvDocument,
} from "@/lib/cv-builder-v2";
import { toast, useStore } from "@/lib/store";
import CvTemplateRenderer from "./CvTemplateRenderer";
import { CvProfileImportModal, CvVersionHistoryDrawer } from "./CvBuilderOverlays";

// Lazy-load Photo Studio & CV Quality Review ONLY when candidate opens them
const CvPhotoStudioModal = dynamic(() => import("./CvPhotoStudioModal"), { ssr: false });
const CvQualityReviewPanel = dynamic(() => import("./CvQualityReviewPanel"), { ssr: false });

const RAIL_TABS = [
  { key: "content", label: "Nội dung", icon: PenLine },
  { key: "layout", label: "Bố cục", icon: Layers },
  { key: "templates", label: "Mẫu CV", icon: LayoutTemplate },
  { key: "style", label: "Thiết kế", icon: Palette },
  { key: "page", label: "Trang A4", icon: SlidersHorizontal },
  { key: "review", label: "Đánh giá", icon: Sparkles },
];

export default function CvBuilderWorkspace() {
  const params = useSearchParams();
  const initialTemplate = params.get("template") || "midnight";
  const accentParam = params.get("accent");
  const cvIdParam = params.get("cvId");
  const modeParam = params.get("mode"); // "blank" | "sample"
  const demoParam = params.get("demo"); // "2page" | "3page"
  const sourceParam = params.get("source"); // "profile"
  const session = useStore((s) => s.session);
  const ready = useStore((s) => s.ready);
  const isCandidate = session?.role === "CANDIDATE" && Boolean(session?.accessToken);

  const [history, setHistory] = useState(() => {
    const base =
      demoParam === "3page"
        ? createMultiPageDemoCv(initialTemplate, 3)
        : demoParam === "2page"
          ? createMultiPageDemoCv(initialTemplate, 2)
          : modeParam === "blank" || sourceParam === "profile"
            ? createEmptyCvDocument(initialTemplate)
            : createSampleCvDocument(initialTemplate);
    if (accentParam && /^#[0-9a-fA-F]{6}$/.test(accentParam)) {
      base.design = {
        ...base.design,
        theme: { ...base.design.theme, accentColor: accentParam },
      };
    }
    return createHistoryState(base);
  });
  const doc = history.present;

  const [loadingRemote, setLoadingRemote] = useState(Boolean(cvIdParam));
  const [railTab, setRailTab] = useState("content"); // content | layout | templates | style | page
  const [viewMode, setViewMode] = useState("split"); // split | edit | preview | focus
  const [mobileTab, setMobileTab] = useState("content"); // content | design | preview
  const rawSectionParam = (params.get("section") || "").trim().toLowerCase();
  const validInitialSection = [
    "personal",
    "summary",
    "experience",
    "skills",
    "education",
    "projects",
    "certifications",
    "languages",
  ].includes(rawSectionParam)
    ? rawSectionParam
    : "personal";
  const [activeSection, setActiveSection] = useState(validInitialSection);
  const [openSections, setOpenSections] = useState(() => {
    const base = new Set(["personal", "summary", "experience", "projects"]);
    if (validInitialSection) base.add(validInitialSection);
    return base;
  });

  useEffect(() => {
    if (!rawSectionParam || validInitialSection === "personal") return;
    const t = setTimeout(() => {
      document
        .getElementById(`cv-editor-sec-${validInitialSection}`)
        ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 350);
    return () => clearTimeout(t);
  }, [rawSectionParam, validInitialSection]);
  const [zoom, setZoom] = useState(0.76);
  const [pageCount, setPageCount] = useState(1);
  const [dragIndex, setDragIndex] = useState(null);
  const [dropIndex, setDropIndex] = useState(null);
  const [versionDrawerOpen, setVersionDrawerOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(sourceParam === "profile");
  const [photoStudioOpen, setPhotoStudioOpen] = useState(false);
  const [localPhotoMeta, setLocalPhotoMeta] = useState(null); // { objectUrl, sizeKB, width, height }
  const [photoStatus, setPhotoStatus] = useState("idle"); // idle | uploading | saved | error | temp
  const [photoError, setPhotoError] = useState("");
  const localPhotoUrlRef = useRef("");
  const pendingPortraitRef = useRef(null); // { blob, mime, sizeKB, width, height }
  const portraitBusyRef = useRef(false);
  const duplicateBusyRef = useRef(false);
  const [isOffline, setIsOffline] = useState(false);

  // Guaranteed cleanup of ephemeral local photo objectURL on unmount
  useEffect(() => {
    return () => {
      if (localPhotoUrlRef.current) {
        URL.revokeObjectURL(localPhotoUrlRef.current);
        localPhotoUrlRef.current = "";
      }
      pendingPortraitRef.current = null;
    };
  }, []);

  // Resolve private CV portrait (/api/cvs/{id}/portrait/{key}) with Bearer JWT into an ephemeral display URL
  const { src: authorizedPortraitSrc, loading: portraitLoading } = useAuthorizedPortraitUrl(
    doc.personal.avatarUrl,
    session
  );
  const currentOwnerKey = session?.id ?? "guest";
  const displayAvatarUrl =
    (localPhotoMeta?.ownerKey === currentOwnerKey ? localPhotoMeta.objectUrl : "") ||
    authorizedPortraitSrc ||
    "";
  const previewDoc = useMemo(
    () => ({
      ...doc,
      personal: { ...doc.personal, avatarUrl: displayAvatarUrl },
    }),
    [doc, displayAvatarUrl]
  );

  const clearLocalPhotoPreview = useCallback(() => {
    if (localPhotoUrlRef.current) {
      URL.revokeObjectURL(localPhotoUrlRef.current);
      localPhotoUrlRef.current = "";
    }
    setLocalPhotoMeta(null);
  }, []);

  // Clear ephemeral local portrait previews & pending uploads on logout or account switch
  useEffect(() => {
    pendingPortraitRef.current = null;
    if (localPhotoUrlRef.current) {
      URL.revokeObjectURL(localPhotoUrlRef.current);
      localPhotoUrlRef.current = "";
    }
  }, [session?.id]);

  // Persistence & Autosave state
  const [savedId, setSavedId] = useState(cvIdParam ? Number(cvIdParam) : null);
  const [serverVersion, setServerVersion] = useState(null);
  const [saveState, setSaveState] = useState("idle"); // idle | dirty | saving | saved | error | conflict
  const [saveError, setSaveError] = useState("");
  const [validationErrors, setValidationErrors] = useState({});
  const saveSeqRef = useRef(0);
  const previewSheetRef = useRef(null);

  // Load existing CV by ?cvId= when authenticated
  useEffect(() => {
    if (!cvIdParam || !isCandidate) {
      return undefined;
    }
    const controller = new AbortController();
    apiRequest(`/api/cvs/${cvIdParam}`, {
      session: { accessToken: session.accessToken },
      signal: controller.signal,
    })
      .then((res) => {
        if (controller.signal.aborted) return;
        const normalized = normalizeCvDocument(res, initialTemplate);
        setHistory(createHistoryState(normalized));
        setSavedId(res.id);
        setServerVersion(res.version ?? 1);
        setSaveState("saved");
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setSaveError(err.message || "Không thể tải CV từ tài khoản.");
          setSaveState("error");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingRemote(false);
      });
    return () => controller.abort();
  }, [cvIdParam, isCandidate, session?.accessToken, initialTemplate]);

  // Measure real A4 rendered height for multi-page indicator
  useEffect(() => {
    const el = previewSheetRef.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver((entries) => {
      const h = entries[0]?.contentRect?.height || 1123;
      setPageCount(Math.max(1, Math.ceil((h - 4) / 1123)));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [doc]);

  const updateDoc = useCallback((updater) => {
    setHistory((prev) => {
      const next = typeof updater === "function" ? updater(prev.present) : updater;
      return pushHistory(prev, next);
    });
    setSaveState("dirty");
    setSaveError("");
  }, []);

  const handleUndo = useCallback(() => {
    setHistory((prev) => undoHistory(prev));
    setSaveState("dirty");
  }, []);

  const handleRedo = useCallback(() => {
    setHistory((prev) => redoHistory(prev));
    setSaveState("dirty");
  }, []);

  // Global keyboard shortcuts (Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y / Escape drag cancel)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape" && dragIndex !== null) {
        setDragIndex(null);
        setDropIndex(null);
        return;
      }
      const tag = e.target?.tagName?.toLowerCase();
      const isTextInput = tag === "input" || tag === "textarea" || e.target?.isContentEditable;
      if ((e.ctrlKey || e.metaKey) && !isTextInput) {
        if (e.key.toLowerCase() === "z" && !e.shiftKey) {
          e.preventDefault();
          handleUndo();
        } else if ((e.key.toLowerCase() === "z" && e.shiftKey) || e.key.toLowerCase() === "y") {
          e.preventDefault();
          handleRedo();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [dragIndex, handleUndo, handleRedo]);

  // Monitor network connectivity (offline indicator)
  useEffect(() => {
    const onOffline = () => setIsOffline(true);
    const onOnline = () => setIsOffline(false);
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    return () => {
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
    };
  }, []);

  // Warn before leaving when unsaved changes exist
  useEffect(() => {
    if (saveState !== "dirty") return undefined;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [saveState]);

  const persistCv = useCallback(
    async ({ silent = false, forceNewCopy = false } = {}) => {
      if (!isCandidate) {
        if (!silent) toast("Vui lòng đăng nhập tài khoản Ứng viên để lưu CV.", "warning");
        return false;
      }
      if (isOffline) {
        setSaveState("error");
        setSaveError("Đang mất kết nối mạng. Nội dung của bạn vẫn được giữ trên màn hình.");
        return false;
      }
      const errs = validateCvDocument(doc);
      if (Object.keys(errs).length > 0) {
        setValidationErrors(errs);
        if (!silent) toast("Vui lòng kiểm tra lại tên CV và thông tin cá nhân.", "danger");
        return false;
      }
      if (forceNewCopy && duplicateBusyRef.current) {
        return false;
      }
      if (forceNewCopy) duplicateBusyRef.current = true;
      setValidationErrors({});
      const seq = ++saveSeqRef.current;
      setSaveState("saving");
      setSaveError("");

      try {
        const isUpdate = Boolean(savedId) && !forceNewCopy;
        let res;
        if (forceNewCopy && savedId) {
          // Official backend duplicate API: clones CV + independent portrait URL (reusing content hash),
          // preserving template, theme, and hidden sections without referencing the original CV's private URL.
          const copyTitle = `${(doc.title || "CV của tôi").trim()} (Bản sao)`.slice(0, 200);
          res = await duplicateCv(savedId, copyTitle, session);
        } else {
          const copyDoc = forceNewCopy ? prepareDuplicateCvDocument(doc) : doc;
          const payload = toBackendCvPayload(copyDoc, {
            expectedVersion: isUpdate ? serverVersion : null,
          });
          res = await apiRequest(isUpdate ? `/api/cvs/${savedId}` : "/api/cvs", {
            session,
            method: isUpdate ? "PUT" : "POST",
            body: payload,
          });
        }
        // Ignore stale out-of-order responses
        if (seq !== saveSeqRef.current) return false;
        let latestId = res.id;
        let latestVersion = res.version ?? (serverVersion ? serverVersion + 1 : 1);
        setSavedId(latestId);
        setServerVersion(latestVersion);
        if (forceNewCopy && savedId) {
          // Sync editor state with the newly cloned CV (including its own independent portrait URL)
          const clonedNormalized = normalizeCvDocument(res, doc.templateId);
          setHistory({ past: [], present: clonedNormalized, future: [] });
        }

        // If this was a newly created CV with a pending local portrait, upload it now (never creating a duplicate CV)
        if (!isUpdate && pendingPortraitRef.current) {
          const pending = pendingPortraitRef.current;
          portraitBusyRef.current = true;
          setPhotoStatus("uploading");
          setPhotoError("");
          try {
            const formData = buildPhotoUploadFormData(pending.blob, pending.mime, "portrait");
            const updatedWithPhoto = await uploadCvPortrait(latestId, latestVersion, formData, session);
            latestVersion = updatedWithPhoto.version ?? latestVersion + 1;
            const persistedUrl = updatedWithPhoto.structuredContent?.personal?.avatarUrl || "";
            setServerVersion(latestVersion);
            setHistory((prev) => ({
              ...prev,
              present: {
                ...prev.present,
                personal: { ...prev.present.personal, avatarUrl: persistedUrl },
              },
            }));
            pendingPortraitRef.current = null;
            clearLocalPhotoPreview();
            setPhotoStatus("saved");
          } catch (photoErr) {
            setPhotoStatus("error");
            setPhotoError(formatPhotoUploadError(photoErr));
            setSaveState("saved");
            if (!silent) {
              toast("Đã lưu nội dung CV, nhưng chưa tải được ảnh chân dung. Bạn có thể bấm Thử lại.", "warning");
            }
            return true;
          } finally {
            portraitBusyRef.current = false;
          }
        }

        setSaveState("saved");
        if (!silent) toast(forceNewCopy ? "Đã lưu thành bản sao CV mới." : "Đã lưu CV vào tài khoản.", "success");
        return true;
      } catch (err) {
        if (seq !== saveSeqRef.current) return false;
        if (err.status === 409) {
          setSaveState("conflict");
          setSaveError("Có phiên bản mới hơn trên máy chủ. Nội dung đang sửa của bạn vẫn được giữ an toàn.");
          toast("Phát hiện xung đột phiên bản CV.", "danger");
        } else {
          setSaveState("error");
          setSaveError(err.message || "Lưu CV thất bại. Vui lòng thử lại.");
          if (!silent) toast(err.message || "Không thể lưu CV.", "danger");
        }
        return false;
      } finally {
        if (forceNewCopy) duplicateBusyRef.current = false;
      }
    },
    [isCandidate, isOffline, doc, savedId, serverVersion, session, clearLocalPhotoPreview]
  );

  const retryPendingPortraitUpload = useCallback(async () => {
    if (!savedId || !isCandidate || !pendingPortraitRef.current || portraitBusyRef.current) return;
    const pending = pendingPortraitRef.current;
    portraitBusyRef.current = true;
    setPhotoStatus("uploading");
    setPhotoError("");
    try {
      const formData = buildPhotoUploadFormData(pending.blob, pending.mime, "portrait");
      const updated = await uploadCvPortrait(savedId, serverVersion ?? 1, formData, session);
      const persistedUrl = updated.structuredContent?.personal?.avatarUrl || "";
      setServerVersion(updated.version ?? (serverVersion ? serverVersion + 1 : 1));
      setHistory((prev) => ({
        ...prev,
        present: {
          ...prev.present,
          personal: { ...prev.present.personal, avatarUrl: persistedUrl },
        },
      }));
      pendingPortraitRef.current = null;
      clearLocalPhotoPreview();
      setPhotoStatus("saved");
      setSaveState("saved");
      toast("Đã lưu ảnh chân dung vào CV.", "success");
    } catch (err) {
      if (err.status === 409) {
        setSaveState("conflict");
        setSaveError("CV đã có phiên bản mới hơn. Hãy tải bản mới nhất rồi áp dụng lại ảnh.");
      }
      setPhotoStatus("error");
      setPhotoError(formatPhotoUploadError(err));
      toast(formatPhotoUploadError(err), "danger");
    } finally {
      portraitBusyRef.current = false;
    }
  }, [savedId, isCandidate, serverVersion, session, clearLocalPhotoPreview]);

  // Debounced Autosave (only when authenticated, CV saved, dirty, and no portrait upload in flight)
  useEffect(() => {
    if (!isCandidate || !savedId || saveState !== "dirty" || portraitBusyRef.current) return undefined;
    const timer = setTimeout(() => {
      if (!portraitBusyRef.current) {
        void persistCv({ silent: true });
      }
    }, 2200);
    return () => clearTimeout(timer);
  }, [isCandidate, savedId, saveState, persistCv]);

  const [placeholderExportConfirm, setPlaceholderExportConfirm] = useState(null);

  const executePrintPdf = async () => {
    try {
      if (typeof document !== "undefined" && document.fonts?.ready) {
        await Promise.race([
          document.fonts.ready,
          new Promise((resolve) => setTimeout(resolve, 1500)),
        ]);
      }
    } catch {
      // Proceed with print even if FontFaceSet rejects
    }
    window.print();
  };

  const executeDownloadBackendPdf = async () => {
    if (!savedId || !isCandidate) return;
    try {
      const response = await fetch(`/api/cvs/${savedId}/pdf`, {
        headers: { Authorization: `Bearer ${session.accessToken}` },
      });
      if (!response.ok) throw new Error("Không tải được tệp PDF từ máy chủ.");
      const url = URL.createObjectURL(await response.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = `${doc.title || "cv"}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      toast(err.message || "Không tải được PDF.", "danger");
    }
  };

  const handlePrintPdf = async () => {
    const placeholders = detectUnreplacedPlaceholders(doc);
    if (placeholders.length > 0) {
      setPlaceholderExportConfirm({ action: "print", placeholders });
      return;
    }
    await executePrintPdf();
  };

  const handleDownloadBackendPdf = async () => {
    if (!savedId || !isCandidate) return;
    const placeholders = detectUnreplacedPlaceholders(doc);
    if (placeholders.length > 0) {
      setPlaceholderExportConfirm({ action: "backend-pdf", placeholders });
      return;
    }
    await executeDownloadBackendPdf();
  };

  const orderedSections = useMemo(() => {
    return [...(doc.design?.sections || [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  }, [doc.design?.sections]);

  const moveSection = (fromIdx, toIdx) => {
    const moved = reorderList(orderedSections, fromIdx, toIdx).map((s, idx) => ({
      ...s,
      order: (idx + 1) * 10,
    }));
    updateDoc((prev) => ({
      ...prev,
      design: { ...prev.design, sections: moved },
    }));
  };

  const toggleSectionEnabled = (type) => {
    updateDoc((prev) => ({
      ...prev,
      design: {
        ...prev.design,
        sections: (prev.design?.sections || []).map((s) =>
          s.type === type ? { ...s, enabled: !s.enabled } : s
        ),
      },
    }));
  };

  const updateTheme = (patch) => {
    updateDoc((prev) => ({
      ...prev,
      design: {
        ...prev.design,
        theme: { ...prev.design.theme, ...patch },
        page: patch.pageMargin !== undefined ? { ...prev.design.page, margins: patch.pageMargin } : prev.design.page,
      },
    }));
  };

  const applyPreset = (presetKey) => {
    const preset = CV_SPACING_PRESETS[presetKey];
    if (!preset) return;
    updateTheme({
      preset: presetKey,
      fontSize: preset.fontSize,
      lineHeight: preset.lineHeight,
      sectionSpacing: preset.sectionSpacing,
      pageMargin: preset.pageMargin,
    });
  };

  const resetThemeToTemplate = () => {
    const tpl = getTemplateByKey(doc.design?.templateKey || doc.templateKey);
    updateTheme({ ...tpl.defaultTheme });
    toast(`Đã đặt lại cấu hình mặc định của mẫu ${tpl.name}.`, "success");
  };

  const jumpToEditorSection = (key) => {
    setActiveSection(key);
    setRailTab("content");
    setMobileTab("content");
    setOpenSections((prev) => new Set(prev).add(key));
    requestAnimationFrame(() => {
      document.getElementById(`cv-editor-sec-${key}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  };

  const saveIndicator = (() => {
    if (isOffline) return { text: "Mất kết nối", tone: "text-red-700" };
    if (!ready) return { text: "Đang kiểm tra phiên…", tone: "text-slate-400" };
    if (!isCandidate) return { text: "Chế độ dùng thử (chưa lưu)", tone: "text-amber-700" };
    if (saveState === "saving") return { text: "Đang lưu…", tone: "text-[#1A73A8]" };
    if (saveState === "saved") return { text: "Đã lưu", tone: "text-emerald-700" };
    if (saveState === "conflict") return { text: "Có phiên bản mới hơn", tone: "text-red-700" };
    if (saveState === "error") return { text: "Lưu thất bại", tone: "text-red-700" };
    if (saveState === "dirty") return { text: "Chưa lưu", tone: "text-amber-700" };
    return { text: "Sẵn sàng", tone: "text-slate-500" };
  })();

  if (loadingRemote) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center gap-2 text-sm text-slate-500" role="status">
        <Loader2 size={18} className="animate-spin text-[#329DD2]" aria-hidden="true" />
        Đang tải nội dung CV…
      </div>
    );
  }

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col bg-[#EEF2F6] text-slate-900">
      {/* ==================== TOP WORKSPACE TOOLBAR ==================== */}
      <header className="cv-no-print sticky top-16 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-5">
          {/* Left: Back + Editable Title + Save Status */}
          <div className="flex min-w-0 flex-1 basis-full sm:basis-auto items-center gap-2.5">
            <Link
              href={isCandidate ? "/my-jobs?section=cv" : "/cv-templates"}
              aria-label="Quay lại danh sách mẫu CV"
              className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-[#12263F]"
            >
              <ArrowLeft size={16} aria-hidden="true" />
            </Link>

            <div className="min-w-[140px] flex-1 sm:max-w-xs">
              <input
                type="text"
                value={doc.title}
                onChange={(e) => updateDoc((prev) => ({ ...prev, title: e.target.value }))}
                maxLength={200}
                aria-label="Tên CV"
                className={`w-full truncate rounded-lg border bg-transparent px-2 py-1 text-sm font-extrabold text-[#12263F] outline-none transition-colors hover:bg-slate-50 focus:border-[#329DD2] focus:bg-white ${
                  validationErrors.title ? "border-red-400" : "border-transparent"
                }`}
              />
            </div>

            <span className={`hidden md:inline-flex items-center gap-1 text-xs font-semibold ${saveIndicator.tone}`}>
              {saveState === "saving" && <Loader2 size={12} className="animate-spin" aria-hidden="true" />}
              {saveState === "saved" && <Check size={12} aria-hidden="true" />}
              {saveIndicator.text}
            </span>
          </div>

          {/* Center: Undo / Redo + View Modes (Desktop) */}
          <div className="hidden lg:flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={handleUndo}
              disabled={history.past.length === 0}
              title="Hoàn tác (Ctrl+Z)"
              aria-label="Hoàn tác"
              className="flex size-8 items-center justify-center rounded-lg text-slate-600 hover:bg-white hover:text-[#12263F] disabled:opacity-35 cursor-pointer"
            >
              <Undo2 size={15} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={history.future.length === 0}
              title="Làm lại (Ctrl+Shift+Z)"
              aria-label="Làm lại"
              className="flex size-8 items-center justify-center rounded-lg text-slate-600 hover:bg-white hover:text-[#12263F] disabled:opacity-35 cursor-pointer"
            >
              <Redo2 size={15} aria-hidden="true" />
            </button>

            <span className="mx-1 h-4 w-px bg-slate-200" aria-hidden="true" />

            {[
              { key: "edit", label: "Soạn", icon: PenLine },
              { key: "split", label: "Song song", icon: Columns2 },
              { key: "preview", label: "Xem A4", icon: Eye },
              { key: "focus", label: "Tập trung", icon: Maximize2 },
            ].map((m) => {
              const MIcon = m.icon;
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setViewMode(m.key)}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold transition-colors cursor-pointer ${
                    viewMode === m.key
                      ? "bg-[#12263F] text-white shadow-2xs"
                      : "text-slate-600 hover:bg-white hover:text-[#12263F]"
                  }`}
                >
                  <MIcon size={13} aria-hidden="true" />
                  {m.label}
                </button>
              );
            })}
          </div>

          {/* Right: Profile Import + Version History + Save & Export PDF */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {isOffline && <WifiOff size={15} className="text-red-600" aria-label="Mất kết nối" />}
            <button
              type="button"
              onClick={() => setProfileModalOpen(true)}
              title="Cập nhật từ hồ sơ cá nhân"
              className="hidden sm:inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <UserRoundCheck size={14} className="text-[#329DD2]" aria-hidden="true" />
              <span className="hidden xl:inline">Từ hồ sơ</span>
            </button>
            {isCandidate && (
              <button
                type="button"
                onClick={() => setVersionDrawerOpen(true)}
                title="Lịch sử phiên bản CV"
                aria-label="Lịch sử phiên bản CV"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <History size={14} aria-hidden="true" />
                <span className="hidden xl:inline">Lịch sử</span>
              </button>
            )}
            {isCandidate ? (
              <button
                type="button"
                disabled={saveState === "saving"}
                onClick={() => persistCv({ silent: false })}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-xs font-bold text-[#12263F] hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
              >
                <Save size={14} aria-hidden="true" />
                <span className="hidden sm:inline">Lưu CV</span>
              </button>
            ) : (
              <Link
                href={`/login?next=${encodeURIComponent(`/cv-templates/builder?template=${doc.templateKey}`)}`}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3.5 text-xs font-bold text-amber-800 hover:bg-amber-100"
              >
                Đăng nhập để lưu
              </Link>
            )}

            <button
              type="button"
              onClick={handlePrintPdf}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#329DD2] px-4 text-xs font-bold text-white shadow-2xs transition-colors hover:bg-[#2388BC] cursor-pointer"
            >
              <Printer size={14} aria-hidden="true" />
              Xuất PDF A4
            </button>

            {savedId && isCandidate && (
              <>
                <Link
                  href={`/ai-studio?tool=cv&cvId=${savedId}`}
                  title="Phân tích & góp ý CV này bằng Trợ lý AI"
                  className="hidden md:inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50/70 px-3 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
                >
                  <Sparkles size={14} aria-hidden="true" />
                  <span className="hidden xl:inline">Phân tích AI</span>
                </Link>
                <button
                  type="button"
                  onClick={handleDownloadBackendPdf}
                  title="Tải tệp PDF từ máy chủ"
                  aria-label="Tải tệp PDF từ máy chủ"
                  className="hidden sm:inline-flex min-h-[38px] items-center gap-1 rounded-full border border-slate-200 bg-white px-3 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  <Download size={14} aria-hidden="true" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Conflict / Error Alert Banner */}
        {(saveState === "conflict" || saveState === "error") && saveError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 border-t border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-800"
          >
            <span className="inline-flex items-center gap-1.5">
              <AlertTriangle size={14} aria-hidden="true" />
              {saveError}
            </span>
            {saveState === "conflict" && savedId && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => persistCv({ silent: false, forceNewCopy: true })}
                  className="rounded-full border border-red-300 bg-white px-3 py-1 text-[11px] font-bold text-red-800 hover:bg-red-100 cursor-pointer"
                >
                  Lưu thành bản sao mới
                </button>
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="rounded-full bg-red-700 px-3 py-1 text-[11px] font-bold text-white hover:bg-red-800 cursor-pointer"
                >
                  Tải bản mới nhất
                </button>
              </div>
            )}
          </div>
        )}

        {/* Mobile Tab Switcher (dedicated mobile experience — never shrinks desktop layout) */}
        <div className="flex items-center justify-between border-t border-slate-100 px-3 py-1.5 lg:hidden">
          <div className="flex flex-1 items-center gap-1">
            {[
              { key: "content", label: "Nội dung" },
              { key: "design", label: "Thiết kế & Mẫu" },
              { key: "preview", label: "Xem trước A4" },
            ].map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  setMobileTab(t.key);
                  if (t.key === "design" && railTab === "content") setRailTab("templates");
                  if (t.key === "content") setRailTab("content");
                }}
                className={`min-h-[36px] flex-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  mobileTab === t.key ? "bg-[#12263F] text-white" : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* ==================== MAIN WORKSPACE BODY ==================== */}
      <div className="flex flex-1 overflow-hidden">
        {/* Desktop Left Tool Rail */}
        {viewMode !== "preview" && viewMode !== "focus" && (
          <nav
            aria-label="Công cụ thiết kế CV"
            className="cv-no-print hidden w-[76px] shrink-0 flex-col items-center gap-1.5 border-r border-slate-200 bg-white py-4 lg:flex"
          >
            {RAIL_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = railTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setRailTab(tab.key)}
                  className={`flex w-16 flex-col items-center gap-1 rounded-xl py-2.5 text-[11px] font-bold transition-colors cursor-pointer ${
                    active ? "bg-sky-50 text-[#1A73A8]" : "text-slate-500 hover:bg-slate-50 hover:text-[#12263F]"
                  }`}
                >
                  <Icon size={18} aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        )}

        {/* Editor / Customization Panel */}
        <section
          aria-label="Trình chỉnh sửa CV"
          className={`cv-no-print flex-1 overflow-y-auto border-r border-slate-200 bg-[#F8FAFC] p-4 sm:p-5 ${
            mobileTab === "preview" ? "hidden lg:block" : "block"
          } ${
            viewMode === "preview"
              ? "lg:hidden"
              : viewMode === "split"
                ? "lg:max-w-[500px] xl:max-w-[540px]"
                : "lg:max-w-3xl lg:mx-auto lg:border-x"
          }`}
        >
          {/* Mobile Sub-tabs for Design */}
          {mobileTab === "design" && (
            <div className="mb-4 flex flex-wrap gap-1.5 lg:hidden">
              {RAIL_TABS.filter((t) => t.key !== "content").map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setRailTab(t.key)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-bold cursor-pointer ${
                    railTab === t.key
                      ? "border-[#12263F] bg-[#12263F] text-white"
                      : "border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}

          {/* PANEL 1: CONTENT EDITOR */}
          {railTab === "content" && (
            <div className="space-y-4">
              {/* Quick Sample vs Blank toggle */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs">
                <span className="font-semibold text-slate-600">Chỉnh sửa trực tiếp — cập nhật A4 tức thì</span>
                <button
                  type="button"
                  onClick={() => {
                    updateDoc(createSampleCvDocument(doc.templateKey));
                    toast("Đã nạp lại dữ liệu minh họa mẫu.", "success");
                  }}
                  className="font-bold text-[#329DD2] hover:underline cursor-pointer"
                >
                  Nạp dữ liệu mẫu
                </button>
              </div>

              {/* Personal Info Card */}
              <AccordionCard
                id="cv-editor-sec-personal"
                title="Thông tin cá nhân & Liên hệ"
                open={openSections.has("personal")}
                active={activeSection === "personal"}
                onToggle={() =>
                  setOpenSections((prev) => {
                    const next = new Set(prev);
                    if (next.has("personal")) next.delete("personal");
                    else next.add("personal");
                    return next;
                  })
                }
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <TextField
                    label="Họ và tên *"
                    value={doc.personal.fullName}
                    error={validationErrors.fullName}
                    onChange={(v) => updateDoc((prev) => ({ ...prev, personal: { ...prev.personal, fullName: v } }))}
                  />
                  <TextField
                    label="Chức danh / Vị trí"
                    value={doc.personal.jobTitle}
                    onChange={(v) => updateDoc((prev) => ({ ...prev, personal: { ...prev.personal, jobTitle: v } }))}
                  />
                  <TextField
                    label="Email"
                    type="email"
                    value={doc.personal.email}
                    error={validationErrors.email}
                    onChange={(v) => updateDoc((prev) => ({ ...prev, personal: { ...prev.personal, email: v } }))}
                  />
                  <TextField
                    label="Số điện thoại"
                    value={doc.personal.phone}
                    onChange={(v) => updateDoc((prev) => ({ ...prev, personal: { ...prev.personal, phone: v } }))}
                  />
                  <TextField
                    label="Địa điểm"
                    value={doc.personal.location}
                    onChange={(v) => updateDoc((prev) => ({ ...prev, personal: { ...prev.personal, location: v } }))}
                  />
                  <TextField
                    label="GitHub"
                    value={doc.personal.github}
                    onChange={(v) => updateDoc((prev) => ({ ...prev, personal: { ...prev.personal, github: v } }))}
                  />
                  <TextField
                    label="LinkedIn"
                    value={doc.personal.linkedin}
                    onChange={(v) => updateDoc((prev) => ({ ...prev, personal: { ...prev.personal, linkedin: v } }))}
                  />
                  <TextField
                    label="Website / Portfolio"
                    value={doc.personal.website}
                    onChange={(v) => updateDoc((prev) => ({ ...prev, personal: { ...prev.personal, website: v } }))}
                  />
                  <div className="sm:col-span-2 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#12263F]">Ảnh chân dung CV</p>
                        <p className="text-[11px] text-slate-600">
                          {portraitLoading || photoStatus === "uploading"
                            ? photoStatus === "uploading"
                              ? "Đang lưu ảnh chân dung…"
                              : "Đang tải ảnh chân dung…"
                            : photoStatus === "error"
                              ? photoError || "Không thể lưu ảnh lúc này."
                              : localPhotoMeta
                                ? isCandidate && !savedId
                                  ? `Ảnh tạm chưa lưu (${localPhotoMeta.sizeKB} KB) — sẽ tự động tải lên khi bạn bấm Lưu CV.`
                                  : `Ảnh tạm chưa lưu (${localPhotoMeta.sizeKB} KB) — đăng nhập để lưu lâu dài.`
                                : doc.personal.avatarUrl
                                  ? doc.design?.theme?.showAvatar
                                    ? "Đã lưu ảnh chân dung trên CV."
                                    : "Ảnh đã lưu nhưng đang ẩn trên mẫu CV này."
                                  : "Tải ảnh, cắt khung, chỉnh sáng và xem trước ngay trên 12 mẫu."}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {photoStatus === "error" && savedId && (
                          <button
                            type="button"
                            onClick={() => void retryPendingPortraitUpload()}
                            className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-full border border-red-200 bg-red-50 px-3 text-xs font-bold text-red-700 hover:bg-red-100 cursor-pointer"
                          >
                            Thử lại
                          </button>
                        )}
                        {(doc.personal.avatarUrl || localPhotoMeta) && (
                          <button
                            type="button"
                            onClick={() => updateTheme({ showAvatar: !doc.design?.theme?.showAvatar })}
                            className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            {doc.design?.theme?.showAvatar ? (
                              <>
                                <EyeOff size={12} aria-hidden="true" />
                                Ẩn ảnh
                              </>
                            ) : (
                              <>
                                <Eye size={12} aria-hidden="true" />
                                Hiện ảnh
                              </>
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setPhotoStudioOpen(true)}
                          className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-full bg-[#329DD2] px-3.5 text-xs font-bold text-white hover:bg-[#2388BC] cursor-pointer"
                        >
                          <Camera size={13} aria-hidden="true" />
                          {displayAvatarUrl ? "Chỉnh ảnh" : "Tải & chỉnh ảnh"}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </AccordionCard>

              {/* Dynamic Ordered Sections */}
              {orderedSections.map((sec) => {
                const def = CV_SECTION_DEFS.find((d) => d.key === sec.type);
                if (!def) return null;
                const isOpen = openSections.has(sec.type);
                return (
                  <AccordionCard
                    key={sec.type}
                    id={`cv-editor-sec-${sec.type}`}
                    title={def.label}
                    badge={!sec.enabled ? "Đang ẩn" : undefined}
                    open={isOpen}
                    active={activeSection === sec.type}
                    onToggle={() => {
                      setActiveSection(sec.type);
                      setOpenSections((prev) => {
                        const next = new Set(prev);
                        if (next.has(sec.type)) next.delete(sec.type);
                        else next.add(sec.type);
                        return next;
                      });
                    }}
                    headerExtra={
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleSectionEnabled(sec.type);
                        }}
                        title={sec.enabled ? "Ẩn mục này khỏi CV" : "Hiện mục này trong CV"}
                        aria-label={sec.enabled ? `Ẩn ${def.label}` : `Hiện ${def.label}`}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#12263F] cursor-pointer"
                      >
                        {sec.enabled ? <Eye size={14} aria-hidden="true" /> : <EyeOff size={14} aria-hidden="true" />}
                      </button>
                    }
                  >
                    <SectionEditorBody secKey={sec.type} doc={doc} updateDoc={updateDoc} />
                  </AccordionCard>
                );
              })}
            </div>
          )}

          {/* PANEL 2: LAYOUT & DRAG-AND-DROP SECTION REORDER */}
          {railTab === "layout" && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <h2 className="text-sm font-extrabold text-[#12263F]">Sắp xếp & Ẩn/Hiện các mục CV</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Kéo thả tay cầm hoặc dùng nút mũi tên Lên/Xuống để đổi thứ tự hiển thị. Nhấn Escape để hủy kéo.
                </p>

                <ul className="mt-4 space-y-2">
                  {orderedSections.map((sec, idx) => {
                    const def = CV_SECTION_DEFS.find((d) => d.key === sec.type);
                    const isOver = dropIndex === idx && dragIndex !== null && dragIndex !== idx;
                    return (
                      <li
                        key={sec.type}
                        draggable
                        onDragStart={() => setDragIndex(idx)}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDropIndex(idx);
                        }}
                        onDragEnd={() => {
                          setDragIndex(null);
                          setDropIndex(null);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          if (dragIndex !== null && dragIndex !== idx) moveSection(dragIndex, idx);
                          setDragIndex(null);
                          setDropIndex(null);
                        }}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs transition-[border-color,background-color,transform] ${
                          isOver
                            ? "border-[#329DD2] bg-sky-50"
                            : dragIndex === idx
                              ? "border-slate-300 bg-slate-100 opacity-60"
                              : "border-slate-200 bg-white"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <GripVertical size={15} className="cursor-grab text-slate-400" aria-hidden="true" />
                          <span className={`font-bold ${sec.enabled ? "text-[#12263F]" : "text-slate-400 line-through"}`}>
                            {def?.label || sec.type}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveSection(idx, idx - 1)}
                            aria-label={`Đưa ${def?.label} lên`}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp size={13} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === orderedSections.length - 1}
                            onClick={() => moveSection(idx, idx + 1)}
                            aria-label={`Đưa ${def?.label} xuống`}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown size={13} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleSectionEnabled(sec.type)}
                            aria-label={sec.enabled ? `Ẩn ${def?.label}` : `Hiện ${def?.label}`}
                            className={`rounded-lg px-2 py-1 text-[11px] font-bold cursor-pointer ${
                              sec.enabled ? "bg-sky-50 text-[#1A73A8]" : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {sec.enabled ? "Hiện" : "Ẩn"}
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          )}

          {/* PANEL 3: TEMPLATE SWITCHER (12 TEMPLATES, ZERO DATA LOSS) */}
          {railTab === "templates" && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <h2 className="text-sm font-extrabold text-[#12263F]">Đổi mẫu CV tức thì</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Chuyển đổi giữa 12 bố cục chuyên nghiệp mà vẫn giữ nguyên 100% nội dung bạn đã nhập.
                </p>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {CV_TEMPLATES_V2.map((tpl) => {
                    const active = (doc.design?.templateKey || doc.templateKey) === tpl.key;
                    return (
                      <button
                        key={tpl.key}
                        type="button"
                        onClick={() => {
                          updateDoc((prev) => switchCvTemplate(prev, tpl.key));
                          toast(`Đã chuyển sang mẫu ${tpl.name}.`, "success");
                        }}
                        className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                          active
                            ? "border-[#329DD2] bg-sky-50/60 ring-2 ring-[#329DD2]/20"
                            : "border-slate-200 bg-white hover:border-slate-300"
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-[#12263F]">{tpl.name}</span>
                          <span
                            className="size-3.5 rounded-full border border-white shadow-2xs"
                            style={{ backgroundColor: tpl.defaultTheme.accentColor }}
                            aria-hidden="true"
                          />
                        </div>
                        <span className="mt-1 text-[11px] text-slate-500">{tpl.subtitle}</span>
                        {active && (
                          <span className="mt-2 inline-flex items-center gap-1 text-[10px] font-bold text-[#1A73A8]">
                            <Check size={11} aria-hidden="true" />
                            Đang sử dụng
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* PANEL 4: STYLE, COLOR CONTRAST & AVATAR CUSTOMIZATION */}
          {railTab === "style" && (() => {
            const currentTpl = getTemplateByKey(doc.design?.templateKey || doc.templateKey);
            const currentAccent = doc.design?.theme?.accentColor || currentTpl.defaultTheme.accentColor;
            const contrast = checkAccentReadability(currentAccent);
            return (
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-extrabold text-[#12263F]">Màu sắc & Typography</h2>
                  <button
                    type="button"
                    onClick={resetThemeToTemplate}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#329DD2] hover:underline cursor-pointer"
                  >
                    <RotateCcw size={12} aria-hidden="true" />
                    Mặc định
                  </button>
                </div>

                {/* Template-curated Palettes */}
                <div>
                  <p className="text-xs font-bold text-slate-700">Bảng phối màu cho mẫu {currentTpl.name}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {currentTpl.palettes.map((sw) => {
                      const selected = currentAccent.toLowerCase() === sw.value.toLowerCase();
                      return (
                        <button
                          key={sw.value}
                          type="button"
                          title={sw.name}
                          aria-label={sw.name}
                          onClick={() =>
                            updateTheme({
                              accentColor: sw.value,
                              ...(sw.secondary ? { secondaryColor: sw.secondary } : {}),
                            })
                          }
                          className={`flex size-8 items-center justify-center rounded-full border-2 transition-transform cursor-pointer ${
                            selected ? "scale-110 border-[#12263F] ring-2 ring-sky-200" : "border-white shadow-xs"
                          }`}
                          style={{ backgroundColor: sw.value }}
                        >
                          {selected && <Check size={14} className="text-white" aria-hidden="true" />}
                        </button>
                      );
                    })}
                  </div>

                  {/* Custom Hex Color Picker + WCAG Contrast Check */}
                  <div className="mt-3 flex items-center gap-2">
                    <input
                      type="color"
                      value={/^#[0-9a-fA-F]{6}$/.test(currentAccent) ? currentAccent : "#12263F"}
                      onChange={(e) => updateTheme({ accentColor: e.target.value })}
                      aria-label="Chọn màu tùy chỉnh"
                      className="h-9 w-11 cursor-pointer rounded-lg border border-slate-200 bg-white p-0.5"
                    />
                    <input
                      type="text"
                      value={currentAccent}
                      onChange={(e) => updateTheme({ accentColor: e.target.value })}
                      maxLength={7}
                      aria-label="Nhập mã màu HEX"
                      placeholder="#1D6FA5"
                      className="min-h-[36px] w-28 rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs font-semibold text-slate-800 outline-none focus:border-[#329DD2]"
                    />
                    {contrast.ratio !== null && (
                      <span className="text-[11px] font-semibold text-slate-500">
                        Tương phản {contrast.ratio}:1
                      </span>
                    )}
                  </div>
                  {contrast.warning && (
                    <p role="alert" className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-800">
                      {contrast.warning}
                    </p>
                  )}
                </div>

                {/* Font Family */}
                <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                  <span>Phông chữ hỗ trợ tiếng Việt</span>
                  <select
                    value={doc.design?.theme?.fontFamily || "Be Vietnam Pro"}
                    onChange={(e) => updateTheme({ fontFamily: e.target.value })}
                    className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 outline-none focus:border-[#329DD2]"
                  >
                    {CV_FONT_OPTIONS.map((f) => (
                      <option key={f.value} value={f.value}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </label>

                {/* Avatar Controls: Visibility, Shape, Zoom, Crop Position */}
                <div className="space-y-3 border-t border-slate-100 pt-4">
                  <label className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs font-bold text-slate-700 cursor-pointer">
                    <span>Hiển thị ảnh đại diện</span>
                    <input
                      type="checkbox"
                      checked={Boolean(doc.design?.theme?.showAvatar)}
                      onChange={(e) => updateTheme({ showAvatar: e.target.checked })}
                      className="size-4 accent-[#329DD2]"
                    />
                  </label>

                  {doc.design?.theme?.showAvatar && (
                    <div className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/40 p-3">
                      <button
                        type="button"
                        onClick={() => setPhotoStudioOpen(true)}
                        className="flex w-full min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-[#329DD2] px-3 text-xs font-bold text-white hover:bg-[#2388BC] cursor-pointer"
                      >
                        <Camera size={14} aria-hidden="true" />
                        Mở Trình chỉnh sửa ảnh chân dung
                      </button>
                      <div>
                        <p className="text-[11px] font-bold text-slate-600">Hình dáng khung ảnh</p>
                        <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                          {[
                            { key: "circle", label: "Tròn" },
                            { key: "rounded", label: "Bo góc" },
                            { key: "square", label: "Vuông" },
                            { key: "portrait", label: "Chân dung 3:4" },
                          ].map((s) => (
                            <button
                              key={s.key}
                              type="button"
                              onClick={() => updateTheme({ avatarShape: s.key })}
                              className={`rounded-lg border py-1.5 text-[11px] font-bold cursor-pointer ${
                                (doc.design?.theme?.avatarShape || "rounded") === s.key
                                  ? "border-[#329DD2] bg-sky-50 text-[#1A73A8]"
                                  : "border-slate-200 bg-white text-slate-600"
                              }`}
                            >
                              {s.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <RangeControl
                        label={`Phóng to ảnh (${Math.round((doc.design?.theme?.avatarZoom ?? 1) * 100)}%)`}
                        min={1}
                        max={1.8}
                        step={0.05}
                        value={doc.design?.theme?.avatarZoom ?? 1}
                        onChange={(v) => updateTheme({ avatarZoom: v })}
                      />
                      <div className="grid grid-cols-2 gap-2.5">
                        <RangeControl
                          label={`Vị trí ngang (${doc.design?.theme?.avatarPosX ?? 50}%)`}
                          min={0}
                          max={100}
                          step={5}
                          value={doc.design?.theme?.avatarPosX ?? 50}
                          onChange={(v) => updateTheme({ avatarPosX: v })}
                        />
                        <RangeControl
                          label={`Vị trí dọc (${doc.design?.theme?.avatarPosY ?? 50}%)`}
                          min={0}
                          max={100}
                          step={5}
                          value={doc.design?.theme?.avatarPosY ?? 50}
                          onChange={(v) => updateTheme({ avatarPosY: v })}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
            );
          })()}

          {/* PANEL 5: PAGE & SPACING PRESETS */}
          {railTab === "page" && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-extrabold text-[#12263F]">Mật độ & Thiết lập trang A4</h2>
                  <button
                    type="button"
                    onClick={resetThemeToTemplate}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#329DD2] hover:underline cursor-pointer"
                  >
                    <RotateCcw size={12} aria-hidden="true" />
                    Mặc định
                  </button>
                </div>

                {/* Presets */}
                <div className="grid grid-cols-3 gap-2">
                  {Object.entries(CV_SPACING_PRESETS).map(([key, p]) => {
                    const active = doc.design?.theme?.preset === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => applyPreset(key)}
                        className={`rounded-xl border px-2.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                          active
                            ? "border-[#329DD2] bg-sky-50 text-[#1A73A8]"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {p.label.split(" ")[0]}
                      </button>
                    );
                  })}
                </div>

                <RangeControl
                  label={`Cỡ chữ (${doc.design?.theme?.fontSize ?? 13.5}px)`}
                  min={11.5}
                  max={15.5}
                  step={0.5}
                  value={doc.design?.theme?.fontSize ?? 13.5}
                  onChange={(v) => updateTheme({ fontSize: v, preset: "custom" })}
                />
                <RangeControl
                  label={`Giãn dòng (${doc.design?.theme?.lineHeight ?? 1.5})`}
                  min={1.3}
                  max={1.75}
                  step={0.05}
                  value={doc.design?.theme?.lineHeight ?? 1.5}
                  onChange={(v) => updateTheme({ lineHeight: v, preset: "custom" })}
                />
                <RangeControl
                  label={`Khoảng cách giữa mục (${doc.design?.theme?.sectionSpacing ?? 16}px)`}
                  min={8}
                  max={28}
                  step={2}
                  value={doc.design?.theme?.sectionSpacing ?? 16}
                  onChange={(v) => updateTheme({ sectionSpacing: v, preset: "custom" })}
                />
                <RangeControl
                  label={`Lề trang A4 (${doc.design?.theme?.pageMargin ?? 15}mm)`}
                  min={10}
                  max={22}
                  step={1}
                  value={doc.design?.theme?.pageMargin ?? 15}
                  onChange={(v) => updateTheme({ pageMargin: v, preset: "custom" })}
                />
              </div>
            </div>
          )}

          {railTab === "review" && (
            <div className="p-4">
              <CvQualityReviewPanel
                doc={doc}
                cvId={savedId}
                onApplyDoc={(updatedDoc, sectionLabel) => {
                  updateDoc(updatedDoc);
                  toast(`Đã áp dụng gợi ý cho mục ${sectionLabel}. Bạn có thể bấm Hoàn tác nếu cần.`, "success");
                }}
                onJumpToSection={() => setRailTab("content")}
              />
            </div>
          )}
        </section>

        {/* ==================== LIVE A4 PREVIEW CANVAS ==================== */}
        <section
          aria-label="Xem trước CV khổ A4"
          className={`cv-print-section flex-1 flex-col overflow-hidden bg-[#E7EDF4] ${
            mobileTab === "preview" ? "flex" : "hidden lg:flex"
          } ${viewMode === "edit" || viewMode === "focus" ? "lg:hidden" : ""}`}
        >
          {/* Preview Zoom, Fit Page/Width & Page Overflow Notice */}
          <div className="cv-no-print flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/90 bg-white/80 px-4 py-2 text-xs backdrop-blur-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#12263F]">
                <FileText size={14} className="text-[#329DD2]" aria-hidden="true" />
                Khổ A4 · {pageCount} trang
              </span>
              {pageCount > 1 && (
                <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                  Nội dung đang sang trang {pageCount}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.45, +(z - 0.08).toFixed(2)))}
                aria-label="Thu nhỏ bản xem trước"
                className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <ZoomOut size={15} aria-hidden="true" />
              </button>
              <span className="w-12 text-center font-bold text-slate-700">{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.15, +(z + 0.08).toFixed(2)))}
                aria-label="Phóng to bản xem trước"
                className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <ZoomIn size={15} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setZoom(0.76)}
                className="ml-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Vừa khung
              </button>
              <button
                type="button"
                onClick={() => setZoom(0.58)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Vừa trang
              </button>
            </div>
          </div>

          {/* Scrollable Paper Area */}
          <div className="flex-1 overflow-auto p-4 sm:p-6">
            <div
              className="mx-auto transition-[width] duration-150"
              style={{ width: `${Math.round(794 * zoom)}px` }}
            >
              <div
                className="cv-print-root origin-top-left shadow-xl shadow-slate-900/10 ring-1 ring-slate-300/80"
                style={{
                  width: "794px",
                  transform: `scale(${zoom})`,
                  transformOrigin: "top left",
                }}
              >
                <div ref={previewSheetRef}>
                  <CvTemplateRenderer
                    doc={previewDoc}
                    activeSection={activeSection}
                    onSelectSection={jumpToEditorSection}
                    onEditAvatar={() => setPhotoStudioOpen(true)}
                    showPageGuides
                    pageCount={pageCount}
                  />
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* VERSION HISTORY & RESTORE DRAWER */}
      <CvVersionHistoryDrawer
        open={versionDrawerOpen}
        onClose={() => setVersionDrawerOpen(false)}
        cvId={savedId}
        currentVersion={serverVersion}
        hasUnsavedChanges={saveState === "dirty"}
        session={session}
        templateKey={doc.templateKey}
        onRestored={(restored) => {
          pendingPortraitRef.current = null;
          clearLocalPhotoPreview();
          setPhotoStatus("idle");
          setPhotoError("");
          const normalized = normalizeCvDocument(restored, doc.templateKey);
          setHistory(createHistoryState(normalized));
          setServerVersion(restored.version ?? (serverVersion ? serverVersion + 1 : 1));
          setSaveState("saved");
        }}
      />

      {/* IMPORT / UPDATE FROM CANDIDATE PROFILE MODAL */}
      <CvProfileImportModal
        open={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        doc={doc}
        session={session}
        onApply={(updatedDoc, count) => {
          updateDoc(updatedDoc);
          toast(`Đã cập nhật ${count} mục từ hồ sơ cá nhân vào CV.`, "success");
        }}
      />

      {/* LAZY-LOADED PROFESSIONAL CV PHOTO STUDIO MODAL */}
      {photoStudioOpen && (
        <CvPhotoStudioModal
          open={photoStudioOpen}
          mode="cv"
          onClose={() => setPhotoStudioOpen(false)}
          currentAvatarUrl={displayAvatarUrl}
          profileAvatarUrl={session?.avatarUrl || ""}
          initialFrameShape={doc.design?.theme?.avatarShape || "rounded"}
          initialFrameBorder={doc.design?.theme?.avatarBorder || "thin"}
          initialFramePadding={doc.design?.theme?.avatarPadding ?? 0}
          initialFrameSize={doc.design?.theme?.avatarSize || "md"}
          templateAccent={
            doc.design?.theme?.accentColor ||
            getTemplateByKey(doc.design?.templateKey || doc.templateKey).defaultTheme.accentColor
          }
          templateName={getTemplateByKey(doc.design?.templateKey || doc.templateKey).name}
          candidateName={doc.personal.fullName || "Ứng viên"}
          candidateTitle={doc.personal.jobTitle || "Vị trí ứng tuyển"}
          footerNotice={
            isCandidate && savedId
              ? "Ảnh chân dung sẽ được lưu bảo mật riêng cho CV này (JPG/PNG tối đa 2 MB)."
              : isCandidate
                ? "Ảnh tạm sẽ được tự động tải lên khi bạn bấm Lưu CV."
                : "Bạn chưa đăng nhập — ảnh tạm chỉ dùng để xem trước và xuất PDF trên trình duyệt."
          }
          onApply={async ({ blob, mime, width, height, sizeKB, frameShape, frameBorder, framePadding, frameSize }) => {
            const themePatch = {
              showAvatar: true,
              avatarShape: frameShape,
              avatarBorder: frameBorder,
              avatarPadding: framePadding,
              avatarSize: frameSize || "md",
              avatarZoom: 1,
              avatarPosX: 50,
              avatarPosY: 50,
            };

            // Saved CV + logged-in candidate -> upload once to POST /api/cvs/{id}/portrait?expectedVersion=N
            if (isCandidate && savedId) {
              portraitBusyRef.current = true;
              setPhotoStatus("uploading");
              setPhotoError("");
              try {
                let expectedVer = serverVersion ?? 1;
                // Flush unsaved text/theme edits first so user text is never overwritten and version stays fresh
                const nextDocWithTheme = {
                  ...doc,
                  design: { ...doc.design, theme: { ...doc.design.theme, ...themePatch } },
                };
                const prePayload = toBackendCvPayload(nextDocWithTheme, { expectedVersion: expectedVer });
                const preSaved = await apiRequest(`/api/cvs/${savedId}`, {
                  session,
                  method: "PUT",
                  body: prePayload,
                });
                expectedVer = preSaved.version ?? expectedVer + 1;
                setServerVersion(expectedVer);

                const formData = buildPhotoUploadFormData(blob, mime, "portrait");
                const updatedCv = await uploadCvPortrait(savedId, expectedVer, formData, session);
                const persistedUrl = updatedCv.structuredContent?.personal?.avatarUrl || "";
                setServerVersion(updatedCv.version ?? expectedVer + 1);
                pendingPortraitRef.current = null;
                clearLocalPhotoPreview();
                setHistory((prev) => ({
                  ...prev,
                  present: {
                    ...prev.present,
                    personal: { ...prev.present.personal, avatarUrl: persistedUrl },
                    design: {
                      ...prev.present.design,
                      theme: { ...prev.present.design.theme, ...themePatch },
                    },
                  },
                }));
                setPhotoStatus("saved");
                setSaveState("saved");
                toast(`Đã lưu ảnh chân dung vào CV (${sizeKB} KB).`, "success");
                return true;
              } catch (err) {
                // Keep edited portrait safely in memory so user can reload & re-apply on 409 or retry on network error
                pendingPortraitRef.current = { blob, mime, sizeKB, width, height };
                const fallbackPreviewUrl = URL.createObjectURL(blob);
                clearLocalPhotoPreview();
                localPhotoUrlRef.current = fallbackPreviewUrl;
                setLocalPhotoMeta({ objectUrl: fallbackPreviewUrl, sizeKB, width, height, ownerKey: currentOwnerKey });
                setPhotoStatus("error");
                setPhotoError(formatPhotoUploadError(err));
                if (err.status === 409) {
                  setSaveState("conflict");
                  setSaveError("CV đã có phiên bản mới hơn. Hãy tải bản mới nhất rồi bấm Thử lại để áp dụng ảnh.");
                  toast("Phát hiện xung đột phiên bản CV. Ảnh đang chỉnh vẫn được giữ tạm.", "warning");
                  return true;
                }
                throw new Error(formatPhotoUploadError(err));
              } finally {
                portraitBusyRef.current = false;
              }
            }

            // Unsaved CV or Guest -> keep canonical doc.personal.avatarUrl clean (never store blob:), use local preview
            pendingPortraitRef.current = { blob, mime, sizeKB, width, height };
            const nextUrl = URL.createObjectURL(blob);
            clearLocalPhotoPreview();
            localPhotoUrlRef.current = nextUrl;
            setLocalPhotoMeta({ objectUrl: nextUrl, sizeKB, width, height, ownerKey: currentOwnerKey });
            setPhotoStatus("temp");
            setPhotoError("");
            updateDoc((prev) => ({
              ...prev,
              design: {
                ...prev.design,
                theme: {
                  ...prev.design.theme,
                  ...themePatch,
                },
              },
            }));
            toast(
              isCandidate
                ? `Đã gắn ảnh tạm (${sizeKB} KB). Bấm Lưu CV để lưu ảnh vào tài khoản.`
                : `Đã áp dụng ảnh tạm (${sizeKB} KB). Đăng nhập để lưu lâu dài hoặc xuất PDF ngay.`,
              "info"
            );
            return true;
          }}
          onRemovePhoto={async () => {
            if (isCandidate && savedId && isPrivateCvPortraitUrl(doc.personal.avatarUrl)) {
              portraitBusyRef.current = true;
              setPhotoStatus("uploading");
              setPhotoError("");
              try {
                const updatedCv = await deleteCvPortrait(savedId, serverVersion ?? 1, session);
                setServerVersion(updatedCv.version ?? (serverVersion ? serverVersion + 1 : 1));
                pendingPortraitRef.current = null;
                clearLocalPhotoPreview();
                setHistory((prev) => ({
                  ...prev,
                  present: {
                    ...prev.present,
                    personal: { ...prev.present.personal, avatarUrl: "" },
                  },
                }));
                setPhotoStatus("idle");
                setSaveState("saved");
                toast("Đã xóa ảnh chân dung khỏi CV.", "info");
                return true;
              } catch (err) {
                if (err.status === 409) {
                  setSaveState("conflict");
                  setSaveError("CV đã có phiên bản mới hơn. Hãy tải bản mới nhất trước khi xóa ảnh.");
                }
                setPhotoStatus("error");
                setPhotoError(formatPhotoUploadError(err));
                throw new Error(formatPhotoUploadError(err));
              } finally {
                portraitBusyRef.current = false;
              }
            }
            pendingPortraitRef.current = null;
            clearLocalPhotoPreview();
            setPhotoStatus("idle");
            setPhotoError("");
            updateDoc((prev) => ({
              ...prev,
              personal: { ...prev.personal, avatarUrl: "" },
            }));
            toast("Đã xóa ảnh khỏi CV.", "info");
            return true;
          }}
          onHideAvatar={() => {
            updateTheme({ showAvatar: false });
            toast("Đã ẩn ảnh trên mẫu CV (ảnh vẫn được giữ lại).", "info");
          }}
        />
      )}
      {placeholderExportConfirm && (
        <div
          data-testid="cv-export-placeholder-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cv-export-placeholder-title"
          className="cv-print-hide fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-amber-200 bg-white p-5 shadow-xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                <AlertTriangle size={20} aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h3 id="cv-export-placeholder-title" className="text-sm font-extrabold text-[#12263F]">
                  CV còn nội dung mẫu chưa thay thế
                </h3>
                <p className="text-xs leading-relaxed text-slate-600">
                  Phát hiện {placeholderExportConfirm.placeholders.length} mục chứa ký hiệu placeholder chưa điền thông tin thật. Hệ thống không tự sửa nội dung của bạn.
                </p>
              </div>
            </div>
            <ul className="max-h-36 space-y-1 overflow-y-auto rounded-xl border border-amber-100 bg-amber-50/70 p-3 text-xs text-amber-950">
              {placeholderExportConfirm.placeholders.slice(0, 6).map((item, idx) => (
                <li key={`${item.section || "field"}-${idx}`} className="truncate font-medium">
                  • {item.label || item.section || "Mục nội dung"}: <code className="rounded bg-amber-100 px-1 py-0.5 text-[11px]">{(item.placeholders || []).join(", ")}</code>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPlaceholderExportConfirm(null)}
                className="inline-flex min-h-[38px] items-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Quay lại chỉnh sửa
              </button>
              <button
                type="button"
                data-testid="cv-export-placeholder-proceed"
                onClick={async () => {
                  const act = placeholderExportConfirm.action;
                  setPlaceholderExportConfirm(null);
                  if (act === "print") await executePrintPdf();
                  else await executeDownloadBackendPdf();
                }}
                className="inline-flex min-h-[38px] items-center rounded-xl bg-amber-600 px-4 text-xs font-bold text-white hover:bg-amber-700 cursor-pointer"
              >
                Vẫn xuất PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function AccordionCard({ id, title, badge, open, active, onToggle, headerExtra, children }) {
  return (
    <div
      id={id}
      className={`overflow-hidden rounded-2xl border bg-white transition-colors ${
        active ? "border-[#329DD2]/70 shadow-xs" : "border-slate-200/90"
      }`}
    >
      <div
        role="button"
        tabIndex={0}
        aria-expanded={open}
        onClick={onToggle}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onToggle();
          }
        }}
        className="flex cursor-pointer items-center justify-between gap-2 px-4 py-3.5 select-none hover:bg-slate-50/70"
      >
        <div className="flex items-center gap-2">
          {open ? (
            <ChevronDown size={16} className="text-slate-400" aria-hidden="true" />
          ) : (
            <ChevronRight size={16} className="text-slate-400" aria-hidden="true" />
          )}
          <span className="text-sm font-extrabold text-[#12263F]">{title}</span>
          {badge && (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">
              {badge}
            </span>
          )}
        </div>
        {headerExtra}
      </div>
      {open && <div className="border-t border-slate-100 p-4">{children}</div>}
    </div>
  );
}

function SectionEditorBody({ secKey, doc, updateDoc }) {
  if (secKey === "summary") {
    return (
      <label className="grid gap-1.5 text-xs font-bold text-slate-700">
        <span>Tóm tắt mục tiêu & thế mạnh nghề nghiệp</span>
        <textarea
          rows={4}
          maxLength={5000}
          value={doc.summary || ""}
          onChange={(e) => updateDoc((prev) => ({ ...prev, summary: e.target.value }))}
          className="rounded-xl border border-slate-200 p-3 text-xs font-normal leading-relaxed text-slate-800 outline-none focus:border-[#329DD2]"
        />
      </label>
    );
  }

  const list = Array.isArray(doc[secKey]) ? doc[secKey] : [];

  const updateList = (nextList) => updateDoc((prev) => ({ ...prev, [secKey]: nextList }));

  const addItem = () => {
    const id = `${secKey}-${Date.now()}`;
    const templates = {
      experience: { id, role: "", company: "", location: "", period: "", bullets: [""] },
      education: { id, school: "", major: "", degree: "", period: "", detail: "" },
      skills: { id, group: "", items: "" },
      projects: { id, name: "", role: "", tech: "", period: "", link: "", detail: "" },
      certifications: { id, name: "", issuer: "", date: "" },
      languages: { id, name: "", level: "" },
      awards: { id, name: "", issuer: "", date: "" },
      activities: { id, name: "", role: "", period: "", detail: "" },
      references: { id, name: "", title: "", contact: "" },
      custom: { id, heading: "", detail: "" },
    };
    updateList([...list, templates[secKey] || { id }]);
  };

  const duplicateItem = (idx) => {
    const copy = { ...list[idx], id: `${secKey}-${Date.now()}` };
    const next = [...list];
    next.splice(idx + 1, 0, copy);
    updateList(next);
  };

  const removeItem = (idx) => updateList(list.filter((_, i) => i !== idx));

  const patchItem = (idx, patch) => {
    updateList(list.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
  };

  return (
    <div className="space-y-3">
      {list.map((item, idx) => (
        <div key={item.id || idx} className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200/60 pb-2">
            <span className="text-[11px] font-bold text-slate-500">Mục #{idx + 1}</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => updateList(reorderList(list, idx, idx - 1))}
                aria-label="Di chuyển lên"
                className="rounded p-1 text-slate-500 hover:bg-white disabled:opacity-30 cursor-pointer"
              >
                <ArrowUp size={12} aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={idx === list.length - 1}
                onClick={() => updateList(reorderList(list, idx, idx + 1))}
                aria-label="Di chuyển xuống"
                className="rounded p-1 text-slate-500 hover:bg-white disabled:opacity-30 cursor-pointer"
              >
                <ArrowDown size={12} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => duplicateItem(idx)}
                aria-label="Nhân bản mục"
                className="rounded p-1 text-slate-500 hover:bg-white cursor-pointer"
              >
                <Copy size={12} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => removeItem(idx)}
                aria-label="Xóa mục"
                className="rounded p-1 text-red-500 hover:bg-red-50 cursor-pointer"
              >
                <Trash2 size={12} aria-hidden="true" />
              </button>
            </div>
          </div>

          {secKey === "experience" && (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <TextField label="Chức danh" value={item.role} onChange={(v) => patchItem(idx, { role: v })} />
              <TextField label="Công ty" value={item.company} onChange={(v) => patchItem(idx, { company: v })} />
              <TextField label="Thời gian" value={item.period} onChange={(v) => patchItem(idx, { period: v })} />
              <TextField label="Địa điểm" value={item.location} onChange={(v) => patchItem(idx, { location: v })} />
              <label className="grid gap-1 text-[11px] font-bold text-slate-600 sm:col-span-2">
                <span>Mô tả công việc & kết quả (mỗi dòng 1 gạch đầu dòng)</span>
                <textarea
                  rows={3}
                  value={(item.bullets || []).join("\n")}
                  onChange={(e) => patchItem(idx, { bullets: e.target.value.split("\n") })}
                  className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs font-normal text-slate-800 outline-none focus:border-[#329DD2]"
                />
              </label>
            </div>
          )}

          {secKey === "education" && (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <TextField label="Trường / Cơ sở đào tạo" value={item.school} onChange={(v) => patchItem(idx, { school: v })} />
              <TextField label="Chuyên ngành" value={item.major} onChange={(v) => patchItem(idx, { major: v })} />
              <TextField label="Bằng cấp" value={item.degree} onChange={(v) => patchItem(idx, { degree: v })} />
              <TextField label="Thời gian" value={item.period} onChange={(v) => patchItem(idx, { period: v })} />
              <div className="sm:col-span-2">
                <TextField label="GPA / Thành tích nổi bật" value={item.detail} onChange={(v) => patchItem(idx, { detail: v })} />
              </div>
            </div>
          )}

          {secKey === "skills" && (
            <div className="grid grid-cols-1 gap-2.5">
              <TextField label="Nhóm kỹ năng (VD: Frontend, Backend)" value={item.group} onChange={(v) => patchItem(idx, { group: v })} />
              <TextField label="Danh sách kỹ năng" value={item.items} onChange={(v) => patchItem(idx, { items: v })} />
            </div>
          )}

          {secKey === "projects" && (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <TextField label="Tên dự án" value={item.name} onChange={(v) => patchItem(idx, { name: v })} />
              <TextField label="Vai trò" value={item.role} onChange={(v) => patchItem(idx, { role: v })} />
              <TextField label="Công nghệ sử dụng" value={item.tech} onChange={(v) => patchItem(idx, { tech: v })} />
              <TextField label="Thời gian" value={item.period} onChange={(v) => patchItem(idx, { period: v })} />
              <div className="sm:col-span-2">
                <TextField label="Liên kết dự án / GitHub" value={item.link} onChange={(v) => patchItem(idx, { link: v })} />
              </div>
              <label className="grid gap-1 text-[11px] font-bold text-slate-600 sm:col-span-2">
                <span>Mô tả & kết quả đạt được</span>
                <textarea
                  rows={2}
                  value={item.detail || ""}
                  onChange={(e) => patchItem(idx, { detail: e.target.value })}
                  className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs font-normal text-slate-800 outline-none focus:border-[#329DD2]"
                />
              </label>
            </div>
          )}

          {(secKey === "certifications" || secKey === "awards") && (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <TextField label="Tên chứng chỉ / Giải thưởng" value={item.name} onChange={(v) => patchItem(idx, { name: v })} />
              </div>
              <TextField label="Năm" value={item.date} onChange={(v) => patchItem(idx, { date: v })} />
              <div className="sm:col-span-3">
                <TextField label="Đơn vị cấp" value={item.issuer} onChange={(v) => patchItem(idx, { issuer: v })} />
              </div>
            </div>
          )}

          {secKey === "languages" && (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <TextField label="Ngôn ngữ" value={item.name} onChange={(v) => patchItem(idx, { name: v })} />
              <TextField label="Trình độ" value={item.level} onChange={(v) => patchItem(idx, { level: v })} />
            </div>
          )}

          {secKey === "activities" && (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <TextField label="Tên hoạt động / Tổ chức" value={item.name} onChange={(v) => patchItem(idx, { name: v })} />
              <TextField label="Vai trò" value={item.role} onChange={(v) => patchItem(idx, { role: v })} />
              <TextField label="Thời gian" value={item.period} onChange={(v) => patchItem(idx, { period: v })} />
              <TextField label="Mô tả ngắn" value={item.detail} onChange={(v) => patchItem(idx, { detail: v })} />
            </div>
          )}

          {secKey === "references" && (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <TextField label="Họ tên người tham chiếu" value={item.name} onChange={(v) => patchItem(idx, { name: v })} />
              <TextField label="Chức vụ" value={item.title} onChange={(v) => patchItem(idx, { title: v })} />
              <div className="sm:col-span-2">
                <TextField label="Thông tin liên hệ" value={item.contact} onChange={(v) => patchItem(idx, { contact: v })} />
              </div>
            </div>
          )}

          {secKey === "custom" && (
            <div className="grid grid-cols-1 gap-2.5">
              <TextField label="Tiêu đề mục" value={item.heading} onChange={(v) => patchItem(idx, { heading: v })} />
              <textarea
                rows={2}
                value={item.detail || ""}
                onChange={(e) => patchItem(idx, { detail: e.target.value })}
                placeholder="Nội dung chi tiết…"
                className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs font-normal text-slate-800 outline-none focus:border-[#329DD2]"
              />
            </div>
          )}
        </div>
      ))}

      <button
        type="button"
        onClick={addItem}
        className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-white text-xs font-bold text-[#1A73A8] transition-colors hover:border-[#329DD2] hover:bg-sky-50/50 cursor-pointer"
      >
        <Plus size={14} aria-hidden="true" />
        Thêm mục mới
      </button>
    </div>
  );
}

function TextField({ label, value, onChange, error, type = "text", placeholder = "" }) {
  return (
    <label className="grid gap-1 text-[11px] font-bold text-slate-600">
      <span>{label}</span>
      <input
        type={type}
        value={value ?? ""}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={`min-h-[38px] rounded-lg border bg-white px-3 text-xs font-medium text-slate-900 outline-none focus:border-[#329DD2] ${
          error ? "border-red-400" : "border-slate-200"
        }`}
      />
      {error && <span className="text-[10px] font-semibold text-red-600">{error}</span>}
    </label>
  );
}

function RangeControl({ label, min, max, step, value, onChange }) {
  return (
    <label className="grid gap-1.5 text-xs font-bold text-slate-700">
      <span>{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[#329DD2]"
      />
    </label>
  );
}
