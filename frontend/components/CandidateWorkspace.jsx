"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Award,
  BriefcaseBusiness,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  Clock,
  Download,
  Eye,
  FileText,
  History,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { apiRequest } from "@/lib/apiClient";
import { detectUnreplacedPlaceholders } from "@/lib/cv-quality-engine";
import {
  buildPublicApplicationTimeline,
  canWithdrawApplication,
  getCompanyMonogram,
  getMonogramTone,
  normalizeApplicationHistoryItem,
  resolveApplicationCvSnapshot,
  resolveCandidatePublicStatus,
} from "@/lib/candidate-workspace";
import { APP_STATUS, formatDate, formatDateTime } from "@/lib/format";
import { toast, useStore } from "@/lib/store";
import CandidatePage, { CandidateState } from "./CandidatePage";

const STATUS_BADGE_CLASS = {
  neutral: "border-slate-200 bg-slate-100 text-slate-700",
  primary: "border-sky-200 bg-sky-50 text-[#1A73A8]",
  warning: "border-amber-200 bg-amber-50 text-amber-800",
  success: "border-emerald-200 bg-emerald-50 text-emerald-700",
  danger: "border-red-200 bg-red-50 text-red-700",
};

export default function CandidateWorkspace() {
  const params = useSearchParams();
  const templateId = params.get("template");
  const section = params.get("section");
  const deepAppId = params.get("app");
  const session = useStore((s) => s.session);
  const ready = useStore((s) => s.ready);
  const isCandidate = session?.role === "CANDIDATE";

  return (
    <CandidatePage
      title={section === "cv" ? "CV của tôi" : "Đơn ứng tuyển & CV"}
      current={section === "cv" ? "/my-jobs?section=cv" : "/my-jobs"}
      name={isCandidate ? session.fullName : undefined}
      description={!isCandidate ? "Theo dõi tiến độ hồ sơ ứng tuyển và quản lý danh sách CV của bạn." : undefined}
      navigation={isCandidate}
      actions={
        isCandidate ? (
          <Link
            href="/cv-templates/lap-trinh-vien"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#329DD2] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#2388BC]"
          >
            <FileText size={14} aria-hidden="true" />
            Tạo CV từ mẫu
          </Link>
        ) : null
      }
    >
      {!ready && <WorkspaceSkeleton />}
      {ready && !session && (
        <CandidateState
          icon={BriefcaseBusiness}
          title="Quản lý CV và đơn ứng tuyển"
          detail="Đăng nhập để tải CV lên, theo dõi trạng thái hồ sơ đã gửi và xem lịch sử cập nhật."
          href={"/login?next=" + encodeURIComponent("/my-jobs" + (params.size ? "?" + params : ""))}
          action="Đăng nhập"
        />
      )}
      {ready && session && !isCandidate && (
        <CandidateState
          icon={BriefcaseBusiness}
          title="Khu vực dành cho ứng viên"
          detail="Tài khoản hiện tại không phải vai trò Ứng viên. Vui lòng chuyển sang cổng phù hợp."
          href="/"
          action="Về trang chủ"
        />
      )}
      {ready && isCandidate && (
        <Workspace
          key={`${session.id}:${templateId || ""}`}
          session={session}
          templateId={templateId}
          section={section}
          deepAppId={deepAppId}
        />
      )}
    </CandidatePage>
  );
}

function Workspace({ session, templateId, section, deepAppId }) {
  const { accessToken } = session;
  const initialTab = section === "cv" || Boolean(templateId) ? "cv" : "applications";
  const [activeTab, setActiveTab] = useState(initialTab);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [cvPage, setCvPage] = useState(0);
  const [appPage, setAppPage] = useState(0);
  const [busyAction, setBusyAction] = useState(false);

  // Filters on current page of applications
  const [appSearch, setAppSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Application Detail & History Drawer
  const [drawer, setDrawer] = useState({ open: false, app: null, items: [], loading: false, error: "" });

  // Withdraw Application Confirmation Modal
  const [withdrawTarget, setWithdrawTarget] = useState(null);
  const [withdrawing, setWithdrawing] = useState(false);

  // Delete CV Confirmation Modal
  const [deleteCvTarget, setDeleteCvTarget] = useState(null);
  const [deletingCv, setDeletingCv] = useState(false);

  // PDF Preview Modal (safe blob URL with guaranteed revokeObjectURL cleanup)
  const [pdfPreview, setPdfPreview] = useState({ open: false, title: "", url: "", loading: false });
  const pdfUrlRef = useRef("");

  const reloadAll = useCallback(
    async (nextCvPage = cvPage, nextAppPage = appPage) => {
      setLoading(true);
      setLoadError("");
      try {
        const options = { session: { accessToken } };
        const [cvs, applications, profile, templates, skills] = await Promise.all([
          apiRequest(`/api/cvs?page=${nextCvPage}&size=20`, options),
          apiRequest(`/api/candidates/me/applications?page=${nextAppPage}&size=20`, options),
          apiRequest("/api/candidates/me", options),
          apiRequest("/api/cv-templates", options),
          apiRequest("/api/skills"),
        ]);
        setData({
          cvs: Array.isArray(cvs?.content) ? cvs.content : [],
          cvsTotal: Number(cvs?.totalElements ?? cvs?.content?.length ?? 0),
          cvsTotalPages: Math.max(1, Number(cvs?.totalPages ?? 1)),
          applications: Array.isArray(applications?.content) ? applications.content : [],
          appsTotal: Number(applications?.totalElements ?? applications?.content?.length ?? 0),
          appsTotalPages: Math.max(1, Number(applications?.totalPages ?? 1)),
          profile: profile || {},
          templates: Array.isArray(templates) ? templates : [],
          skills: Array.isArray(skills) ? skills : [],
        });
      } catch (err) {
        setLoadError(err.message || "Không thể tải dữ liệu hồ sơ và đơn ứng tuyển.");
      } finally {
        setLoading(false);
      }
    },
    [accessToken, cvPage, appPage]
  );

  useEffect(() => {
    const controller = new AbortController();
    const options = { session: { accessToken }, signal: controller.signal };
    Promise.all([
      apiRequest(`/api/cvs?page=${cvPage}&size=20`, options),
      apiRequest(`/api/candidates/me/applications?page=${appPage}&size=20`, options),
      apiRequest("/api/candidates/me", options),
      apiRequest("/api/cv-templates", options),
      apiRequest("/api/skills", { signal: controller.signal }),
    ])
      .then(([cvs, applications, profile, templates, skills]) => {
        if (controller.signal.aborted) return;
        setData({
          cvs: Array.isArray(cvs?.content) ? cvs.content : [],
          cvsTotal: Number(cvs?.totalElements ?? cvs?.content?.length ?? 0),
          cvsTotalPages: Math.max(1, Number(cvs?.totalPages ?? 1)),
          applications: Array.isArray(applications?.content) ? applications.content : [],
          appsTotal: Number(applications?.totalElements ?? applications?.content?.length ?? 0),
          appsTotalPages: Math.max(1, Number(applications?.totalPages ?? 1)),
          profile: profile || {},
          templates: Array.isArray(templates) ? templates : [],
          skills: Array.isArray(skills) ? skills : [],
        });
        setLoadError("");
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setLoadError(err.message || "Không thể tải dữ liệu hồ sơ và đơn ứng tuyển.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [accessToken, cvPage, appPage]);

  // Cleanup PDF preview URL on unmount
  useEffect(() => {
    return () => {
      if (pdfUrlRef.current) {
        URL.revokeObjectURL(pdfUrlRef.current);
        pdfUrlRef.current = "";
      }
    };
  }, []);

  const closePdfPreview = useCallback(() => {
    if (pdfUrlRef.current) {
      URL.revokeObjectURL(pdfUrlRef.current);
      pdfUrlRef.current = "";
    }
    setPdfPreview({ open: false, title: "", url: "", loading: false });
  }, []);

  // Keyboard Escape handler for Drawer & Modals
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== "Escape") return;
      if (pdfPreview.open) closePdfPreview();
      else if (withdrawTarget && !withdrawing) setWithdrawTarget(null);
      else if (deleteCvTarget && !deletingCv) setDeleteCvTarget(null);
      else if (drawer.open) setDrawer((prev) => ({ ...prev, open: false }));
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pdfPreview.open, closePdfPreview, withdrawTarget, withdrawing, deleteCvTarget, deletingCv, drawer.open]);

  const openPdfPreview = async (cv) => {
    setPdfPreview({ open: true, title: cv.title || `CV #${cv.id}`, url: "", loading: true });
    try {
      const response = await fetch(`/api/cvs/${cv.id}/pdf`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!response.ok) throw new Error("Không thể tải bản xem trước PDF của CV.");
      const blob = await response.blob();
      if (pdfUrlRef.current) URL.revokeObjectURL(pdfUrlRef.current);
      const url = URL.createObjectURL(blob);
      pdfUrlRef.current = url;
      setPdfPreview({ open: true, title: cv.title || `CV #${cv.id}`, url, loading: false });
    } catch (err) {
      closePdfPreview();
      toast(err.message || "Không thể xem trước CV.", "danger");
    }
  };

  const [placeholderDownloadConfirm, setPlaceholderDownloadConfirm] = useState(null);

  const executeDownloadCv = async (cv) => {
    try {
      const response = await fetch(`/api/cvs/${cv.id}/pdf`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!response.ok) throw new Error("Không tải được tệp PDF của CV.");
      const url = URL.createObjectURL(await response.blob());
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${cv.title || "cv"}.pdf`;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      toast(err.message || "Không tải được CV.", "danger");
    }
  };

  const downloadCv = async (cv) => {
    const placeholders = detectUnreplacedPlaceholders(cv?.structuredContent || cv?.content || null);
    if (placeholders.length > 0) {
      setPlaceholderDownloadConfirm({ cv, placeholders });
      return;
    }
    await executeDownloadCv(cv);
  };

  const openApplicationDrawer = useCallback(
    async (appItem) => {
      setDrawer({ open: true, app: appItem, items: [], loading: true, error: "" });
      try {
        const res = await apiRequest(`/api/candidates/me/applications/${appItem.id}/history?page=0&size=20`, {
          session: { accessToken },
        });
        const raw = Array.isArray(res?.content) ? res.content : [];
        const normalized = raw.map(normalizeApplicationHistoryItem).filter(Boolean);
        setDrawer({ open: true, app: appItem, items: normalized, loading: false, error: "" });
      } catch (err) {
        setDrawer({
          open: true,
          app: appItem,
          items: [],
          loading: false,
          error: err.message || "Không thể tải lịch sử xử lý đơn ứng tuyển.",
        });
      }
    },
    [accessToken]
  );

  const deepAppOpenedRef = useRef("");
  useEffect(() => {
    if (!deepAppId || !data?.applications?.length) return undefined;
    if (deepAppOpenedRef.current === String(deepAppId)) return undefined;
    const match = data.applications.find((a) => String(a.id) === String(deepAppId));
    if (!match) return undefined;
    deepAppOpenedRef.current = String(deepAppId);
    const timer = setTimeout(() => {
      setActiveTab("applications");
      openApplicationDrawer(match);
    }, 0);
    return () => clearTimeout(timer);
  }, [deepAppId, data?.applications, openApplicationDrawer]);

  const confirmWithdraw = async () => {
    if (!withdrawTarget || withdrawing) return;
    setWithdrawing(true);
    try {
      await apiRequest(`/api/applications/${withdrawTarget.id}/withdraw`, {
        session,
        method: "PATCH",
      });
      toast(`Đã rút đơn ứng tuyển "${withdrawTarget.jobTitle}".`, "success");
      setWithdrawTarget(null);
      if (drawer.open && drawer.app?.id === withdrawTarget.id) {
        setDrawer((prev) => ({
          ...prev,
          app: prev.app ? { ...prev.app, status: "WITHDRAWN" } : prev.app,
        }));
      }
      await reloadAll(cvPage, appPage);
    } catch (err) {
      toast(err.message || "Không thể rút đơn ứng tuyển (trạng thái có thể đã thay đổi).", "danger");
    } finally {
      setWithdrawing(false);
    }
  };

  const confirmDeleteCv = async () => {
    if (!deleteCvTarget || deletingCv) return;
    setDeletingCv(true);
    try {
      await apiRequest(`/api/cvs/${deleteCvTarget.id}`, {
        session,
        method: "DELETE",
      });
      toast(`Đã xóa CV "${deleteCvTarget.title}".`, "success");
      setDeleteCvTarget(null);
      const nextPage = data?.cvs?.length === 1 && cvPage > 0 ? cvPage - 1 : cvPage;
      if (nextPage !== cvPage) setCvPage(nextPage);
      else await reloadAll(cvPage, appPage);
    } catch (err) {
      toast(err.message || "Không thể xóa CV.", "danger");
    } finally {
      setDeletingCv(false);
    }
  };

  const mutateAndReload = async (path, method, body, successMessage) => {
    if (busyAction) return false;
    setBusyAction(true);
    try {
      await apiRequest(path, { session, method, body });
      toast(successMessage, "success");
      await reloadAll(cvPage, appPage);
      return true;
    } catch (err) {
      toast(err.message || "Thao tác không thành công.", "danger");
      return false;
    } finally {
      setBusyAction(false);
    }
  };

  const filteredApplications = useMemo(() => {
    const list = data?.applications || [];
    const q = appSearch.trim().toLowerCase();
    return list.filter((item) => {
      if (statusFilter !== "ALL" && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (item.jobTitle || "").toLowerCase().includes(q) ||
        (item.companyName || "").toLowerCase().includes(q)
      );
    });
  }, [data?.applications, appSearch, statusFilter]);

  if (loading && !data) return <WorkspaceSkeleton />;

  if (loadError && !data) {
    return (
      <section role="alert" className="rounded-2xl border border-red-200 bg-white p-6 shadow-xs">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 size-5 shrink-0 text-red-600" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold text-[#12263F]">Không thể tải dữ liệu hồ sơ</h2>
            <p className="mt-1 text-sm text-slate-600">{loadError}</p>
            <button
              type="button"
              onClick={() => reloadAll(cvPage, appPage)}
              className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#329DD2] px-4 py-2 text-xs font-bold text-white hover:bg-[#2388BC] cursor-pointer"
            >
              <RefreshCw size={14} aria-hidden="true" />
              Thử lại
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Compact Overview Strip — strictly backed by real server totals */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => setActiveTab("applications")}
          className={`flex items-center justify-between rounded-2xl border p-4 text-left transition-[border-color,box-shadow] cursor-pointer ${
            activeTab === "applications"
              ? "border-[#329DD2] bg-white shadow-xs ring-1 ring-[#329DD2]/20"
              : "border-slate-200/90 bg-white hover:border-slate-300"
          }`}
        >
          <div>
            <p className="text-xs font-semibold text-slate-500">Đơn đã ứng tuyển</p>
            <p className="mt-1 text-2xl font-extrabold text-[#12263F]">{data.appsTotal}</p>
          </div>
          <span className="flex size-10 items-center justify-center rounded-xl bg-sky-50 text-[#329DD2]">
            <BriefcaseBusiness size={20} aria-hidden="true" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("cv")}
          className={`flex items-center justify-between rounded-2xl border p-4 text-left transition-[border-color,box-shadow] cursor-pointer ${
            activeTab === "cv"
              ? "border-[#329DD2] bg-white shadow-xs ring-1 ring-[#329DD2]/20"
              : "border-slate-200/90 bg-white hover:border-slate-300"
          }`}
        >
          <div>
            <p className="text-xs font-semibold text-slate-500">CV trong tài khoản</p>
            <p className="mt-1 text-2xl font-extrabold text-[#12263F]">{data.cvsTotal}</p>
          </div>
          <span className="flex size-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <FileText size={20} aria-hidden="true" />
          </span>
        </button>

        <Link
          href="/profile#privacy"
          className="flex items-center justify-between rounded-2xl border border-slate-200/90 bg-white p-4 transition-[border-color,box-shadow] hover:border-sky-200 hover:shadow-xs"
        >
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-500">Tìm kiếm hồ sơ ẩn danh</p>
            <p className="mt-1 truncate text-sm font-extrabold text-[#12263F]">
              {data.profile?.consentRecruiterDiscovery ? "Đang cho phép NTD tìm" : "Đang tắt tìm kiếm"}
            </p>
            <p className="mt-0.5 truncate text-[11px] text-slate-500">
              Trạng thái tìm việc: {data.profile?.openToWork ? "Đang mở" : "Chưa bật"}
            </p>
          </div>
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <ShieldCheck size={20} aria-hidden="true" />
          </span>
        </Link>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Phân mục ứng tuyển và CV"
        className="flex items-center gap-2 border-b border-slate-200"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "applications"}
          onClick={() => setActiveTab("applications")}
          className={`inline-flex min-h-[44px] items-center gap-2 border-b-2 px-4 text-sm font-bold transition-colors cursor-pointer ${
            activeTab === "applications"
              ? "border-[#329DD2] text-[#12263F]"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <BriefcaseBusiness size={16} aria-hidden="true" />
          Đơn ứng tuyển
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">
            {data.appsTotal}
          </span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "cv"}
          onClick={() => setActiveTab("cv")}
          className={`inline-flex min-h-[44px] items-center gap-2 border-b-2 px-4 text-sm font-bold transition-colors cursor-pointer ${
            activeTab === "cv"
              ? "border-[#329DD2] text-[#12263F]"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <FileText size={16} aria-hidden="true" />
          Quản lý CV
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">
            {data.cvsTotal}
          </span>
        </button>
      </div>

      {/* TAB 1: APPLICATIONS */}
      {activeTab === "applications" && (
        <section id="applications" className="tvn-fade-up space-y-4">
          {data.appsTotal === 0 ? (
            <CandidateState
              icon={BriefcaseBusiness}
              title="Bạn chưa nộp đơn ứng tuyển nào"
              detail="Khám phá các vị trí đang tuyển và gửi CV phù hợp để bắt đầu hành trình mới."
              href="/jobs"
              action="Tìm việc làm ngay"
            />
          ) : (
            <>
              {/* Filter bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs">
                <div className="relative flex-1 min-w-[200px]">
                  <Search
                    size={15}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={appSearch}
                    onChange={(e) => setAppSearch(e.target.value)}
                    placeholder="Tìm theo vị trí hoặc tên công ty…"
                    aria-label="Tìm trong đơn ứng tuyển"
                    className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-3 text-xs font-medium text-slate-900 outline-none focus:border-[#329DD2] focus:bg-white"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  aria-label="Lọc theo trạng thái đơn"
                  className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 outline-none focus:border-[#329DD2]"
                >
                  <option value="ALL">Tất cả trạng thái</option>
                  {Object.entries(APP_STATUS).map(([code, meta]) => (
                    <option key={code} value={code}>
                      {meta.label}
                    </option>
                  ))}
                </select>
              </div>

              {filteredApplications.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
                  <p className="text-sm font-semibold text-slate-700">
                    Không có đơn ứng tuyển nào khớp với bộ lọc trên trang hiện tại.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setAppSearch("");
                      setStatusFilter("ALL");
                    }}
                    className="mt-2.5 text-xs font-bold text-[#329DD2] hover:underline cursor-pointer"
                  >
                    Đặt lại bộ lọc
                  </button>
                </div>
              ) : (
                <ul className="space-y-3">
                  {filteredApplications.map((item) => {
                    const pub = resolveCandidatePublicStatus(item);
                    const cvSnapshot = resolveApplicationCvSnapshot(item);
                    const badgeClass = STATUS_BADGE_CLASS[pub.tone] || STATUS_BADGE_CLASS.neutral;
                    const withdrawable = canWithdrawApplication(item.status);
                    return (
                      <li
                        key={item.id}
                        className="flex flex-col gap-4 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs transition-[border-color,box-shadow] duration-150 hover:border-sky-200 hover:shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-5"
                      >
                        <div className="flex min-w-0 items-start gap-3.5">
                          <div
                            className={`flex size-11 shrink-0 items-center justify-center rounded-xl border text-xs font-extrabold ${getMonogramTone(item.companyName)}`}
                            aria-hidden="true"
                          >
                            {getCompanyMonogram(item.companyName)}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-base font-extrabold leading-snug text-[#12263F] [overflow-wrap:anywhere]">
                                {item.jobSlug ? (
                                  <Link href={`/jobs/${item.jobSlug}`} className="hover:text-[#329DD2] transition-colors">
                                    {item.jobTitle}
                                  </Link>
                                ) : (
                                  item.jobTitle
                                )}
                              </h3>
                              <span
                                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badgeClass}`}
                              >
                                {pub.label}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs font-semibold text-slate-600 [overflow-wrap:anywhere]">
                              {item.companyName || "Doanh nghiệp tuyển dụng"}
                            </p>
                            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                              {item.appliedAt && (
                                <span className="inline-flex items-center gap-1">
                                  <Clock size={12} className="text-slate-500" aria-hidden="true" />
                                  Nộp lúc {formatDateTime(item.appliedAt)}
                                </span>
                              )}
                              {cvSnapshot.hasSnapshot ? (
                                <span className="inline-flex flex-wrap items-center gap-1.5">
                                  <FileText size={12} className="shrink-0 text-slate-500" aria-hidden="true" />
                                  <span className="font-medium text-slate-700 [overflow-wrap:anywhere]">
                                    {cvSnapshot.title}
                                  </span>
                                  {cvSnapshot.version != null && (
                                    <span className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-semibold text-slate-700">
                                      v{cvSnapshot.version}
                                    </span>
                                  )}
                                  {cvSnapshot.snapshotAt && cvSnapshot.snapshotAt !== item.appliedAt && (
                                    <span className="text-[11px] text-slate-500">
                                      · Lưu lúc {formatDateTime(cvSnapshot.snapshotAt)}
                                    </span>
                                  )}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-slate-500">
                                  <FileText size={12} className="shrink-0 text-slate-400" aria-hidden="true" />
                                  {cvSnapshot.unavailableMessage}
                                </span>
                              )}
                            </div>
                            {/* Compact stage indicator derived strictly from publicStatus (zero extra API calls) */}
                            {!pub.isTerminalNegative && (
                              <div className="mt-2.5 flex items-center gap-1.5" aria-label={`Tiến độ hiện tại: ${pub.label}`}>
                                {[
                                  { key: "APPLIED", label: "Đã nộp" },
                                  { key: "SCREENING", label: "Xem xét" },
                                  { key: "INTERVIEWING", label: "Phỏng vấn" },
                                  { key: "OFFERED", label: "Đề nghị" },
                                  { key: "HIRED", label: "Đã tuyển" },
                                ].map((st, idx) => {
                                  const stepOrder = { APPLIED: 0, PENDING: 0, SCREENING: 1, IN_REVIEW: 1, REVIEWED: 1, INTERVIEWING: 2, OFFER_WITHDRAWN: 2, OFFERED: 3, OFFER_ACTIVE: 3, OFFER_ACCEPTED: 3, OFFER_DECLINED: 3, HIRED: 4 };
                                  const curIdx = stepOrder[pub.code] ?? 0;
                                  const isCur = idx === curIdx;
                                  const isPast = idx < curIdx;
                                  return (
                                    <span key={st.key} className="inline-flex items-center gap-1">
                                      <span
                                        className={`size-2 rounded-full ${
                                          isCur ? "bg-[#329DD2] ring-2 ring-sky-200" : isPast ? "bg-emerald-500" : "bg-slate-200"
                                        }`}
                                        title={st.label}
                                      />
                                      {idx < 4 && <span className={`h-0.5 w-3 rounded-full ${isPast ? "bg-emerald-300" : "bg-slate-200"}`} />}
                                    </span>
                                  );
                                })}
                                <span className="ml-1 text-xs font-medium text-slate-600">{pub.label}</span>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openApplicationDrawer(item)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-[#12263F] transition-colors hover:bg-slate-50 cursor-pointer"
                          >
                            <History size={14} aria-hidden="true" />
                            Chi tiết & Lịch sử
                          </button>
                          <Link
                            href={`/ai-studio?job=${item.jobId}&cv=${item.cvId}&tool=interview#interview`}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-violet-200 bg-violet-50/70 px-3.5 py-1.5 text-xs font-bold text-violet-700 transition-colors hover:bg-violet-100/70"
                          >
                            <Sparkles size={13} aria-hidden="true" />
                            Luyện phỏng vấn
                          </Link>
                          <Link
                            href={`/my-jobs/interviews?applicationId=${item.id}`}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50/70 px-3 py-1.5 text-xs font-bold text-[#0369A1] transition-colors hover:bg-sky-100/80"
                          >
                            <CalendarClock size={13} aria-hidden="true" />
                            Lịch phỏng vấn
                          </Link>
                          {(item.publicOfferStatus || statusInfo.code === "OFFER_SENT" || statusInfo.code === "OFFER_ACCEPTED" || statusInfo.code === "HIRED") && (
                            <Link
                              href={`/my-jobs/offers?applicationId=${item.id}`}
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-xs font-bold text-emerald-700 transition-colors hover:bg-emerald-100/80"
                            >
                              <Award size={13} aria-hidden="true" />
                              Thư mời
                            </Link>
                          )}
                          {withdrawable && (
                            <button
                              type="button"
                              onClick={() => setWithdrawTarget(item)}
                              className="inline-flex min-h-[36px] items-center rounded-full px-3 py-1.5 text-xs font-semibold text-slate-500 transition-colors hover:bg-red-50 hover:text-red-700 cursor-pointer"
                            >
                              Rút đơn
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              {/* Server Pagination */}
              {data.appsTotalPages > 1 && (
                <nav
                  aria-label="Phân trang đơn ứng tuyển"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white px-4 py-3 text-xs text-slate-600"
                >
                  <span>
                    Trang <strong className="text-[#12263F]">{appPage + 1}</strong> / {data.appsTotalPages} ({data.appsTotal} đơn)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={loading || appPage <= 0}
                      onClick={() => setAppPage((p) => Math.max(0, p - 1))}
                      className="min-h-[36px] rounded-full border border-slate-200 px-3.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45 cursor-pointer"
                    >
                      Trang trước
                    </button>
                    <button
                      type="button"
                      disabled={loading || appPage + 1 >= data.appsTotalPages}
                      onClick={() => setAppPage((p) => p + 1)}
                      className="min-h-[36px] rounded-full border border-slate-200 px-3.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45 cursor-pointer"
                    >
                      Trang sau
                    </button>
                  </div>
                </nav>
              )}
            </>
          )}
        </section>
      )}

      {/* TAB 2: CV MANAGEMENT (List, Upload, Preview, Download, Set Primary, Delete — CV Builder untouched) */}
      {activeTab === "cv" && (
        <section id="cv" className="tvn-fade-up space-y-5">
          {/* Existing CV List */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-extrabold text-[#12263F]">Danh sách CV của tôi</h2>
                <p className="text-xs text-slate-500">
                  Quản lý CV tải lên và CV tạo từ hệ thống. Đặt 1 CV chính để ứng tuyển nhanh hơn.
                </p>
              </div>
              <Link
                href="/cv-templates/lap-trinh-vien"
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-3.5 py-1.5 text-xs font-bold text-[#1A73A8] hover:bg-sky-100/80"
              >
                Tạo CV từ mẫu
                <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </div>

            {data.cvs.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm font-semibold text-slate-700">Bạn chưa có CV nào trong tài khoản.</p>
                <p className="mt-1 text-xs text-slate-500">Tải lên tệp PDF ở bên dưới hoặc tạo CV mới từ thư viện mẫu.</p>
              </div>
            ) : (
              <ul className="mt-4 space-y-3">
                {data.cvs.map((cv) => (
                  <li
                    key={cv.id}
                    className={`flex flex-col gap-3 rounded-xl border p-4 transition-[border-color,background-color] sm:flex-row sm:items-center sm:justify-between ${
                      cv.isPrimary ? "border-sky-200 bg-sky-50/30" : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <span
                        className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${
                          cv.isPrimary ? "bg-[#329DD2] text-white" : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        <FileText size={18} aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-extrabold text-[#12263F] [overflow-wrap:anywhere]">{cv.title}</h3>
                          {cv.isPrimary && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200/80">
                              <CheckCircle2 size={11} aria-hidden="true" />
                              CV chính
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          Phiên bản {cv.version || 1}
                          {cv.updatedAt || cv.createdAt ? ` · Cập nhật ${formatDate(cv.updatedAt || cv.createdAt)}` : ""}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      <Link
                        href={`/cv-templates/builder?cvId=${cv.id}`}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-[#12263F] hover:bg-slate-50"
                      >
                        Chỉnh sửa
                      </Link>
                      <button
                        type="button"
                        onClick={() => openPdfPreview(cv)}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <Eye size={13} aria-hidden="true" />
                        Xem PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadCv(cv)}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <Download size={13} aria-hidden="true" />
                        Tải về
                      </button>
                      {!cv.isPrimary && (
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() =>
                            mutateAndReload(`/api/cvs/${cv.id}/primary`, "PATCH", undefined, "Đã đặt làm CV chính.")
                          }
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-bold text-[#1A73A8] hover:bg-sky-100/80 disabled:opacity-50 cursor-pointer"
                        >
                          <Star size={13} aria-hidden="true" />
                          Đặt chính
                        </button>
                      )}
                      <Link
                        href={`/ai-studio?cv=${cv.id}&tool=analysis#analysis`}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-violet-200 bg-violet-50/70 px-3 py-1.5 text-xs font-bold text-violet-700 hover:bg-violet-100/70"
                      >
                        <Sparkles size={13} aria-hidden="true" />
                        Phân tích AI
                      </Link>
                      <button
                        type="button"
                        onClick={() => setDeleteCvTarget(cv)}
                        aria-label={`Xóa CV ${cv.title}`}
                        className="inline-flex min-h-[36px] items-center justify-center rounded-full border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 size={13} aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {data.cvsTotalPages > 1 && (
              <nav
                aria-label="Phân trang danh sách CV"
                className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs text-slate-600"
              >
                <span>
                  Trang <strong className="text-[#12263F]">{cvPage + 1}</strong> / {data.cvsTotalPages} ({data.cvsTotal} CV)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={loading || cvPage <= 0}
                    onClick={() => setCvPage((p) => Math.max(0, p - 1))}
                    className="min-h-[36px] rounded-full border border-slate-200 px-3.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45 cursor-pointer"
                  >
                    Trang trước
                  </button>
                  <button
                    type="button"
                    disabled={loading || cvPage + 1 >= data.cvsTotalPages}
                    onClick={() => setCvPage((p) => p + 1)}
                    className="min-h-[36px] rounded-full border border-slate-200 px-3.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45 cursor-pointer"
                  >
                    Trang sau
                  </button>
                </div>
              </nav>
            )}
          </div>

          {/* Upload PDF Card */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
            <h3 className="text-sm font-extrabold text-[#12263F]">Tải lên CV định dạng PDF</h3>
            <p className="mt-0.5 text-xs text-slate-500">Hỗ trợ tệp .pdf. CV tải lên có thể chọn ngay khi ứng tuyển.</p>
            <form
              className="mt-4 grid grid-cols-1 items-end gap-3 sm:grid-cols-12"
              onSubmit={async (event) => {
                event.preventDefault();
                const form = event.currentTarget;
                const ok = await mutateAndReload("/api/cvs/upload", "POST", new FormData(form), "Đã tải CV lên thành công.");
                if (ok) form.reset();
              }}
            >
              <label className="grid gap-1.5 text-xs font-bold text-slate-700 sm:col-span-5">
                <span>Tên CV <span className="text-red-500">*</span></span>
                <input
                  name="title"
                  required
                  maxLength={200}
                  placeholder="VD: CV Frontend Developer 2026"
                  className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-900 outline-none focus:border-[#329DD2] focus:ring-2 focus:ring-[#329DD2]/20"
                />
              </label>
              <label className="grid gap-1.5 text-xs font-bold text-slate-700 sm:col-span-5">
                <span>Tệp PDF <span className="text-red-500">*</span></span>
                <input
                  name="file"
                  type="file"
                  required
                  accept="application/pdf,.pdf"
                  className="min-h-[42px] rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs text-slate-700 file:mr-2.5 file:rounded-lg file:border-0 file:bg-sky-100 file:px-2.5 file:py-1 file:text-xs file:font-bold file:text-[#1A73A8]"
                />
              </label>
              <button
                type="submit"
                disabled={busyAction}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#329DD2] px-4 text-xs font-bold text-white transition-colors hover:bg-[#2388BC] disabled:opacity-50 sm:col-span-2 cursor-pointer"
              >
                <Upload size={14} aria-hidden="true" />
                Tải lên
              </button>
            </form>
          </div>

          {/* Keep existing inline CV quick-create disclosure (CV Builder redesign is deferred to FE4.4) */}
          <details
            className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs"
            open={Boolean(templateId) || undefined}
          >
            <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-extrabold text-[#12263F]">
              <span>Tạo nhanh CV trực tuyến (bản cơ bản)</span>
              <ChevronDown size={18} className="text-slate-400" aria-hidden="true" />
            </summary>
            <form
              className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2"
              onSubmit={async (event) => {
                event.preventDefault();
                const form = event.currentTarget;
                const fields = new FormData(form);
                const ok = await mutateAndReload(
                  "/api/cvs",
                  "POST",
                  {
                    title: fields.get("title"),
                    templateId: Number(fields.get("templateId")) || null,
                    structuredContent: {
                      fullName: session.fullName,
                      email: session.email,
                      summary: fields.get("summary"),
                    },
                    skills: fields.getAll("skillIds").map((id) => ({
                      skillId: Number(id),
                      proficiency: "BEGINNER",
                      years: 0,
                    })),
                    totalExperienceMonths: Number(fields.get("experience")),
                    projectCount: 0,
                  },
                  "Đã tạo CV mới."
                );
                if (ok) form.reset();
              }}
            >
              <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                <span>Tên CV</span>
                <input
                  name="title"
                  required
                  maxLength={200}
                  className="min-h-[42px] rounded-xl border border-slate-200 px-3.5 text-sm font-medium outline-none focus:border-[#329DD2]"
                />
              </label>
              <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                <span>Mẫu CV</span>
                <select
                  name="templateId"
                  defaultValue={
                    data.templates.some((t) => !t.isPremium && String(t.id) === templateId) ? templateId : ""
                  }
                  className="min-h-[42px] rounded-xl border border-slate-200 px-3 text-sm font-medium outline-none focus:border-[#329DD2]"
                >
                  <option value="">Mẫu mặc định</option>
                  {data.templates
                    .filter((t) => !t.isPremium)
                    .map((template) => (
                      <option key={template.id} value={template.id}>
                        {template.name}
                      </option>
                    ))}
                </select>
              </label>
              <label className="grid gap-1.5 text-xs font-bold text-slate-700 sm:col-span-2">
                <span>Giới thiệu</span>
                <textarea
                  name="summary"
                  rows={3}
                  maxLength={5000}
                  className="rounded-xl border border-slate-200 p-3 text-sm font-normal outline-none focus:border-[#329DD2]"
                />
              </label>
              <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                <span>Kỹ năng</span>
                <select
                  name="skillIds"
                  multiple
                  size={4}
                  className="rounded-xl border border-slate-200 p-2 text-xs font-medium outline-none focus:border-[#329DD2]"
                >
                  {data.skills.map((skill) => (
                    <option key={skill.id} value={skill.id}>
                      {skill.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1.5 text-xs font-bold text-slate-700 content-start">
                <span>Số tháng kinh nghiệm</span>
                <input
                  type="number"
                  name="experience"
                  min={0}
                  max={960}
                  defaultValue={0}
                  className="min-h-[42px] rounded-xl border border-slate-200 px-3.5 text-sm font-medium outline-none focus:border-[#329DD2]"
                />
              </label>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={busyAction}
                  className="inline-flex min-h-[40px] items-center rounded-full bg-[#329DD2] px-5 py-2 text-xs font-bold text-white hover:bg-[#2388BC] disabled:opacity-50 cursor-pointer"
                >
                  Lưu CV
                </button>
              </div>
            </form>
          </details>
        </section>
      )}

      {/* APPLICATION DETAIL & PUBLIC HISTORY DRAWER */}
      {drawer.open && drawer.app && (() => {
        const timeline = buildPublicApplicationTimeline(drawer.app, drawer.items);
        const pub = timeline.resolved;
        return (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-[1.5px]"
          role="dialog"
          aria-modal="true"
          aria-label="Chi tiết và lịch sử đơn ứng tuyển"
          onClick={() => setDrawer((prev) => ({ ...prev, open: false }))}
        >
          <div
            className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
              <div className="min-w-0">
                <h2 className="text-base font-extrabold text-[#12263F] [overflow-wrap:anywhere]">
                  {drawer.app.jobTitle}
                </h2>
                <p className="mt-0.5 text-xs font-semibold text-slate-500 [overflow-wrap:anywhere]">
                  {drawer.app.companyName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawer((prev) => ({ ...prev, open: false }))}
                aria-label="Đóng chi tiết đơn ứng tuyển"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
              {/* Summary */}
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 text-xs space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Trạng thái hiện tại</span>
                  <span
                    className={`inline-flex rounded-full border px-2.5 py-0.5 font-bold ${
                      STATUS_BADGE_CLASS[pub.tone] || STATUS_BADGE_CLASS.neutral
                    }`}
                  >
                    {pub.label}
                  </span>
                </div>
                {drawer.app.appliedAt && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Thời điểm nộp hồ sơ</span>
                    <span className="font-semibold text-[#12263F]">{formatDateTime(drawer.app.appliedAt)}</span>
                  </div>
                )}
                {pub.updatedAt && pub.updatedAt !== drawer.app.appliedAt && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Cập nhật gần nhất</span>
                    <span className="font-semibold text-[#12263F]">{formatDateTime(pub.updatedAt)}</span>
                  </div>
                )}
                {(() => {
                  const snap = resolveApplicationCvSnapshot(drawer.app);
                  if (snap.hasSnapshot) {
                    return (
                      <>
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-slate-500">CV đã nộp</span>
                          <span className="text-right font-semibold text-[#12263F] [overflow-wrap:anywhere]">
                            {snap.title}
                            {snap.version != null ? ` (v${snap.version})` : ""}
                          </span>
                        </div>
                        {snap.snapshotAt && (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-500">Thời điểm lưu CV</span>
                            <span className="font-semibold text-[#12263F]">{formatDateTime(snap.snapshotAt)}</span>
                          </div>
                        )}
                      </>
                    );
                  }
                  return (
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-slate-500">CV đã nộp</span>
                      <span className="text-right text-slate-500">{snap.unavailableMessage}</span>
                    </div>
                  );
                })()}
              </div>

              {/* Neutral Status Notice (Offer Withdrawn / Replaced / Rejected / Withdrawn) */}
              {timeline.notice && (
                <div
                  className={`rounded-xl border p-3.5 text-xs ${
                    timeline.notice.tone === "warning"
                      ? "border-amber-200 bg-amber-50/80 text-amber-900"
                      : timeline.notice.tone === "danger"
                        ? "border-red-200 bg-red-50/80 text-red-900"
                        : timeline.notice.tone === "primary"
                          ? "border-sky-200 bg-sky-50/80 text-[#12263F]"
                          : "border-slate-200 bg-slate-50 text-slate-700"
                  }`}
                >
                  <p className="font-bold">{timeline.notice.title}</p>
                  <p className="mt-1 leading-relaxed opacity-90">{timeline.notice.detail}</p>
                </div>
              )}

              {/* 5-Step Public Progress Timeline (Strictly authoritative — never marks future steps complete) */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Tiến trình ứng tuyển
                </h3>
                <ol className="mt-3 space-y-2.5">
                  {timeline.steps.map((step) => {
                    const isDone = step.state === "completed";
                    const isCurrent = step.state === "current";
                    return (
                      <li
                        key={step.key}
                        className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs ${
                          isCurrent
                            ? "border-[#329DD2] bg-sky-50/60"
                            : isDone
                              ? "border-emerald-200/80 bg-emerald-50/40"
                              : "border-slate-100 bg-slate-50/40 opacity-65"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-extrabold ${
                              isDone
                                ? "bg-emerald-600 text-white"
                                : isCurrent
                                  ? "bg-[#329DD2] text-white ring-4 ring-sky-100"
                                  : "border border-slate-300 bg-white text-slate-400"
                            }`}
                            aria-hidden="true"
                          >
                            {isDone ? "✓" : isCurrent ? "●" : ""}
                          </span>
                          <span
                            className={`font-bold ${
                              isCurrent ? "text-[#12263F]" : isDone ? "text-emerald-900" : "text-slate-500"
                            }`}
                          >
                            {step.label}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-400">
                          {step.occurredAt ? formatDateTime(step.occurredAt) : isCurrent ? "Hiện tại" : "Chưa tới"}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </div>

              {drawer.app.coverLetter && (
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Thư giới thiệu đã gửi</h3>
                  <p className="mt-2 whitespace-pre-line rounded-xl border border-slate-200/80 bg-white p-3.5 text-xs leading-relaxed text-slate-700 [overflow-wrap:anywhere]">
                    {drawer.app.coverLetter}
                  </p>
                </div>
              )}

              {/* Public History Events (strictly backend-returned events) */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Nhật ký cập nhật từ hệ thống
                </h3>
                <div className="mt-3">
                  {drawer.loading ? (
                    <div className="space-y-2.5">
                      <div className="h-12 animate-pulse rounded-xl bg-slate-100" />
                      <div className="h-12 animate-pulse rounded-xl bg-slate-100" />
                    </div>
                  ) : drawer.error ? (
                    <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700">
                      {drawer.error}
                    </p>
                  ) : drawer.items.length === 0 ? (
                    <p className="rounded-xl border border-slate-100 bg-slate-50 p-3.5 text-xs text-slate-500">
                      Chưa có mốc cập nhật trạng thái mới kể từ lúc nộp hồ sơ.
                    </p>
                  ) : (
                    <ol className="relative space-y-3 border-l-2 border-slate-200 pl-4">
                      {drawer.items.map((ev, idx) => {
                        const toLabel =
                          ev.publicStatusLabel ||
                          APP_STATUS[ev.publicStatus || ev.toStatus]?.label ||
                          ev.publicStatus ||
                          ev.toStatus ||
                          "Cập nhật trạng thái";
                        const fromLabel = ev.fromStatus ? APP_STATUS[ev.fromStatus]?.label || ev.fromStatus : null;
                        return (
                          <li key={ev.id || idx} className="relative">
                            <span
                              className="absolute -left-[21px] top-1.5 size-2.5 rounded-full border-2 border-white bg-[#329DD2]"
                              aria-hidden="true"
                            />
                            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-bold text-[#12263F]">
                                  {fromLabel ? `${fromLabel} → ${toLabel}` : toLabel}
                                </span>
                                <span className="text-[11px] text-slate-400">
                                  {ev.occurredAt ? formatDateTime(ev.occurredAt) : "—"}
                                </span>
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-5 py-3.5">
              {drawer.app.jobSlug ? (
                <Link
                  href={`/jobs/${drawer.app.jobSlug}`}
                  className="text-xs font-bold text-[#329DD2] hover:underline"
                >
                  Xem tin tuyển dụng
                </Link>
              ) : (
                <span />
              )}
              <div className="flex items-center gap-2">
                {canWithdrawApplication(drawer.app.status) && (
                  <button
                    type="button"
                    onClick={() => setWithdrawTarget(drawer.app)}
                    className="inline-flex min-h-[38px] items-center rounded-full border border-red-200 px-4 text-xs font-bold text-red-700 hover:bg-red-50 cursor-pointer"
                  >
                    Rút đơn
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDrawer((prev) => ({ ...prev, open: false }))}
                  className="inline-flex min-h-[38px] items-center rounded-full bg-[#12263F] px-4 text-xs font-bold text-white hover:bg-[#1C385C] cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        </div>
        );
      })()}

      {/* WITHDRAW APPLICATION CONFIRMATION MODAL */}
      {withdrawTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1.5px]"
          role="dialog"
          aria-modal="true"
          aria-label="Xác nhận rút đơn ứng tuyển"
        >
          <div className="tvn-scale-in w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
                <AlertTriangle size={20} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3 className="text-base font-extrabold text-[#12263F]">Rút đơn ứng tuyển?</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 [overflow-wrap:anywhere]">
                  Bạn có chắc muốn rút đơn cho vị trí <strong>{withdrawTarget.jobTitle}</strong>? Nhà tuyển dụng sẽ không tiếp tục xử lý hồ sơ này.
                </p>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={withdrawing}
                onClick={() => setWithdrawTarget(null)}
                className="min-h-[38px] rounded-full border border-slate-200 px-4 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Giữ lại đơn
              </button>
              <button
                type="button"
                disabled={withdrawing}
                onClick={confirmWithdraw}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-red-600 px-4 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-60 cursor-pointer"
              >
                {withdrawing && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
                {withdrawing ? "Đang rút đơn…" : "Xác nhận rút đơn"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CV CONFIRMATION MODAL */}
      {deleteCvTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1.5px]"
          role="dialog"
          aria-modal="true"
          aria-label="Xác nhận xóa CV"
        >
          <div className="tvn-scale-in w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
                <Trash2 size={18} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3 className="text-base font-extrabold text-[#12263F]">Xóa CV này?</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 [overflow-wrap:anywhere]">
                  CV <strong>{deleteCvTarget.title}</strong> sẽ bị gỡ khỏi danh sách CV của bạn.
                </p>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={deletingCv}
                onClick={() => setDeleteCvTarget(null)}
                className="min-h-[38px] rounded-full border border-slate-200 px-4 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={deletingCv}
                onClick={confirmDeleteCv}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-red-600 px-4 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-60 cursor-pointer"
              >
                {deletingCv && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
                {deletingCv ? "Đang xóa…" : "Xóa CV"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PDF PREVIEW MODAL (Safe blob URL, never JWT in URL) */}
      {pdfPreview.open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[1.5px]"
          role="dialog"
          aria-modal="true"
          aria-label="Xem trước CV PDF"
          onClick={closePdfPreview}
        >
          <div
            className="tvn-scale-in flex h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
              <div className="min-w-0">
                <h3 className="truncate text-sm font-extrabold text-[#12263F]">{pdfPreview.title}</h3>
                <p className="text-[11px] text-slate-500">Bản xem trước PDF bảo mật</p>
              </div>
              <button
                type="button"
                onClick={closePdfPreview}
                aria-label="Đóng xem trước PDF"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 bg-slate-100">
              {pdfPreview.loading ? (
                <div className="flex h-full items-center justify-center gap-2 text-sm text-slate-500">
                  <Loader2 size={18} className="animate-spin" aria-hidden="true" />
                  Đang tải bản xem trước PDF…
                </div>
              ) : (
                <iframe src={pdfPreview.url} title={pdfPreview.title} className="h-full w-full border-0" />
              )}
            </div>
          </div>
        </div>
      )}

      {placeholderDownloadConfirm && (
        <div
          data-testid="cv-mgmt-placeholder-modal"
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-amber-200 bg-white p-5 shadow-xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                <AlertTriangle size={20} aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-extrabold text-[#12263F]">
                  CV còn nội dung mẫu chưa thay thế
                </h3>
                <p className="text-xs leading-relaxed text-slate-600">
                  Phát hiện {placeholderDownloadConfirm.placeholders.length} mục placeholder trong “{placeholderDownloadConfirm.cv?.title || "CV"}”. Bạn nên chỉnh sửa trước khi gửi nhà tuyển dụng.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPlaceholderDownloadConfirm(null)}
                className="inline-flex min-h-[38px] items-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Quay lại chỉnh sửa
              </button>
              <button
                type="button"
                data-testid="cv-mgmt-placeholder-proceed"
                onClick={async () => {
                  const target = placeholderDownloadConfirm.cv;
                  setPlaceholderDownloadConfirm(null);
                  await executeDownloadCv(target);
                }}
                className="inline-flex min-h-[38px] items-center rounded-xl bg-amber-600 px-4 text-xs font-bold text-white hover:bg-amber-700 cursor-pointer"
              >
                Vẫn tải PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function WorkspaceSkeleton() {
  return (
    <div className="space-y-5" role="status" aria-label="Đang tải không gian ứng viên">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        <div className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        <div className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      </div>
      <div className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white" />
    </div>
  );
}
