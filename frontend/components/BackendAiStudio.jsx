"use client";

import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BriefcaseBusiness,
  Check,
  CheckCircle2,
  ChevronRight,
  Compass,
  Copy,
  FilePenLine,
  FileText,
  FileUp,
  Info,
  Layers,
  Loader2,
  MapPin,
  MessagesSquare,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Target,
  Upload,
  X,
} from "lucide-react";
import { apiRequest, listPublishedJobs } from "@/lib/apiClient";
import {
  ALLOWANCE_RESET_FORMATTER,
  adaptMatchingResult,
  assessMatchCompleteness,
  buildAiStudioUrl,
  checkAnalysisRevisionFreshness,
  classifyAiError,
  describeMatchScore,
  describeV2DataCompleteness,
  describeV2ExperienceMatch,
  filterJobsForPicker,
  formatAllowanceReset,
  formatFileSizeKb,
  getCvReviewSectionLinks,
  getEngineDisclosure,
  resolveAiStudioRouteState,
  resolveSmartNextAction,
  validateCvPdfFile,
} from "@/lib/ai-studio-helpers";
import { buildSkillGapActionPlan } from "@/lib/career-journey";
import { formatDate } from "@/lib/format";
import { useStore } from "@/lib/store";
import CandidatePage, { CandidateState } from "./CandidatePage";

const LiveInterview = dynamic(() => import("./LiveInterview"), {
  ssr: false,
  loading: () => (
    <div role="status" className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-5 text-xs font-medium text-slate-600">
      <Loader2 className="size-4 animate-spin motion-reduce:animate-none text-indigo-600" aria-hidden="true" />
      <span>Đang tải phòng phỏng vấn giọng nói AI…</span>
    </div>
  ),
});

const AiInterviewRoom = dynamic(() => import("./AiInterviewRoom"), {
  ssr: false,
  loading: () => (
    <div role="status" className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-6 text-xs font-medium text-slate-600">
      <Loader2 className="size-4 animate-spin motion-reduce:animate-none text-[#0284C7]" aria-hidden="true" />
      <span>Đang tải phòng luyện phỏng vấn AI…</span>
    </div>
  ),
});

function EngineBadge({ engine, algorithm }) {
  const info = getEngineDisclosure(engine, algorithm);
  const cls =
    info.tone === "indigo"
      ? "border-indigo-200 bg-indigo-50 text-indigo-800"
      : "border-slate-200 bg-slate-100 text-slate-700";
  return (
    <span
      title={info.detail}
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${cls}`}
    >
      <Sparkles className="size-3 shrink-0" aria-hidden="true" />
      <span>{info.label}</span>
    </span>
  );
}

function ScoreRing({ score }) {
  const desc = describeMatchScore(score);
  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const offset = desc.hasScore ? circumference - (desc.percent / 100) * circumference : circumference;

  const strokeColor =
    desc.tone === "emerald"
      ? "#059669"
      : desc.tone === "sky"
      ? "#0284C7"
      : desc.tone === "amber"
      ? "#D97706"
      : "#94A3B8";

  const textColor =
    desc.tone === "emerald"
      ? "text-emerald-700"
      : desc.tone === "sky"
      ? "text-sky-700"
      : desc.tone === "amber"
      ? "text-amber-700"
      : "text-slate-600";

  return (
    <div className="flex shrink-0 items-center gap-3.5">
      <div className="relative grid size-20 place-items-center" aria-hidden="true">
        <svg className="size-20 -rotate-90" viewBox="0 0 80 80">
          <circle cx="40" cy="40" r={radius} fill="none" stroke="#E2E8F0" strokeWidth="7" />
          {desc.hasScore && (
            <circle
              cx="40"
              cy="40"
              r={radius}
              fill="none"
              stroke={strokeColor}
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              className="transition-[stroke-dashoffset] duration-500 ease-out motion-reduce:transition-none"
            />
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className={`text-base font-extrabold tabular-nums ${textColor}`}>
            {desc.hasScore ? `${desc.percent}%` : "—"}
          </span>
        </div>
      </div>
      <div className="min-w-0">
        <p className={`text-sm font-extrabold ${textColor}`}>{desc.label}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{desc.summary}</p>
      </div>
    </div>
  );
}

function AiErrorBanner({ errorInfo, onDismiss }) {
  if (!errorInfo) return null;
  const isWarning = errorInfo.kind === "consent" || errorInfo.kind === "quota" || errorInfo.kind === "unavailable";
  return (
    <div
      role="alert"
      className={`flex items-start gap-3 rounded-2xl border p-4 text-xs shadow-2xs ${
        isWarning
          ? "border-amber-200 bg-amber-50/80 text-amber-950"
          : "border-red-200 bg-red-50/80 text-red-950"
      }`}
    >
      {isWarning ? (
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
      ) : (
        <AlertCircle className="mt-0.5 size-4 shrink-0 text-red-600" aria-hidden="true" />
      )}
      <div className="min-w-0 flex-1 space-y-1">
        <p className="font-extrabold">{errorInfo.title}</p>
        <p className="leading-relaxed opacity-90">{errorInfo.message}</p>
        <div className="flex flex-wrap items-center gap-3 pt-1 font-bold">
          {errorInfo.kind === "quota" && (
            <Link href="/pricing" className="underline underline-offset-2 hover:opacity-80">
              Xem các gói nâng cấp
            </Link>
          )}
          {errorInfo.kind === "auth" && (
            <Link href="/login?next=/ai-studio" className="underline underline-offset-2 hover:opacity-80">
              Đăng nhập lại
            </Link>
          )}
        </div>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Đóng thông báo lỗi"
          className="rounded-lg p-1 opacity-70 hover:bg-black/5 hover:opacity-100 cursor-pointer"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

function AiAllowanceBar({ allowance, failed, refresh }) {
  return (
    <section
      aria-label="Hạn mức sử dụng AI"
      className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xs font-extrabold uppercase tracking-wide text-slate-600">
            Hạn mức AI thực tế
          </h2>
          {allowance && (
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                allowance.paid
                  ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                  : "bg-slate-100 text-slate-700 border border-slate-200"
              }`}
            >
              {allowance.paid ? `Gói trả phí · ${allowance.planName || "Đang hoạt động"}` : "Gói miễn phí"}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 text-xs">
          <button
            type="button"
            onClick={refresh}
            className="inline-flex items-center gap-1 font-semibold text-slate-500 hover:text-[#0284C7] cursor-pointer"
          >
            <RefreshCw className="size-3.5" aria-hidden="true" />
            <span>Làm mới</span>
          </button>
          <Link href="/pricing" className="font-bold text-[#0284C7] hover:underline">
            {allowance?.paid ? "Xem gói" : "So sánh gói"}
          </Link>
        </div>
      </div>

      {allowance ? (
        <dl className="mt-3 grid gap-3 sm:grid-cols-2" aria-live="polite">
          {[
            [allowance.requests, "Lượt phân tích & đối chiếu hôm nay"],
            [allowance.interviews, "Phiên phỏng vấn AI trong tháng"],
          ].map(([quota, label]) => {
            const pct =
              quota?.limit > 0
                ? Math.max(0, Math.min(100, Math.round((quota.remaining / quota.limit) * 100)))
                : 0;
            return (
              <div key={label} className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
                <div className="flex items-baseline justify-between gap-2">
                  <dt className="text-xs font-semibold text-slate-600">{label}</dt>
                  <dd className="text-sm font-extrabold tabular-nums text-[#12263F]">
                    Còn lại {quota?.remaining ?? 0}/{quota?.limit ?? 0}
                  </dd>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80">
                  <div
                    className={`h-full rounded-full transition-all ${
                      quota?.remaining === 0 ? "bg-red-500" : "bg-[#0284C7]"
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <dd className="mt-1.5 text-[11px] text-slate-500">
                  Làm mới lúc{" "}
                  {quota?.resetsAt && !Number.isNaN(new Date(quota.resetsAt).getTime())
                    ? `${ALLOWANCE_RESET_FORMATTER.format(new Date(quota.resetsAt))} (UTC+7)`
                    : formatAllowanceReset(quota?.resetsAt)}
                </dd>
              </div>
            );
          })}
        </dl>
      ) : failed ? (
        <div role="status" className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
          <span>Chưa thể tải hạn mức AI lúc này.</span>
          <button type="button" onClick={refresh} className="font-bold text-[#0284C7] hover:underline cursor-pointer">
            Thử lại
          </button>
        </div>
      ) : (
        <div role="status" className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="h-16 animate-pulse rounded-xl bg-slate-100" />
          <div className="h-16 animate-pulse rounded-xl bg-slate-100" />
        </div>
      )}
    </section>
  );
}

export default function BackendAiStudio() {
  const params = useSearchParams();
  const { initialTab, selectedJob, selectedCv } = resolveAiStudioRouteState(params);
  const ready = useStore((state) => state.ready);
  const session = useStore((state) => state.session);
  const candidate = session?.role === "CANDIDATE";

  return (
    <CandidatePage
      title="Trợ lý AI nghề nghiệp"
      current="/ai-studio"
      description="Phân tích CV, đối chiếu mức độ phù hợp theo tin tuyển dụng và luyện phỏng vấn thực tế."
      navigation={candidate}
    >
      <div className="space-y-5">
        {!ready ? (
          <div role="status" className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
            Đang tải phiên đăng nhập…
          </div>
        ) : !session ? (
          <CandidateState
            icon={Sparkles}
            title="Chuẩn bị ứng tuyển cùng Trợ lý AI"
            detail="Đăng nhập tài khoản ứng viên để phân tích CV, kiểm tra kỹ năng còn thiếu và luyện phỏng vấn."
            href={`/login?next=${encodeURIComponent("/ai-studio" + (params.size ? "?" + params : ""))}`}
            action="Đăng nhập để tiếp tục"
          />
        ) : candidate ? (
          <CandidateAiWorkspace
            key={`${session.id}:${selectedCv}:${selectedJob}:${initialTab}`}
            session={session}
            selectedJob={selectedJob}
            selectedCv={selectedCv}
            initialTab={initialTab}
          />
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
            Trợ lý AI nghề nghiệp hiện dành cho tài khoản ứng viên.
          </div>
        )}
      </div>
    </CandidatePage>
  );
}

const EMPTY_SAVED_IDS = [];

function CandidateAiWorkspace({ session, selectedJob, selectedCv, initialTab }) {
  const { accessToken } = session;
  const rawSavedJobIds = useStore((s) => s.savedJobIds);
  const savedJobIds = Array.isArray(rawSavedJobIds) ? rawSavedJobIds : EMPTY_SAVED_IDS;
  const tokenRef = useRef(accessToken);
  const actionAbortRef = useRef(null);
  const requestSeqRef = useRef(0);
  const busyRef = useRef(false);

  useEffect(() => {
    tokenRef.current = accessToken;
  }, [accessToken]);

  useEffect(() => {
    return () => {
      actionAbortRef.current?.abort();
    };
  }, []);

  const [workspace, setWorkspace] = useState(null);
  const [errorInfo, setErrorInfo] = useState(null);
  const [missingParamNotice, setMissingParamNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState("");
  const [tab, setTab] = useState(initialTab);
  const [cvId, setCvId] = useState("");
  const [jobId, setJobId] = useState("");

  // CV Review & Upload state
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadFile, setUploadFile] = useState(null);
  const [uploadFileError, setUploadFileError] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [showUploadBox, setShowUploadBox] = useState(false);
  const [analysis, setAnalysis] = useState(null);
  const [copiedKey, setCopiedKey] = useState("");
  const fileInputRef = useRef(null);

  // Matching & Skill Gap state (3-step CV/Job Picker)
  const [matches, setMatches] = useState(null);
  const [matchV2Error, setMatchV2Error] = useState(null);
  const [skillGaps, setSkillGaps] = useState({});
  const [loadingGapId, setLoadingGapId] = useState(null);
  const [jobQuery, setJobQuery] = useState("");
  const [onlySavedJobs, setOnlySavedJobs] = useState(false);
  const [showCvPicker, setShowCvPicker] = useState(false);
  const [showJobPicker, setShowJobPicker] = useState(false);

  // AI Capabilities (feature flags from backend, fail-closed to V2 OFF)
  const [capabilities, setCapabilities] = useState({
    matchingV2Enabled: false,
    matchingV2Version: null,
    taxonomyVersion: null,
  });

  // Allowance state
  const [allowance, setAllowance] = useState(null);
  const [allowanceFailed, setAllowanceFailed] = useState(false);
  const [allowanceRevision, setAllowanceRevision] = useState(0);

  // Sync tab / cvId / jobId to URL so F5 refresh and Back/Forward preserve context without refetching
  const syncUrl = (nextState, { push = false } = {}) => {
    if (typeof window === "undefined") return;
    const targetUrl = buildAiStudioUrl({
      tab: nextState.tab ?? tab,
      cvId: nextState.cvId ?? cvId,
      jobId: nextState.jobId ?? jobId,
    });
    if (window.location.pathname + window.location.search === targetUrl) return;
    if (push) window.history.pushState(null, "", targetUrl);
    else window.history.replaceState(null, "", targetUrl);
  };

  const selectTab = (nextTab) => {
    setTab(nextTab);
    syncUrl({ tab: nextTab }, { push: true });
  };

  const selectCv = (nextCvId) => {
    setCvId(nextCvId);
    setAnalysis(null);
    setMatches(null);
    setMatchV2Error(null);
    setSkillGaps({});
    syncUrl({ cvId: nextCvId }, { push: false });
  };

  const selectJob = (nextJobId) => {
    setJobId(nextJobId);
    setMatches(null);
    setMatchV2Error(null);
    setSkillGaps({});
    syncUrl({ jobId: nextJobId }, { push: false });
  };

  useEffect(() => {
    const onPopState = () => {
      const parsed = resolveAiStudioRouteState(new URLSearchParams(window.location.search));
      setTab(parsed.initialTab);
      if (parsed.selectedCv) setCvId(parsed.selectedCv);
      if (parsed.selectedJob) setJobId(parsed.selectedJob);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const currentJob = useMemo(
    () => workspace?.jobs.find((job) => String(job.id) === jobId) || null,
    [workspace, jobId]
  );
  const currentCv = useMemo(
    () => workspace?.cvs.find((cv) => String(cv.id) === cvId) || null,
    [workspace, cvId]
  );

  // Initial load of profile, CVs, jobs
  useEffect(() => {
    const abort = new AbortController();
    const requestSession = { accessToken: tokenRef.current };
    Promise.all([
      apiRequest("/api/candidates/me", { session: requestSession, signal: abort.signal }),
      apiRequest("/api/cvs?size=50", { session: requestSession, signal: abort.signal }),
      listPublishedJobs(),
    ])
      .then(([profile, cvs, jobs]) => {
        if (abort.signal.aborted) return;
        const cvList = Array.isArray(cvs?.content) ? cvs.content : [];
        const jobList = Array.isArray(jobs) ? jobs : [];
        setWorkspace({
          fullName: profile?.fullName || session.fullName || "",
          consent: Boolean(profile?.consentCvAnalysis),
          cvs: cvList,
          jobs: jobList,
        });
        const hasSelectedCv = selectedCv && cvList.some((cv) => String(cv.id) === selectedCv);
        const hasSelectedJob = selectedJob && jobList.some((job) => String(job.id) === selectedJob);
        const notices = [];
        if (selectedCv && !hasSelectedCv) notices.push("CV từ liên kết hiện không còn tồn tại");
        if (selectedJob && !hasSelectedJob) notices.push("tin tuyển dụng từ liên kết hiện đã đóng hoặc không khả dụng");
        setMissingParamNotice(
          notices.length ? `${notices.join(" và ")}; hệ thống đã chọn mục phù hợp gần nhất.` : ""
        );
        const matchedCv = hasSelectedCv
          ? selectedCv
          : String(cvList.find((cv) => cv.primary)?.id ?? cvList[0]?.id ?? "");
        const matchedJob = hasSelectedJob
          ? selectedJob
          : String(jobList[0]?.id ?? "");
        setCvId(matchedCv);
        setJobId(matchedJob);
      })
      .catch((err) => {
        if (!abort.signal.aborted) setErrorInfo(classifyAiError(err));
      });
    return () => abort.abort();
  }, [session.id, session.fullName, selectedCv, selectedJob]);

  // Allowance load
  useEffect(() => {
    const abort = new AbortController();
    apiRequest("/api/ai/usage/allowance", { session: { accessToken }, signal: abort.signal })
      .then((data) => {
        if (abort.signal.aborted) return;
        setAllowance(data);
        setAllowanceFailed(false);
      })
      .catch(() => {
        if (!abort.signal.aborted) setAllowanceFailed(true);
      });
    return () => abort.abort();
  }, [accessToken, allowanceRevision]);

  // Capabilities load (read-only feature flags, never blocks UI or consumes quota)
  useEffect(() => {
    const abort = new AbortController();
    apiRequest("/api/ai/capabilities", { session: { accessToken }, signal: abort.signal })
      .then((data) => {
        if (abort.signal.aborted || !data || typeof data !== "object") return;
        setCapabilities({
          matchingV2Enabled: Boolean(data.matchingV2Enabled),
          matchingV2Version: data.matchingV2Version || null,
          taxonomyVersion: data.taxonomyVersion || null,
        });
      })
      .catch(() => {
        if (!abort.signal.aborted) {
          setCapabilities({ matchingV2Enabled: false, matchingV2Version: null, taxonomyVersion: null });
        }
      });
    return () => abort.abort();
  }, [accessToken]);

  const refreshAllowance = () => setAllowanceRevision((c) => c + 1);

  async function runAction(label, action, { shouldRefreshAllowance = true } = {}) {
    // Double-submit guard
    if (busyRef.current) return false;
    actionAbortRef.current?.abort();
    const controller = new AbortController();
    actionAbortRef.current = controller;
    const seq = ++requestSeqRef.current;
    busyRef.current = true;
    setErrorInfo(null);
    setBusy(true);
    setBusyLabel(label);
    try {
      await action(controller.signal, () => requestSeqRef.current !== seq);
      return true;
    } catch (err) {
      if (!controller.signal.aborted && requestSeqRef.current === seq) {
        setErrorInfo(classifyAiError(err));
      }
      return false;
    } finally {
      if (actionAbortRef.current === controller) {
        actionAbortRef.current = null;
      }
      if (requestSeqRef.current === seq) {
        busyRef.current = false;
        if (!controller.signal.aborted) {
          setBusy(false);
          setBusyLabel("");
          if (shouldRefreshAllowance) refreshAllowance();
        }
      }
    }
  }

  async function handleToggleConsent(nextConsent) {
    await runAction(
      "Đang cập nhật quyền phân tích CV…",
      async (signal) => {
        await apiRequest("/api/candidates/me/consents", {
          session,
          method: "PATCH",
          body: { consentCvAnalysis: nextConsent },
          signal,
        });
        setWorkspace((cur) => (cur ? { ...cur, consent: nextConsent } : cur));
        if (!nextConsent) {
          setAnalysis(null);
          setMatches(null);
          setSkillGaps({});
        }
      },
      { shouldRefreshAllowance: false }
    );
  }

  function handleSelectPdf(file) {
    setUploadFileError("");
    if (!file) {
      setUploadFile(null);
      return;
    }
    const check = validateCvPdfFile(file);
    if (!check.valid) {
      setUploadFile(null);
      setUploadFileError(check.message);
      return;
    }
    setUploadFile(file);
    if (!uploadTitle.trim()) {
      setUploadTitle(file.name.replace(/\.pdf$/i, "").slice(0, 120));
    }
  }

  async function handleUploadCv(event) {
    event.preventDefault();
    const check = validateCvPdfFile(uploadFile);
    if (!check.valid) {
      setUploadFileError(check.message);
      return;
    }
    const title = uploadTitle.trim() || uploadFile.name.replace(/\.pdf$/i, "");
    const body = new FormData();
    body.append("title", title);
    body.append("file", uploadFile);

    const ok = await runAction(
      "Đang tải tệp CV lên hệ thống…",
      async (signal) => {
        const cv = await apiRequest("/api/cvs/upload", { session, method: "POST", body, signal });
        setWorkspace((cur) => (cur ? { ...cur, cvs: [cv, ...cur.cvs] } : cur));
        setCvId(String(cv.id));
        setAnalysis(null);
        setMatches(null);
        setSkillGaps({});
      },
      { shouldRefreshAllowance: false }
    );
    if (ok) {
      setUploadTitle("");
      setUploadFile(null);
      setUploadFileError("");
      setShowUploadBox(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleAnalyzeCv() {
    if (!workspace?.consent || !cvId) return;
    await runAction("Đang phân tích nội dung CV…", async (signal) => {
      const result = await apiRequest(`/api/ai/cvs/${cvId}/analyze`, {
        session,
        method: "POST",
        idempotencyKey: crypto.randomUUID(),
        signal,
      });
      setAnalysis(result);
    });
  }

  async function handleMatchSingleJob() {
    if (!workspace?.consent || !cvId || !jobId) return;
    setMatchV2Error(null);
    await runAction("Đang so khớp CV với tin tuyển dụng…", async (signal) => {
      const result = await apiRequest(`/api/ai/cvs/${cvId}/matches/${jobId}`, {
        session,
        method: "POST",
        signal,
      });
      setMatches([result]);
      setSkillGaps({});
    });
  }

  async function handleMatchSingleJobV2() {
    if (!workspace?.consent || !cvId || !jobId) return;
    setMatchV2Error(null);
    // Do NOT silently fall back to V1 if V2 fails; preserve CV/Job selection and let user retry or choose V1 explicitly.
    if (busyRef.current) return;
    actionAbortRef.current?.abort();
    const controller = new AbortController();
    actionAbortRef.current = controller;
    const seq = ++requestSeqRef.current;
    busyRef.current = true;
    setErrorInfo(null);
    setBusy(true);
    setBusyLabel("Đang phân tích so khớp nâng cao (V2)…");
    try {
      const result = await apiRequest(`/api/ai/v2/cvs/${cvId}/matches/${jobId}`, {
        session,
        method: "POST",
        signal: controller.signal,
      });
      if (!controller.signal.aborted && requestSeqRef.current === seq) {
        setMatches([result]);
        setSkillGaps({});
        refreshAllowance();
      }
    } catch (err) {
      if (!controller.signal.aborted && requestSeqRef.current === seq) {
        setMatchV2Error(classifyAiError(err));
      }
    } finally {
      if (actionAbortRef.current === controller) {
        actionAbortRef.current = null;
      }
      if (requestSeqRef.current === seq) {
        busyRef.current = false;
        if (!controller.signal.aborted) {
          setBusy(false);
          setBusyLabel("");
        }
      }
    }
  }

  async function handleRecommendations() {
    if (!workspace?.consent || !cvId || !workspace.jobs.length) return;
    await runAction("Đang tìm các việc làm phù hợp với CV…", async (signal) => {
      const result = await apiRequest(`/api/ai/cvs/${cvId}/recommendations`, {
        session,
        method: "POST",
        signal,
      });
      setMatches(Array.isArray(result) ? result : []);
      setSkillGaps({});
    });
  }

  async function handleLoadSkillGap(matchId) {
    if (!matchId || loadingGapId === matchId) return;
    setLoadingGapId(matchId);
    setErrorInfo(null);
    try {
      const gap = await apiRequest(`/api/ai/matches/${matchId}/skill-gap`, { session });
      setSkillGaps((cur) => ({ ...cur, [matchId]: gap }));
    } catch (err) {
      setErrorInfo(classifyAiError(err));
    } finally {
      setLoadingGapId(null);
    }
  }

  async function copyText(key, text) {
    if (!text) return;
    try {
      await navigator.clipboard?.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((cur) => (cur === key ? "" : cur)), 1800);
    } catch {
      // Ignore clipboard failures
    }
  }

  const displayName = workspace?.fullName || session.fullName || "bạn";
  const smartNext = useMemo(
    () =>
      resolveSmartNextAction({
        hasCvs: Boolean(workspace?.cvs?.length),
        currentCv,
        currentJob,
        hasMatches: Boolean(matches?.length),
        requestsRemaining: allowance?.requests?.remaining,
      }),
    [workspace?.cvs?.length, currentCv, currentJob, matches?.length, allowance?.requests?.remaining]
  );
  const filteredJobs = useMemo(
    () =>
      filterJobsForPicker(workspace?.jobs || [], {
        query: jobQuery,
        onlySaved: onlySavedJobs,
        savedJobIds,
      }),
    [workspace?.jobs, jobQuery, onlySavedJobs, savedJobIds]
  );
  const analysisFreshness = useMemo(
    () => checkAnalysisRevisionFreshness(analysis, currentCv),
    [analysis, currentCv]
  );
  const cvSectionLinks = useMemo(
    () => getCvReviewSectionLinks(currentCv?.id, analysis?.extraction?.sections),
    [currentCv?.id, analysis?.extraction?.sections]
  );

  const navItems = [
    { id: "overview", label: "Tổng quan", icon: Compass },
    { id: "cv", label: "Phân tích CV", icon: FileText },
    { id: "match", label: "So khớp & Kỹ năng", icon: Target },
    { id: "interview", label: "Luyện phỏng vấn", icon: MessagesSquare },
  ];

  return (
    <div className="space-y-5">
      {/* Studio Navigation */}
      <nav
        role="tablist"
        aria-label="Điều hướng Trợ lý AI"
        className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200/90 bg-white p-2 shadow-2xs"
      >
        {navItems.map((item, idx) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              onClick={() => selectTab(item.id)}
              onKeyDown={(e) => {
                if (e.key === "ArrowRight") {
                  e.preventDefault();
                  selectTab(navItems[(idx + 1) % navItems.length].id);
                } else if (e.key === "ArrowLeft") {
                  e.preventDefault();
                  selectTab(navItems[(idx - 1 + navItems.length) % navItems.length].id);
                }
              }}
              className={`inline-flex min-h-[38px] items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0284C7] ${
                active
                  ? "bg-[#12263F] text-white shadow-2xs"
                  : "text-slate-600 hover:bg-slate-100 hover:text-[#12263F]"
              }`}
            >
              <Icon className="size-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Error Alert */}
      <AiErrorBanner errorInfo={errorInfo} onDismiss={() => setErrorInfo(null)} />
      {missingParamNotice && (
        <div role="status" className="flex items-center justify-between gap-2 rounded-2xl border border-sky-200 bg-sky-50/80 px-4 py-3 text-xs text-sky-950">
          <span>{missingParamNotice}</span>
          <button
            type="button"
            onClick={() => setMissingParamNotice("")}
            aria-label="Đóng thông báo"
            className="rounded p-1 hover:bg-sky-100 cursor-pointer"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Initial Loading Skeleton */}
      {!workspace && !errorInfo && (
        <div role="status" className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-6">
          <div className="h-6 w-56 animate-pulse rounded bg-slate-100" />
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="h-28 animate-pulse rounded-xl bg-slate-100" />
            <div className="h-28 animate-pulse rounded-xl bg-slate-100" />
            <div className="h-28 animate-pulse rounded-xl bg-slate-100" />
          </div>
        </div>
      )}

      {workspace && (
        <>
          {/* ================= OVERVIEW / WELCOME TAB ================= */}
          {tab === "overview" && (
            <div className="space-y-5">
              {/* Welcome Hero Strip (subtle mascot avatar, never a full homepage banner) */}
              <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-4">
                    <div className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-2xl border border-sky-100 bg-sky-50/70 sm:size-16">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/images/hero-ai-mascot.webp"
                        alt="Linh vật Trợ lý AI Tìm Việc Nhanh"
                        width={64}
                        height={64}
                        className="size-full object-cover scale-110"
                      />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <p className="text-xs font-bold text-[#0284C7]">
                        Xin chào, {displayName}
                      </p>
                      <h2 className="text-lg font-extrabold tracking-tight text-[#12263F] sm:text-xl">
                        Hôm nay bạn muốn cải thiện điều gì?
                      </h2>
                      <p className="text-xs leading-relaxed text-slate-600">
                        Chọn công cụ phù hợp để tối ưu CV, đo mức độ khớp với tin tuyển dụng hoặc luyện tập trả lời phỏng vấn trước khi nộp hồ sơ.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Current Context Pills */}
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4 text-xs">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 font-semibold text-slate-700">
                    <FileText className="size-3.5 text-[#0284C7]" aria-hidden="true" />
                    <span className="truncate max-w-[220px]">
                      CV đang chọn: {currentCv ? currentCv.title : "Chưa có CV"}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 font-semibold text-slate-700">
                    <BriefcaseBusiness className="size-3.5 text-[#0284C7]" aria-hidden="true" />
                    <span className="truncate max-w-[240px]">
                      Vị trí mục tiêu: {currentJob ? currentJob.title : "Chưa chọn vị trí"}
                    </span>
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-semibold ${
                      workspace.consent
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                        : "border-amber-200 bg-amber-50 text-amber-900"
                    }`}
                  >
                    <ShieldCheck className="size-3.5" aria-hidden="true" />
                    <span>{workspace.consent ? "Đã cấp quyền phân tích CV" : "Chưa bật quyền phân tích CV"}</span>
                  </span>
                </div>

                {/* Context-Aware Recommended Next Step */}
                <div className="mt-4 flex flex-col gap-3 rounded-xl border border-sky-200/80 bg-sky-50/50 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#0369A1]">
                      Đề xuất bước tiếp theo cho bạn
                    </p>
                    <p className="text-sm font-extrabold text-[#12263F]">{smartNext.title}</p>
                    <p className="text-xs text-slate-600">{smartNext.description}</p>
                  </div>
                  {smartNext.href ? (
                    <Link
                      href={smartNext.href}
                      className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#329DD2] px-4 py-2 text-xs font-bold text-white shadow-2xs hover:bg-[#2388BC]"
                    >
                      <span>{smartNext.ctaLabel}</span>
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => selectTab(smartNext.targetTab)}
                      className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#329DD2] px-4 py-2 text-xs font-bold text-white shadow-2xs hover:bg-[#2388BC] cursor-pointer"
                    >
                      <span>{smartNext.ctaLabel}</span>
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </section>

              {/* 3 Primary Action Cards */}
              <section aria-label="Công cụ AI chính" className="grid gap-4 md:grid-cols-3">
                <button
                  type="button"
                  onClick={() => selectTab("cv")}
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 text-left shadow-2xs transition-all motion-reduce:transition-none hover:border-[#329DD2] hover:shadow-md cursor-pointer"
                >
                  <div className="space-y-3">
                    <span className="inline-flex size-10 items-center justify-center rounded-xl bg-sky-50 text-[#0284C7]">
                      <FileText className="size-5" aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="text-base font-extrabold text-[#12263F] group-hover:text-[#0284C7] transition-colors">
                        Phân tích &amp; góp ý CV
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        Nhận diện kỹ năng, kiểm tra cấu trúc mục còn thiếu và nhận gợi ý chỉnh sửa cụ thể theo từng phần.
                      </p>
                    </div>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#0284C7]">
                    Bắt đầu phân tích
                    <ArrowRight className="size-3.5 transition-transform motion-reduce:transition-none group-hover:translate-x-0.5" aria-hidden="true" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => selectTab("match")}
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 text-left shadow-2xs transition-all motion-reduce:transition-none hover:border-[#329DD2] hover:shadow-md cursor-pointer"
                >
                  <div className="space-y-3">
                    <span className="inline-flex size-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                      <Target className="size-5" aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="text-base font-extrabold text-[#12263F] group-hover:text-indigo-700 transition-colors">
                        So khớp với công việc
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        Đối chiếu CV với yêu cầu tin tuyển dụng, xem rõ kỹ năng đã khớp và kỹ năng cần bổ sung.
                      </p>
                    </div>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-indigo-600">
                    So khớp ngay
                    <ArrowRight className="size-3.5 transition-transform motion-reduce:transition-none group-hover:translate-x-0.5" aria-hidden="true" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => selectTab("interview")}
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 text-left shadow-2xs transition-all motion-reduce:transition-none hover:border-[#329DD2] hover:shadow-md cursor-pointer"
                >
                  <div className="space-y-3">
                    <span className="inline-flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                      <MessagesSquare className="size-5" aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="text-base font-extrabold text-[#12263F] group-hover:text-emerald-700 transition-colors">
                        Luyện phỏng vấn
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        Thực hành bộ câu hỏi văn bản theo cấp độ hoặc gọi phỏng vấn thử bằng giọng nói tiếng Việt.
                      </p>
                    </div>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                    Vào phòng luyện tập
                    <ArrowRight className="size-3.5 transition-transform motion-reduce:transition-none group-hover:translate-x-0.5" aria-hidden="true" />
                  </span>
                </button>
              </section>

              {/* Secondary Tools Strip */}
              <section aria-label="Công cụ bổ trợ" className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
                <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
                  Công cụ bổ trợ nhanh
                </h3>
                <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => selectTab("match")}
                    className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 text-left text-xs font-bold text-[#12263F] hover:border-sky-200 hover:bg-sky-50/50 cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Layers className="size-4 text-indigo-600" aria-hidden="true" />
                      Phân tích kỹ năng còn thiếu
                    </span>
                    <ChevronRight className="size-4 text-slate-400" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => selectTab("match")}
                    className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 text-left text-xs font-bold text-[#12263F] hover:border-sky-200 hover:bg-sky-50/50 cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <BriefcaseBusiness className="size-4 text-[#0284C7]" aria-hidden="true" />
                      Gợi ý việc làm phù hợp
                    </span>
                    <ChevronRight className="size-4 text-slate-400" aria-hidden="true" />
                  </button>
                  <Link
                    href={cvId ? `/cv-templates/builder?cvId=${cvId}` : "/cv-templates"}
                    className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 text-xs font-bold text-[#12263F] hover:border-sky-200 hover:bg-sky-50/50"
                  >
                    <span className="inline-flex items-center gap-2">
                      <FilePenLine className="size-4 text-emerald-600" aria-hidden="true" />
                      Chỉnh sửa CV trong CV Builder
                    </span>
                    <ChevronRight className="size-4 text-slate-400" aria-hidden="true" />
                  </Link>
                </div>
                <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
                  Minh bạch công nghệ: So khớp CV, phân tích kỹ năng và chấm luyện tập văn bản sử dụng quy tắc phân tích của hệ thống; phỏng vấn giọng nói trực tiếp và trợ lý hỏi đáp nâng cao sử dụng AI tạo sinh (Gemini) khi được kích hoạt. Mọi điểm số chỉ mang tính tham khảo, không phải xác suất trúng tuyển.
                </p>
              </section>

              {/* Real Allowance Section */}
              <AiAllowanceBar allowance={allowance} failed={allowanceFailed} refresh={refreshAllowance} />
            </div>
          )}

          {/* ================= SHARED CONTEXT BAR (for cv / match / interview tabs) ================= */}
          {tab !== "overview" && (
            <section
              aria-label="Ngữ cảnh hồ sơ và quyền phân tích"
              data-testid="ai-studio-shared-context-bar"
              className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-bold text-[#0369A1] ring-1 ring-sky-200/70">
                    <Layers className="size-3" aria-hidden="true" />
                    Ngữ cảnh dùng chung
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Tự động giữ nguyên khi chuyển công cụ · Không tự động trừ lượt AI
                  </span>
                </div>
                {allowance?.requests && (
                  <span
                    data-testid="ai-context-quota-pill"
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold tabular-nums ${
                      allowance.requests.remaining === 0
                        ? "border-red-200 bg-red-50 text-red-700"
                        : "border-slate-200 bg-slate-50 text-slate-700"
                    }`}
                  >
                    <Sparkles className="size-3 text-[#0284C7]" aria-hidden="true" />
                    Còn lại {allowance.requests.remaining ?? 0}/{allowance.requests.limit ?? 0} lượt hôm nay
                  </span>
                )}
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                  <span>CV sử dụng</span>
                  <select
                    disabled={busy}
                    value={cvId}
                    onChange={(e) => selectCv(e.target.value)}
                    className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-medium text-slate-900 outline-none focus:border-[#329DD2] focus:bg-white"
                  >
                    {!workspace.cvs.length && <option value="">Chưa có CV — hãy tải lên hoặc tạo mới</option>}
                    {workspace.cvs.map((cv) => (
                      <option key={cv.id} value={cv.id}>
                        {cv.title} {cv.version ? `(v${cv.version})` : ""}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                  <span>
                    Tin tuyển dụng mục tiêu
                    {tab === "cv" && (
                      <span className="ml-1 font-normal text-slate-400">(tùy chọn khi phân tích CV)</span>
                    )}
                  </span>
                  <select
                    disabled={busy}
                    value={jobId}
                    onChange={(e) => selectJob(e.target.value)}
                    className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-medium text-slate-900 outline-none focus:border-[#329DD2] focus:bg-white"
                  >
                    {!workspace.jobs.length && <option value="">Chưa có tin tuyển dụng</option>}
                    {workspace.jobs.map((job) => (
                      <option key={job.id} value={job.id}>
                        {[job.title, job.companyName].filter(Boolean).join(" — ")}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                <label className="inline-flex items-center gap-2.5 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={busy}
                    checked={workspace.consent}
                    onChange={(e) => void handleToggleConsent(e.target.checked)}
                    className="size-4 rounded border-slate-300 text-[#0284C7] focus:ring-[#0284C7]"
                  />
                  <span>Cho phép AI phân tích nội dung CV của tôi theo yêu cầu</span>
                </label>
                {currentCv && (
                  <Link
                    href={`/cv-templates/builder?cvId=${currentCv.id}`}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0284C7] hover:underline"
                  >
                    <FilePenLine className="size-3.5" aria-hidden="true" />
                    <span>Mở trong CV Builder</span>
                  </Link>
                )}
              </div>
            </section>
          )}

          {/* ================= CV IMPROVEMENT WORKSPACE TAB ================= */}
          {tab === "cv" && (
            <section id="analysis" className="grid gap-5 lg:grid-cols-12 items-start">
              {/* LEFT PANE: CV Summary, Section Jump Links & PDF Upload */}
              <div className="space-y-4 lg:col-span-5">
                <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h2 className="text-base font-extrabold text-[#12263F]">Không gian cải thiện CV</h2>
                      <p className="mt-0.5 text-xs text-slate-600">
                        Chọn CV có sẵn hoặc tải PDF để nhận góp ý cấu trúc và kỹ năng thực tế.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowUploadBox((v) => !v)}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-bold text-slate-700 hover:border-sky-200 hover:bg-sky-50 hover:text-[#0284C7] cursor-pointer"
                    >
                      <Upload className="size-3.5" aria-hidden="true" />
                      <span>{showUploadBox ? "Ẩn tải PDF" : "Tải PDF"}</span>
                    </button>
                  </div>

                  {/* Selected CV Card */}
                  {currentCv ? (
                    <div className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 text-xs">
                      <div className="flex items-start gap-3">
                        <FileText className="mt-0.5 size-5 shrink-0 text-[#0284C7]" aria-hidden="true" />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="truncate font-extrabold text-[#12263F]">{currentCv.title}</p>
                            {currentCv.primary && (
                              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                CV chính
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {currentCv.version ? `Phiên bản v${currentCv.version}` : "CV cá nhân"}
                            {currentCv.updatedAt ? ` · Cập nhật ${formatDate(currentCv.updatedAt)}` : ""}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={busy || !workspace.consent || !cvId}
                          onClick={handleAnalyzeCv}
                          className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-2 rounded-full bg-[#329DD2] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#2388BC] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                        >
                          {busy && busyLabel.includes("phân tích") ? (
                            <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                          ) : (
                            <Sparkles className="size-4" aria-hidden="true" />
                          )}
                          <span>Phân tích CV</span>
                        </button>
                        <Link
                          href={`/cv-templates/builder?cvId=${currentCv.id}`}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:border-sky-200 hover:text-[#0284C7]"
                        >
                          <FilePenLine className="size-3.5" aria-hidden="true" />
                          <span>Mở CV Builder</span>
                        </Link>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center text-xs text-slate-600">
                      Bạn chưa có CV nào. Hãy tải tệp PDF bên dưới hoặc{" "}
                      <Link href="/cv-templates" className="font-bold text-[#0284C7] hover:underline">
                        tạo CV mới với CV Builder
                      </Link>
                      .
                    </div>
                  )}

                  {!workspace.consent && (
                    <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-950">
                      <Info className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
                      <span>
                        Vui lòng tick chọn <strong>&ldquo;Cho phép AI phân tích nội dung CV của tôi&rdquo;</strong> ở thanh trên để bắt đầu.
                      </span>
                    </div>
                  )}

                  {/* Custom Vietnamese PDF Drag-and-Drop Upload Panel */}
                  {(showUploadBox || !workspace.cvs.length) && (
                    <form
                      onSubmit={handleUploadCv}
                      className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4"
                    >
                      <p className="text-xs font-extrabold text-[#12263F]">Tải lên CV dạng PDF (tối đa 10 MB)</p>
                      <div className="space-y-2.5">
                        <label className="grid gap-1 text-xs font-semibold text-slate-700">
                          <span>Tên hiển thị của CV</span>
                          <input
                            type="text"
                            maxLength={200}
                            value={uploadTitle}
                            onChange={(e) => setUploadTitle(e.target.value)}
                            placeholder="Ví dụ: CV Frontend Developer 2026"
                            className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none focus:border-[#329DD2]"
                          />
                        </label>

                        <div className="grid gap-1 text-xs font-semibold text-slate-700">
                          <span>Tệp PDF</span>
                          <input
                            ref={fileInputRef}
                            type="file"
                            accept="application/pdf,.pdf"
                            className="sr-only"
                            id="ai-studio-cv-pdf-input"
                            onChange={(e) => handleSelectPdf(e.target.files?.[0] || null)}
                          />
                          <div
                            onDragOver={(e) => {
                              e.preventDefault();
                              setDragOver(true);
                            }}
                            onDragLeave={() => setDragOver(false)}
                            onDrop={(e) => {
                              e.preventDefault();
                              setDragOver(false);
                              const dropped = e.dataTransfer?.files?.[0] || null;
                              if (dropped) handleSelectPdf(dropped);
                            }}
                            className={`flex min-h-[42px] items-center justify-between gap-2 rounded-xl border border-dashed px-3 py-1.5 transition-colors ${
                              dragOver ? "border-[#0284C7] bg-sky-50" : "border-slate-300 bg-white"
                            }`}
                          >
                            <label
                              htmlFor="ai-studio-cv-pdf-input"
                              className="inline-flex min-w-0 flex-1 items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer"
                            >
                              <FileUp className="size-4 shrink-0 text-[#0284C7]" aria-hidden="true" />
                              <span className="truncate">
                                {uploadFile
                                  ? `${uploadFile.name} (${formatFileSizeKb(uploadFile.size)})`
                                  : "Kéo thả hoặc chọn tệp PDF từ máy tính…"}
                              </span>
                            </label>
                            {uploadFile && (
                              <button
                                type="button"
                                onClick={() => {
                                  setUploadFile(null);
                                  setUploadFileError("");
                                  if (fileInputRef.current) fileInputRef.current.value = "";
                                }}
                                aria-label="Xóa tệp đã chọn"
                                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                              >
                                <X className="size-3.5" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      {uploadFileError && (
                        <p role="alert" className="text-xs font-semibold text-red-600">
                          {uploadFileError}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[11px] text-slate-500">
                          Hỗ trợ PDF dạng văn bản (không OCR ảnh quét). Tệp không lưu vào trình duyệt.
                        </p>
                        <button
                          type="submit"
                          disabled={busy || !uploadFile}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#12263F] px-4 py-1.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                        >
                          <Upload className="size-3.5" aria-hidden="true" />
                          <span>Tải CV lên</span>
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Quick Jump to Exact CV Builder Sections */}
                  {currentCv && (
                    <div className="space-y-2 border-t border-slate-100 pt-3">
                      <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-500">
                        Mở nhanh từng mục trong CV Builder
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {cvSectionLinks.map((sec) => (
                          <Link
                            key={sec.key}
                            href={sec.href}
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                              sec.present === false
                                ? "border-amber-200 bg-amber-50/80 text-amber-900 hover:bg-amber-100"
                                : "border-slate-200 bg-white text-slate-700 hover:border-sky-200 hover:text-[#0284C7]"
                            }`}
                          >
                            <FilePenLine className="size-3" aria-hidden="true" />
                            <span>{sec.label}</span>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Clear Distinction: Profile Completion vs CV Review vs Job Matching */}
                  <p className="rounded-xl border border-slate-200/70 bg-slate-50/80 p-3 text-[11px] leading-relaxed text-slate-600">
                    <strong>Phân biệt 3 chỉ số:</strong> Mức độ hoàn thiện hồ sơ đo trường thông tin tài khoản; Phân tích CV đánh giá nội dung &amp; kỹ năng trong CV (không gán điểm ATS giả); So khớp công việc đo độ khớp với từng tin tuyển dụng cụ thể.
                  </p>
                </div>
              </div>

              {/* RIGHT PANE: Structured CV Review & Improvement Results */}
              <div className="space-y-4 lg:col-span-7">
                {!analysis ? (
                  <div className="rounded-2xl border border-slate-200/90 bg-white p-8 text-center shadow-2xs space-y-3">
                    <span className="mx-auto inline-flex size-12 items-center justify-center rounded-2xl bg-sky-50 text-[#0284C7]">
                      <Sparkles className="size-6" aria-hidden="true" />
                    </span>
                    <h3 className="text-base font-extrabold text-[#12263F]">Sẵn sàng phân tích CV của bạn</h3>
                    <p className="mx-auto max-w-md text-xs leading-relaxed text-slate-600">
                      Bấm <strong>Phân tích CV</strong> ở khung bên trái để hệ thống nhận diện kỹ năng, kiểm tra các mục còn thiếu và đề xuất chỉnh sửa chi tiết. Hệ thống không tự động ghi đè CV của bạn.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-extrabold text-[#12263F]">Kết quả phân tích CV</h3>
                        <EngineBadge engine={analysis.engine} />
                      </div>
                      {currentCv && (
                        <Link
                          href={`/cv-templates/builder?cvId=${currentCv.id}`}
                          className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-bold text-[#0369A1] hover:bg-sky-100"
                        >
                          <FilePenLine className="size-3.5" aria-hidden="true" />
                          <span>Sửa ngay trong CV Builder</span>
                        </Link>
                      )}
                    </div>

                    {/* Revision Freshness Notice */}
                    {(analysisFreshness.status === "STALE" ||
                      analysisFreshness.status === "WRONG_CV" ||
                      analysisFreshness.status === "UNKNOWN") && (
                      <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-950">
                        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
                        <span>{analysisFreshness.message}</span>
                      </div>
                    )}

                    {analysis.extraction?.needsReview && (
                      <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-950">
                        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
                        <span>
                          Một số thông tin trong CV chưa được trích xuất đầy đủ. Bạn nên kiểm tra lại các mục bị thiếu hoặc mở CV Builder để bổ sung.
                        </span>
                      </div>
                    )}

                    {/* Extracted Skills & Sections + Missing Canonical Sections */}
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                        <h4 className="text-xs font-extrabold uppercase tracking-wide text-slate-600">
                          Kỹ năng nhận diện được
                        </h4>
                        {analysis.extraction?.skills?.length > 0 ? (
                          <ul className="mt-2.5 flex flex-wrap gap-1.5">
                            {analysis.extraction.skills.map((skill, idx) => (
                              <li
                                key={skill.id ?? `${skill.name}-${idx}`}
                                className="rounded-full border border-sky-200 bg-white px-2.5 py-1 text-xs font-semibold text-[#0369A1]"
                              >
                                {skill.name}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="mt-2 text-xs text-slate-500">
                            Chưa nhận diện được kỹ năng rõ ràng. Hãy bổ sung mục Kỹ năng với từ khóa chuyên môn cụ thể.
                          </p>
                        )}
                      </div>

                      <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 space-y-2.5">
                        <div>
                          <h4 className="text-xs font-extrabold uppercase tracking-wide text-slate-600">
                            Các phần đã có trong CV
                          </h4>
                          {analysis.extraction?.sections?.length > 0 ? (
                            <ul className="mt-2 flex flex-wrap gap-1.5">
                              {analysis.extraction.sections.map((sec) => (
                                <li
                                  key={sec}
                                  className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50/70 px-2.5 py-0.5 text-xs font-semibold text-emerald-800"
                                >
                                  <CheckCircle2 className="size-3" aria-hidden="true" />
                                  <span>{sec}</span>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="mt-1.5 text-xs text-slate-500">Chưa xác định rõ cấu trúc tiêu đề các mục.</p>
                          )}
                        </div>
                        {cvSectionLinks.some((s) => s.present === false) && (
                          <div className="border-t border-slate-200/80 pt-2">
                            <p className="text-[11px] font-bold text-amber-900">Mục nên cân nhắc bổ sung:</p>
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {cvSectionLinks
                                .filter((s) => s.present === false)
                                .map((s) => (
                                  <Link
                                    key={s.key}
                                    href={s.href}
                                    className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
                                  >
                                    + {s.label}
                                  </Link>
                                ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Coaching Overview & Suggestions */}
                    {analysis.coaching && (
                      <div className="space-y-3">
                        {analysis.coaching.feedback && (
                          <div className="rounded-xl border border-slate-200/80 bg-white p-4">
                            <h4 className="text-xs font-extrabold uppercase tracking-wide text-slate-600">
                              Nhận xét tổng quan &amp; Điểm mạnh
                            </h4>
                            <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                              {analysis.coaching.feedback}
                            </p>
                          </div>
                        )}

                        {analysis.coaching.suggestions?.length > 0 && (
                          <div className="rounded-xl border border-slate-200/80 bg-white p-4">
                            <div className="flex items-center justify-between gap-2">
                              <h4 className="text-xs font-extrabold uppercase tracking-wide text-slate-600">
                                Đề xuất cải thiện cụ thể
                              </h4>
                              <button
                                type="button"
                                onClick={() =>
                                  copyText("cv-tips", analysis.coaching.suggestions.map((s) => `- ${s}`).join("\n"))
                                }
                                className="inline-flex items-center gap-1 text-xs font-bold text-[#0284C7] hover:underline cursor-pointer"
                              >
                                {copiedKey === "cv-tips" ? (
                                  <>
                                    <Check className="size-3.5" aria-hidden="true" />
                                    <span>Đã sao chép</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="size-3.5" aria-hidden="true" />
                                    <span>Sao chép tất cả</span>
                                  </>
                                )}
                              </button>
                            </div>
                            <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-700">
                              {analysis.coaching.suggestions.map((tip, idx) => (
                                <li key={idx} className="flex items-start justify-between gap-2 rounded-lg bg-slate-50/70 px-3 py-2">
                                  <div className="flex items-start gap-2 min-w-0">
                                    <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-sky-50 text-[11px] font-bold text-[#0284C7]">
                                      {idx + 1}
                                    </span>
                                    <span>{tip}</span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => copyText(`cv-tip-${idx}`, tip)}
                                    aria-label={`Sao chép gợi ý số ${idx + 1}`}
                                    className="shrink-0 rounded-md px-2 py-1 text-[11px] font-bold text-slate-500 hover:bg-white hover:text-[#0284C7] cursor-pointer"
                                  >
                                    {copiedKey === `cv-tip-${idx}` ? "Đã chép" : "Chép"}
                                  </button>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {analysis.coaching.suggestedAnswer && (
                          <div className="rounded-xl border border-indigo-200/70 bg-indigo-50/40 p-4">
                            <div className="flex items-center justify-between gap-2">
                              <h4 className="text-xs font-extrabold uppercase tracking-wide text-indigo-800">
                                Gợi ý diễn đạt tham khảo
                              </h4>
                              <button
                                type="button"
                                onClick={() => copyText("cv-sample", analysis.coaching.suggestedAnswer)}
                                className="inline-flex items-center gap-1 text-xs font-bold text-indigo-700 hover:underline cursor-pointer"
                              >
                                {copiedKey === "cv-sample" ? (
                                  <>
                                    <Check className="size-3.5" aria-hidden="true" />
                                    <span>Đã sao chép</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="size-3.5" aria-hidden="true" />
                                    <span>Sao chép</span>
                                  </>
                                )}
                              </button>
                            </div>
                            <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
                              {analysis.coaching.suggestedAnswer}
                            </p>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Next Actions Footer */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => selectTab("match")}
                        className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50/80 px-3.5 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                      >
                        <Target className="size-3.5" aria-hidden="true" />
                        <span>So khớp CV này với công việc</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => selectTab("overview")}
                        className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-[#0284C7] cursor-pointer"
                      >
                        <ArrowLeft className="size-3.5" aria-hidden="true" />
                        <span>Quay về Tổng quan</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* ================= CV MATCHING & SKILL GAP TAB ================= */}
          {tab === "match" && (
            <section id="match" className="space-y-4">
              {/* 3-Step Visual Selector: Step 1 CV -> Step 2 Job -> Step 3 Analyze */}
              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs space-y-4">
                <div>
                  <h2 className="text-base font-extrabold text-[#12263F]">
                    So khớp CV &amp; phân tích kỹ năng còn thiếu
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Sử dụng CV và tin tuyển dụng từ thanh Ngữ cảnh dùng chung phía trên, hoặc tìm lọc nhanh việc làm bên dưới.
                  </p>
                </div>

                {/* Compact Synced Context Strip (eliminates duplicate CV/Job selector chrome) */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/90 bg-slate-50/70 px-3.5 py-2.5 text-xs">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 min-w-0">
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <FileText className="size-3.5 shrink-0 text-[#0284C7]" aria-hidden="true" />
                      <strong className="truncate text-[#12263F]">
                        {currentCv ? currentCv.title : "Chưa chọn CV"}
                      </strong>
                    </span>
                    <span className="text-slate-300" aria-hidden="true">↔</span>
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <BriefcaseBusiness className="size-3.5 shrink-0 text-indigo-600" aria-hidden="true" />
                      <strong className="truncate text-[#12263F]">
                        {currentJob ? currentJob.title : "Chưa chọn tin tuyển dụng"}
                      </strong>
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setShowJobPicker((v) => !v);
                        setShowCvPicker(false);
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-white px-3 py-1 text-[11px] font-bold text-indigo-700 hover:bg-indigo-50 cursor-pointer"
                    >
                      <Search className="size-3" aria-hidden="true" />
                      <span>{showJobPicker ? "Ẩn tìm việc" : "Tìm & lọc việc làm"}</span>
                    </button>
                    {currentCv && (
                      <Link
                        href={`/cv-templates/builder?cvId=${currentCv.id}`}
                        className="text-[11px] font-bold text-[#0284C7] hover:underline"
                      >
                        Sửa CV
                      </Link>
                    )}
                  </div>
                </div>

                {/* Expandable Visual CV Picker */}
                {showCvPicker && (
                  <div className="space-y-2.5 rounded-xl border border-sky-200/80 bg-sky-50/30 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-extrabold text-[#12263F]">
                        Chọn CV của bạn ({workspace.cvs.length})
                      </p>
                      <Link href="/cv-templates" className="text-xs font-bold text-[#0284C7] hover:underline">
                        + Tạo CV mới
                      </Link>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2 max-h-60 overflow-y-auto pr-1">
                      {workspace.cvs.map((cv) => {
                        const selected = String(cv.id) === cvId;
                        return (
                          <button
                            key={cv.id}
                            type="button"
                            onClick={() => {
                              selectCv(String(cv.id));
                              setShowCvPicker(false);
                            }}
                            className={`flex flex-col items-start rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                              selected
                                ? "border-[#0284C7] bg-white ring-1 ring-[#0284C7]"
                                : "border-slate-200 bg-white hover:border-sky-300"
                            }`}
                          >
                            <div className="flex w-full items-center justify-between gap-2">
                              <span className="truncate text-xs font-extrabold text-[#12263F]">{cv.title}</span>
                              {cv.primary && (
                                <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                  CV chính
                                </span>
                              )}
                            </div>
                            <span className="mt-1 text-[11px] text-slate-500">
                              {cv.version ? `v${cv.version}` : "CV"}
                              {cv.updatedAt ? ` · Cập nhật ${formatDate(cv.updatedAt)}` : ""}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Expandable Searchable Job Picker */}
                {showJobPicker && (
                  <div className="space-y-2.5 rounded-xl border border-indigo-200/80 bg-indigo-50/20 p-3.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative flex-1 min-w-[200px]">
                        <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                        <input
                          type="search"
                          value={jobQuery}
                          onChange={(e) => setJobQuery(e.target.value)}
                          placeholder="Tìm theo vị trí, công ty hoặc địa điểm…"
                          aria-label="Tìm tin tuyển dụng để so khớp"
                          className="min-h-[36px] w-full rounded-xl border border-slate-200 bg-white pl-8 pr-3 text-xs text-slate-900 outline-none focus:border-indigo-400"
                        />
                      </div>
                      <button
                        type="button"
                        aria-pressed={onlySavedJobs}
                        onClick={() => setOnlySavedJobs((v) => !v)}
                        className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors cursor-pointer ${
                          onlySavedJobs
                            ? "border-indigo-600 bg-indigo-600 text-white"
                            : "border-slate-200 bg-white text-slate-700 hover:border-indigo-200"
                        }`}
                      >
                        <Bookmark className="size-3.5" aria-hidden="true" />
                        <span>Việc đã lưu ({savedJobIds.length})</span>
                      </button>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2 max-h-64 overflow-y-auto pr-1">
                      {filteredJobs.length === 0 ? (
                        <p className="col-span-full py-4 text-center text-xs text-slate-500">
                          Không tìm thấy tin tuyển dụng phù hợp bộ lọc.
                        </p>
                      ) : (
                        filteredJobs.slice(0, 20).map((job) => {
                          const selected = String(job.id) === jobId;
                          return (
                            <button
                              key={job.id}
                              type="button"
                              onClick={() => {
                                selectJob(String(job.id));
                                setShowJobPicker(false);
                              }}
                              className={`flex flex-col items-start rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                                selected
                                  ? "border-indigo-600 bg-white ring-1 ring-indigo-600"
                                  : "border-slate-200 bg-white hover:border-indigo-300"
                              }`}
                            >
                              <span className="line-clamp-1 text-xs font-extrabold text-[#12263F]">{job.title}</span>
                              <span className="mt-0.5 line-clamp-1 text-[11px] font-semibold text-slate-600">
                                {job.companyName}
                              </span>
                              {job.location && (
                                <span className="mt-1 inline-flex items-center gap-1 text-[11px] text-slate-500">
                                  <MapPin className="size-3" aria-hidden="true" />
                                  {job.location}
                                </span>
                              )}
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}

                {!workspace.consent && (
                  <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-950">
                    <Info className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
                    <span>Hãy bật quyền cho phép AI phân tích CV ở thanh trên để đối chiếu việc làm.</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  {capabilities.matchingV2Enabled && (
                    <button
                      type="button"
                      disabled={busy || !workspace.consent || !cvId || !jobId}
                      onClick={handleMatchSingleJobV2}
                      data-testid="match-v2-submit"
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#329DD2] px-5 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#2388BC] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                    >
                      {busy && busyLabel.includes("V2") ? (
                        <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                      ) : (
                        <Sparkles className="size-4" aria-hidden="true" />
                      )}
                      <span>So khớp nâng cao (V2)</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={busy || !workspace.consent || !cvId || !jobId}
                    onClick={handleMatchSingleJob}
                    data-testid="match-v1-submit"
                    className={
                      capabilities.matchingV2Enabled
                        ? "inline-flex min-h-[40px] items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-[#12263F] hover:border-sky-200 hover:bg-sky-50 hover:text-[#0284C7] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                        : "inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#329DD2] px-5 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#2388BC] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                    }
                  >
                    {busy && busyLabel.includes("so khớp CV") ? (
                      <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                    ) : (
                      <Target className="size-4" aria-hidden="true" />
                    )}
                    <span>
                      {capabilities.matchingV2Enabled
                        ? "So khớp tiêu chuẩn (V1)"
                        : "Bước 3 · So khớp với tin đã chọn"}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={busy || !workspace.consent || !cvId || !workspace.jobs.length}
                    onClick={handleRecommendations}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-[#12263F] hover:border-sky-200 hover:bg-sky-50 hover:text-[#0284C7] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                  >
                    {busy && busyLabel.includes("việc làm") ? (
                      <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                    ) : (
                      <BriefcaseBusiness className="size-4" aria-hidden="true" />
                    )}
                    <span>Gợi ý việc làm phù hợp</span>
                  </button>
                </div>

                {matchV2Error && (
                  <div
                    role="alert"
                    data-testid="match-v2-error"
                    className="rounded-xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-950 space-y-2.5"
                  >
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="font-extrabold">{matchV2Error.title}</p>
                        <p className="leading-relaxed opacity-90">{matchV2Error.message}</p>
                        <p className="text-[11px] text-amber-900/80">
                          Lựa chọn CV và tin tuyển dụng của bạn vẫn được giữ nguyên. Hệ thống không tự động chuyển sang V1 khi chưa có xác nhận.
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pl-6">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleMatchSingleJobV2}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-amber-700 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-amber-800 disabled:opacity-50 cursor-pointer"
                      >
                        <RefreshCw className="size-3.5" aria-hidden="true" />
                        <span>Thử lại So khớp nâng cao (V2)</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleMatchSingleJob}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-amber-300 bg-white px-3.5 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100/60 disabled:opacity-50 cursor-pointer"
                      >
                        <Target className="size-3.5" aria-hidden="true" />
                        <span>Chuyển sang So khớp tiêu chuẩn (V1)</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {matches?.length === 0 && (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-600">
                  Chưa tìm thấy tin tuyển dụng phù hợp với CV hiện tại. Bạn có thể cập nhật thêm kỹ năng trong CV Builder rồi thử lại.
                </div>
              )}

              {matches?.length > 0 && (
                <div className="space-y-4">
                  {matches.map((match, idx) => {
                    const jobRef = workspace.jobs.find((j) => j.id === match.jobId);
                    const jobSkills = Array.isArray(jobRef?.skills) ? jobRef.skills : [];
                    const adapted = adaptMatchingResult(match, jobSkills);
                    const isV2 = adapted?.schemaVersion === "V2";
                    const v2Completeness = isV2 ? describeV2DataCompleteness(adapted.dataCompleteness) : null;
                    const v2Exp = isV2 ? describeV2ExperienceMatch(adapted.experienceMatch) : null;
                    const matchedSkillNames = jobSkills.filter((s) =>
                      (match.matchedSkills || []).includes(s.skillId)
                    );
                    const missingSkillNames = jobSkills.filter((s) =>
                      (match.missingSkills || []).includes(s.skillId)
                    );
                    const gap = match.id ? skillGaps[match.id] : null;
                    const completeness = assessMatchCompleteness(adapted || match);

                    return (
                      <article
                        key={match.id ?? `match-${match.cvId}-${match.jobId}-${idx}`}
                        data-testid={isV2 ? "match-result-v2" : "match-result-v1"}
                        className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs space-y-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-base font-extrabold text-[#12263F]">
                                {adapted?.jobTitle || jobRef?.title || `Tin tuyển dụng #${match.jobId}`}
                              </h3>
                              {isV2 && (
                                <span className="inline-flex items-center rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11px] font-bold text-sky-800">
                                  So khớp giải thích V2
                                </span>
                              )}
                              {v2Completeness && (
                                <span
                                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                                    v2Completeness.tone === "emerald"
                                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                      : v2Completeness.tone === "amber"
                                        ? "border-amber-200 bg-amber-50 text-amber-800"
                                        : "border-slate-200 bg-slate-100 text-slate-700"
                                  }`}
                                >
                                  {v2Completeness.label}
                                </span>
                              )}
                            </div>
                            {jobRef?.companyName && (
                              <p className="mt-0.5 text-xs font-semibold text-slate-500">{jobRef.companyName}</p>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <EngineBadge
                              engine={adapted?.engineType}
                              algorithm={adapted?.engineVersion || match.algorithm || "RULES"}
                            />
                            {jobRef?.slug && (
                              <Link
                                href={`/jobs/${jobRef.slug}`}
                                className="rounded-full border border-slate-200 px-3 py-1 text-xs font-bold text-slate-700 hover:border-sky-200 hover:text-[#0284C7]"
                              >
                                Xem tin
                              </Link>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                const targetJobId = String(match.jobId);
                                setJobId(targetJobId);
                                setTab("interview");
                                syncUrl({ tab: "interview", jobId: targetJobId }, { push: true });
                              }}
                              className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50/80 px-3 py-1 text-xs font-bold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                            >
                              <MessagesSquare className="size-3.5" aria-hidden="true" />
                              <span>Luyện phỏng vấn</span>
                            </button>
                          </div>
                        </div>

                        <ScoreRing score={adapted?.overallScore} />

                        {/* Sub-scores & Data Completeness (strictly from backend, never recomputed) */}
                        <div className="grid gap-2.5 sm:grid-cols-2">
                          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-slate-600">Mức khớp kỹ năng</span>
                              <strong className="tabular-nums text-[#12263F]">
                                {completeness.hasSkillScore ? `${Math.round(Number(adapted.skillScore))}%` : "Chưa có dữ liệu"}
                              </strong>
                            </div>
                          </div>
                          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-slate-600">Mức khớp kinh nghiệm</span>
                              <strong className="tabular-nums text-[#12263F]">
                                {completeness.hasExperienceScore ? `${Math.round(Number(adapted.experienceScore))}%` : "Chưa có dữ liệu"}
                              </strong>
                            </div>
                          </div>
                        </div>

                        {isV2 && v2Completeness && v2Completeness.status !== "SUFFICIENT" && (
                          <div
                            data-testid="match-v2-completeness-note"
                            className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 text-xs text-slate-700"
                          >
                            <Info className="mt-0.5 size-4 shrink-0 text-slate-500" aria-hidden="true" />
                            <span>{v2Completeness.note}</span>
                          </div>
                        )}

                        {!isV2 && completeness.status !== "COMPLETE" && (
                          <p className="text-[11px] font-medium text-slate-600">
                            Độ đầy đủ dữ liệu: {completeness.note}
                          </p>
                        )}

                        {/* V2 Explainable Sections */}
                        {isV2 ? (
                          <div className="space-y-4">
                            {/* Required Skills */}
                            {(adapted.matchedRequiredSkills.length > 0 || adapted.missingRequiredSkills.length > 0) && (
                              <section aria-label="Kỹ năng bắt buộc" data-testid="match-v2-required-skills" className="grid gap-3 md:grid-cols-2">
                                <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/40 p-3.5">
                                  <h4 className="text-xs font-extrabold text-emerald-900">
                                    Kỹ năng bắt buộc đã khớp ({adapted.matchedRequiredSkills.length})
                                  </h4>
                                  {adapted.matchedRequiredSkills.length > 0 ? (
                                    <ul className="mt-2 flex flex-wrap gap-1.5">
                                      {adapted.matchedRequiredSkills.map((s) => (
                                        <li
                                          key={`req-m-${s.id}`}
                                          className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-white px-2.5 py-0.5 text-xs font-semibold text-emerald-800"
                                        >
                                          <CheckCircle2 className="size-3 shrink-0" aria-hidden="true" />
                                          <span>{s.name}</span>
                                        </li>
                                      ))}
                                    </ul>
                                  ) : (
                                    <p className="mt-1.5 text-xs text-slate-500">Chưa ghi nhận kỹ năng bắt buộc khớp trực tiếp.</p>
                                  )}
                                </div>

                                <div className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-3.5">
                                  <h4 className="text-xs font-extrabold text-amber-900">
                                    Kỹ năng bắt buộc còn thiếu ({adapted.missingRequiredSkills.length})
                                  </h4>
                                  {adapted.missingRequiredSkills.length > 0 ? (
                                    <ul className="mt-2 flex flex-wrap gap-1.5">
                                      {adapted.missingRequiredSkills.map((s) => (
                                        <li
                                          key={`req-x-${s.id}`}
                                          className="rounded-full border border-amber-200 bg-white px-2.5 py-0.5 text-xs font-semibold text-amber-900"
                                        >
                                          {s.name}
                                        </li>
                                      ))}
                                    </ul>
                                  ) : (
                                    <p className="mt-1.5 text-xs text-emerald-800">Bạn đã đáp ứng toàn bộ kỹ năng bắt buộc được trích xuất.</p>
                                  )}
                                </div>
                              </section>
                            )}

                            {/* Preferred Skills (calm tone, distinct from required) */}
                            {(adapted.matchedPreferredSkills.length > 0 || adapted.missingPreferredSkills.length > 0) && (
                              <section aria-label="Kỹ năng ưu tiên" data-testid="match-v2-preferred-skills" className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 space-y-2.5">
                                <h4 className="text-xs font-extrabold text-slate-800">Kỹ năng ưu tiên (điểm cộng, không bắt buộc)</h4>
                                <div className="grid gap-3 md:grid-cols-2">
                                  <div>
                                    <p className="text-[11px] font-bold text-sky-800">Đã có ({adapted.matchedPreferredSkills.length})</p>
                                    {adapted.matchedPreferredSkills.length > 0 ? (
                                      <ul className="mt-1.5 flex flex-wrap gap-1.5">
                                        {adapted.matchedPreferredSkills.map((s) => (
                                          <li
                                            key={`pref-m-${s.id}`}
                                            className="rounded-full border border-sky-200 bg-white px-2.5 py-0.5 text-xs font-semibold text-sky-800"
                                          >
                                            {s.name}
                                          </li>
                                        ))}
                                      </ul>
                                    ) : (
                                      <p className="mt-1 text-xs text-slate-500">Chưa có kỹ năng ưu tiên nào khớp.</p>
                                    )}
                                  </div>
                                  <div>
                                    <p className="text-[11px] font-bold text-slate-600">Nên cân nhắc bổ sung ({adapted.missingPreferredSkills.length})</p>
                                    {adapted.missingPreferredSkills.length > 0 ? (
                                      <ul className="mt-1.5 flex flex-wrap gap-1.5">
                                        {adapted.missingPreferredSkills.map((s) => (
                                          <li
                                            key={`pref-x-${s.id}`}
                                            className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-medium text-slate-700"
                                          >
                                            {s.name}
                                          </li>
                                        ))}
                                      </ul>
                                    ) : (
                                      <p className="mt-1 text-xs text-slate-500">Không còn kỹ năng ưu tiên nào thiếu.</p>
                                    )}
                                  </div>
                                </div>
                              </section>
                            )}

                            {/* Related Skills (reference only, never counted as exact match) */}
                            {adapted.relatedSkills.length > 0 && (
                              <section aria-label="Kỹ năng liên quan" data-testid="match-v2-related-skills" className="rounded-xl border border-indigo-200/70 bg-indigo-50/35 p-3.5 space-y-2">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <h4 className="text-xs font-extrabold text-indigo-950">Kỹ năng liên quan trong CV</h4>
                                  <span className="text-[11px] font-semibold text-indigo-700">
                                    Chỉ mang tính tham khảo · Không cộng điểm khớp chính xác
                                  </span>
                                </div>
                                <ul className="space-y-1.5 text-xs text-slate-700">
                                  {adapted.relatedSkills.map((rel) => (
                                    <li key={rel.missingSkill} className="flex flex-wrap items-center gap-1.5">
                                      <span className="font-bold text-slate-800">{rel.missingSkill}:</span>
                                      <span className="text-slate-600">CV có kỹ năng gần:</span>
                                      {rel.relatedCvSkills.map((cvSk) => (
                                        <span
                                          key={`${rel.missingSkill}-${cvSk}`}
                                          className="rounded-full border border-indigo-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-indigo-800"
                                        >
                                          {cvSk}
                                        </span>
                                      ))}
                                    </li>
                                  ))}
                                </ul>
                              </section>
                            )}

                            {/* Experience Analysis */}
                            {v2Exp && (
                              <section aria-label="Phân tích kinh nghiệm" data-testid="match-v2-experience" className="rounded-xl border border-slate-200/90 bg-slate-50/60 p-3.5 space-y-2">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <h4 className="text-xs font-extrabold text-[#12263F]">Phân tích kinh nghiệm</h4>
                                  <span
                                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                                      v2Exp.tone === "emerald"
                                        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                        : v2Exp.tone === "sky"
                                          ? "border-sky-200 bg-sky-50 text-sky-800"
                                          : v2Exp.tone === "amber"
                                            ? "border-amber-200 bg-amber-50 text-amber-900"
                                            : "border-slate-200 bg-white text-slate-700"
                                    }`}
                                  >
                                    {v2Exp.label}
                                  </span>
                                </div>
                                <div className="grid gap-2 sm:grid-cols-2 text-xs">
                                  <div className="rounded-lg border border-slate-200/70 bg-white px-3 py-2">
                                    <span className="text-slate-500">Kinh nghiệm trích xuất từ CV:</span>{" "}
                                    <strong className="text-[#12263F]">{v2Exp.cvLabel}</strong>
                                  </div>
                                  <div className="rounded-lg border border-slate-200/70 bg-white px-3 py-2">
                                    <span className="text-slate-500">Yêu cầu từ tin tuyển dụng:</span>{" "}
                                    <strong className="text-[#12263F]">{v2Exp.requiredLabel}</strong>
                                  </div>
                                </div>
                                {v2Exp.notes.length > 0 && (
                                  <ul className="list-disc pl-4 space-y-1 text-xs text-slate-600">
                                    {v2Exp.notes.map((n, i) => (
                                      <li key={i}>{n}</li>
                                    ))}
                                  </ul>
                                )}
                              </section>
                            )}

                            {/* Explainability, Limitations & Recommendations */}
                            {(adapted.explanations.length > 0 || adapted.limitations.length > 0 || adapted.recommendations.length > 0) && (
                              <section aria-label="Giải thích và gợi ý cải thiện" data-testid="match-v2-explainability" className="rounded-xl border border-slate-200/80 bg-white p-4 space-y-3">
                                {adapted.explanations.length > 0 && (
                                  <div>
                                    <h4 className="text-xs font-extrabold text-[#12263F]">Vì sao hệ thống đánh giá như vậy</h4>
                                    <ul className="mt-1.5 space-y-1.5 text-xs leading-relaxed text-slate-700">
                                      {adapted.explanations.map((ex, i) => (
                                        <li key={`${ex.code}-${i}`} className="flex items-start gap-2">
                                          <Check className="mt-0.5 size-3.5 shrink-0 text-sky-600" aria-hidden="true" />
                                          <span>{ex.text}</span>
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                )}

                                {adapted.limitations.length > 0 && (
                                  <div className="border-t border-slate-100 pt-2.5">
                                    <h4 className="text-xs font-extrabold text-slate-700">Giới hạn dữ liệu đầu vào</h4>
                                    <ul className="mt-1.5 space-y-1 text-xs text-slate-600">
                                      {adapted.limitations.map((lim, i) => (
                                        <li key={i} className="flex items-start gap-2">
                                          <Info className="mt-0.5 size-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                                          <span>{lim}</span>
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                )}

                                {adapted.recommendations.length > 0 && (
                                  <div className="border-t border-slate-100 pt-2.5">
                                    <h4 className="text-xs font-extrabold text-emerald-900">Gợi ý cải thiện hồ sơ</h4>
                                    <ul className="mt-1.5 space-y-1 text-xs text-slate-700">
                                      {adapted.recommendations.map((rec, i) => (
                                        <li key={i} className="flex items-start gap-2">
                                          <ArrowRight className="mt-0.5 size-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                                          <span>{rec}</span>
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                )}
                              </section>
                            )}

                            {/* Phase 6.0C — Skill Gap & Career Action Plan (zero Gemini calls, zero fabricated claims) */}
                            {(() => {
                              const actionPlan = buildSkillGapActionPlan(adapted, {
                                cvId,
                                jobId,
                                jobSlug: selectedJob?.slug || null,
                              });
                              if (!actionPlan) return null;
                              return (
                                <section
                                  aria-label="Kế hoạch hành động từ khoảng trống kỹ năng"
                                  data-testid="match-v2-action-plan"
                                  className="rounded-xl border border-sky-200/90 bg-sky-50/35 p-4 space-y-3"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                      <h4 className="text-xs font-extrabold text-[#12263F]">
                                        Kế hoạch hành động từ khoảng trống kỹ năng
                                      </h4>
                                      <p className="mt-0.5 text-[11px] text-slate-600">
                                        Phân loại theo mức độ ưu tiên từ kết quả Matching V2 để bạn cải thiện đúng trọng tâm.
                                      </p>
                                    </div>
                                    <span className="rounded-full border border-sky-200 bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#0369A1]">
                                      {actionPlan.actions.length} hạng mục đề xuất
                                    </span>
                                  </div>

                                  <div className="space-y-2.5">
                                    {actionPlan.actions.map((item) => (
                                      <div
                                        key={item.id}
                                        className="rounded-xl border border-slate-200/90 bg-white p-3 space-y-1.5"
                                      >
                                        <span
                                          className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                                            item.priority === "high"
                                              ? "border-amber-200 bg-amber-50 text-amber-900"
                                              : item.priority === "ready"
                                                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                                : item.priority === "info"
                                                  ? "border-slate-200 bg-slate-50 text-slate-700"
                                                  : "border-sky-200 bg-sky-50 text-[#0369A1]"
                                          }`}
                                        >
                                          {item.badge}
                                        </span>
                                        <p className="text-xs font-bold text-[#12263F]">{item.title}</p>
                                        {item.skills?.length > 0 && (
                                          <div className="flex flex-wrap gap-1.5 pt-0.5">
                                            {item.skills.map((sk) => (
                                              <span
                                                key={`${item.id}-${sk}`}
                                                className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700"
                                              >
                                                {sk}
                                              </span>
                                            ))}
                                          </div>
                                        )}
                                        {item.relatedNotes?.length > 0 && (
                                          <ul className="list-disc pl-4 text-[11px] text-indigo-800 space-y-0.5">
                                            {item.relatedNotes.map((note) => (
                                              <li key={note}>{note}</li>
                                            ))}
                                          </ul>
                                        )}
                                        <p className="text-xs leading-relaxed text-slate-600">{item.guidance}</p>
                                      </div>
                                    ))}
                                  </div>

                                  <p className="text-[11px] leading-relaxed text-slate-500">
                                    {actionPlan.disclaimer}
                                  </p>
                                </section>
                              );
                            })()}

                            {/* Improvement Action Links */}
                            <div data-testid="match-v2-actions" className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                              <Link
                                href={cvId ? `/cv-templates/builder?cvId=${encodeURIComponent(String(cvId))}` : "/cv-templates"}
                                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#329DD2] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#2388BC]"
                              >
                                <FilePenLine className="size-3.5" aria-hidden="true" />
                                <span>Cập nhật CV trong CV Builder</span>
                              </Link>
                              <button
                                type="button"
                                onClick={() => selectTab("interview")}
                                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50/70 px-3.5 py-1.5 text-xs font-bold text-[#0369A1] hover:bg-sky-100 cursor-pointer"
                              >
                                <MessagesSquare className="size-3.5" aria-hidden="true" />
                                <span>Luyện phỏng vấn kỹ năng còn thiếu</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => selectTab("cv")}
                                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-[#12263F] hover:border-sky-200 hover:bg-sky-50 cursor-pointer"
                              >
                                <FileText className="size-3.5" aria-hidden="true" />
                                <span>Đánh giá chi tiết CV</span>
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            {/* V1 Matched vs Missing skills preview (preserved 100% unchanged) */}
                            {(matchedSkillNames.length > 0 || missingSkillNames.length > 0) && (
                              <div className="grid gap-3 md:grid-cols-2">
                                {matchedSkillNames.length > 0 && (
                                  <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/40 p-3.5">
                                    <h4 className="text-xs font-extrabold text-emerald-900">Kỹ năng đã khớp</h4>
                                    <ul className="mt-2 flex flex-wrap gap-1.5">
                                      {matchedSkillNames.map((s) => (
                                        <li
                                          key={s.skillId}
                                          className="rounded-full border border-emerald-200 bg-white px-2.5 py-0.5 text-xs font-semibold text-emerald-800"
                                        >
                                          {s.skillName}
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                )}
                                {missingSkillNames.length > 0 && (
                                  <div className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-3.5">
                                    <h4 className="text-xs font-extrabold text-amber-900">Kỹ năng còn thiếu</h4>
                                    <ul className="mt-2 flex flex-wrap gap-1.5">
                                      {missingSkillNames.map((s) => (
                                        <li
                                          key={s.skillId}
                                          className="rounded-full border border-amber-200 bg-white px-2.5 py-0.5 text-xs font-semibold text-amber-900"
                                        >
                                          {s.skillName}
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                )}
                              </div>
                            )}

                            {match.explanation && (
                              <p className="text-xs leading-relaxed text-slate-700">{match.explanation}</p>
                            )}

                            {/* On-demand Skill Gap Analysis + Visual Progress Indicator */}
                            <div className="border-t border-slate-100 pt-3 space-y-3">
                              {!gap ? (
                                <button
                                  type="button"
                                  disabled={loadingGapId === match.id}
                                  onClick={() => handleLoadSkillGap(match.id)}
                                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50/70 px-3.5 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50 cursor-pointer"
                                >
                                  {loadingGapId === match.id ? (
                                    <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                                  ) : (
                                    <Layers className="size-3.5" aria-hidden="true" />
                                  )}
                                  <span>Xem phân tích kỹ năng còn thiếu</span>
                                </button>
                              ) : (
                            (() => {
                              const reqMatched = gap.matchedRequired?.length || 0;
                              const reqMissing = gap.missingRequired?.length || 0;
                              const reqTotal = reqMatched + reqMissing;
                              const reqPct = reqTotal > 0 ? Math.round((reqMatched / reqTotal) * 100) : null;
                              return (
                                <div className="space-y-3 rounded-xl border border-indigo-200/70 bg-indigo-50/30 p-4">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <h4 className="text-xs font-extrabold uppercase tracking-wide text-indigo-900">
                                      Phân tích chi tiết kỹ năng còn thiếu
                                    </h4>
                                    {reqPct !== null && (
                                      <span className="text-xs font-bold text-indigo-800 tabular-nums">
                                        Đáp ứng {reqMatched}/{reqTotal} kỹ năng bắt buộc ({reqPct}%)
                                      </span>
                                    )}
                                  </div>
                                  {reqPct !== null && (
                                    <div className="h-2 w-full overflow-hidden rounded-full bg-indigo-100">
                                      <div
                                        className="h-full rounded-full bg-indigo-600 transition-all duration-500 motion-reduce:transition-none"
                                        style={{ width: `${reqPct}%` }}
                                      />
                                    </div>
                                  )}
                                  <div className="grid gap-3 sm:grid-cols-2 text-xs">
                                    <div>
                                      <p className="font-bold text-emerald-800">Kỹ năng bắt buộc đã có</p>
                                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                                        {gap.matchedRequired?.length ? (
                                          gap.matchedRequired.map((s) => (
                                            <span key={s.id} className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-white px-2.5 py-0.5 font-semibold text-emerald-800">
                                              <CheckCircle2 className="size-3" aria-hidden="true" />
                                              {s.name}
                                            </span>
                                          ))
                                        ) : (
                                          <span className="text-slate-500">Chưa ghi nhận</span>
                                        )}
                                      </div>
                                    </div>
                                    <div>
                                      <p className="font-bold text-amber-900">Kỹ năng bắt buộc cần bổ sung</p>
                                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                                        {gap.missingRequired?.length ? (
                                          gap.missingRequired.map((s) => (
                                            <span key={s.id} className="rounded-full border border-amber-200 bg-white px-2.5 py-0.5 font-semibold text-amber-900">
                                              {s.name}
                                            </span>
                                          ))
                                        ) : (
                                          <span className="text-emerald-700 font-semibold">Đã đáp ứng đủ</span>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                  {(gap.matchedPreferred?.length > 0 || gap.missingPreferred?.length > 0) && (
                                    <div className="grid gap-3 border-t border-indigo-100 pt-2.5 sm:grid-cols-2 text-xs">
                                      <div>
                                        <p className="font-semibold text-slate-600">Kỹ năng ưu tiên đã có</p>
                                        <div className="mt-1 flex flex-wrap gap-1.5">
                                          {gap.matchedPreferred?.length ? (
                                            gap.matchedPreferred.map((s) => (
                                              <span key={s.id} className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700">
                                                {s.name}
                                              </span>
                                            ))
                                          ) : (
                                            <span className="text-slate-400">Chưa có</span>
                                          )}
                                        </div>
                                      </div>
                                      <div>
                                        <p className="font-semibold text-slate-600">Kỹ năng ưu tiên nên học thêm</p>
                                        <div className="mt-1 flex flex-wrap gap-1.5">
                                          {gap.missingPreferred?.length ? (
                                            gap.missingPreferred.map((s) => (
                                              <span key={s.id} className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700">
                                                {s.name}
                                              </span>
                                            ))
                                          ) : (
                                            <span className="text-slate-400">Không có</span>
                                          )}
                                        </div>
                                      </div>
                                    </div>
                                  )}
                                  {typeof gap.experienceGapMonths === "number" && gap.experienceGapMonths > 0 && (
                                    <p className="text-xs text-slate-700">
                                      Khoảng cách kinh nghiệm so với yêu cầu tối thiểu:{" "}
                                      <strong>{gap.experienceGapMonths} tháng</strong>.
                                    </p>
                                  )}
                                  {gap.guidance && (
                                    <p className="text-xs leading-relaxed text-slate-700">{gap.guidance}</p>
                                  )}
                                </div>
                              );
                            })()
                          )}

                          {/* Section E: Next Actions Bar (never auto-applies) */}
                          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                            {currentCv && (
                              <Link
                                href={`/cv-templates/builder?cvId=${currentCv.id}`}
                                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 font-bold text-slate-700 hover:border-sky-200 hover:text-[#0284C7]"
                              >
                                <FilePenLine className="size-3.5" aria-hidden="true" />
                                <span>Chỉnh sửa CV</span>
                              </Link>
                            )}
                            {jobRef?.slug && (
                              <Link
                                href={`/jobs/${jobRef.slug}/apply`}
                                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[#12263F] px-3.5 py-1 font-bold text-white hover:bg-slate-800"
                              >
                                <Send className="size-3.5" aria-hidden="true" />
                                <span>Chuyển tới ứng tuyển</span>
                              </Link>
                            )}
                            {match.computedAt && (
                              <span className="ml-auto text-[11px] text-slate-400">
                                Phân tích lúc {formatDate(match.computedAt)}
                              </span>
                            )}
                          </div>
                        </div>
                          </>
                        )}

                        <p className="text-[11px] text-slate-500">
                          Điểm phù hợp được tính theo quy tắc đối chiếu từ khóa kỹ năng và kinh nghiệm; đây là chỉ số tham khảo, không phải quyết định tuyển dụng.
                        </p>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* ================= INTERVIEW PRACTICE TAB (LAZY-LOADED) ================= */}
          {tab === "interview" && (
            <AiInterviewRoom
              LiveInterviewComponent={LiveInterview}
              session={session}
              accessToken={accessToken}
              cvId={cvId}
              currentCv={currentCv}
              jobId={jobId}
              currentJob={currentJob}
              jobs={workspace.jobs}
              onSelectJob={selectJob}
              consent={workspace.consent}
              allowance={allowance}
              allowanceFailed={allowanceFailed}
              onUsageChange={refreshAllowance}
              onError={setErrorInfo}
              onBackToOverview={() => selectTab("overview")}
            />
          )}
        </>
      )}
    </div>
  );
}
