"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  FileText,
  Info,
  Loader2,
  MapPin,
  RefreshCw,
  Upload,
  User,
  Wallet,
  X,
} from "lucide-react";
import { apiRequest } from "@/lib/apiClient";
import JobSafetyPanel from "@/components/JobSafetyPanel";
import { isJobClosedOrExpired } from "@/lib/auth-return-path";
import { classifyApplicationError, inspectCvApplySafety } from "@/lib/cv-apply-safety";
import { formatDate, formatSalary, WORK_TYPES } from "@/lib/format";
import { applyJob, toast, useStore } from "@/lib/store";
import { detectUnreplacedPlaceholders } from "@/lib/cv-quality-engine";

export default function JobApplication({ job }) {
  const ready = useStore((state) => state.ready);
  const session = useStore((state) => state.session);
  const applied = useStore((state) =>
    state.applications.some((item) => item.jobId === job.id && item.status !== "WITHDRAWN")
  );

  if (!ready) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500" role="status">
        Đang tải phiên đăng nhập…
      </div>
    );
  }

  if (!session) {
    return (
      <section className="tvn-scale-in mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
        <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-brand-blue-soft text-brand-blue-dark">
          <User className="size-6" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-lg font-extrabold text-[#12263F]">Đăng nhập để hoàn tất nộp hồ sơ</h2>
        <p className="mt-1.5 text-sm text-slate-600">
          Vui lòng đăng nhập tài khoản Ứng viên để chọn CV và theo dõi trạng thái hồ sơ ứng tuyển.
        </p>
        <Link
          className="mt-5 inline-flex items-center gap-2 rounded-full bg-brand-blue px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-blue-hover"
          href={`/login?next=${encodeURIComponent(`/jobs/${job.slug}/apply`)}`}
        >
          Đăng nhập ngay
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </section>
    );
  }

  if (session.role !== "CANDIDATE") {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        Chỉ tài khoản <strong>Ứng viên</strong> mới có thể nộp hồ sơ cho tin tuyển dụng này.
      </div>
    );
  }

  if (!applied && isJobClosedOrExpired(job)) {
    return (
      <section className="mx-auto max-w-lg rounded-2xl border border-amber-200 bg-white p-8 text-center shadow-xs">
        <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-700">
          <AlertTriangle className="size-6" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-lg font-extrabold text-[#12263F]">Tin tuyển dụng không còn nhận hồ sơ</h2>
        <p className="mt-1.5 text-sm text-slate-600">
          Vị trí <strong>{job.title}</strong> hiện đã đóng hoặc quá hạn ứng tuyển. Bạn có thể xem lại chi tiết tin hoặc tìm các vị trí tương tự đang mở.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/jobs"
            className="inline-flex items-center gap-2 rounded-full bg-brand-blue px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-blue-hover"
          >
            Tìm việc làm đang mở
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
          {job.slug && (
            <Link
              href={`/jobs/${job.slug}`}
              className="inline-flex items-center rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Xem lại tin tuyển dụng
            </Link>
          )}
        </div>
      </section>
    );
  }

  return <ApplicationForm key={`${session.id}:${job.id}`} job={job} session={session} applied={applied} />;
}

function ApplicationForm({ job, session, applied }) {
  const { id, accessToken } = session;
  const [cvs, setCvs] = useState([]);
  const [cvPage, setCvPage] = useState(0);
  const [cvTotalPages, setCvTotalPages] = useState(1);
  const [loadingCvs, setLoadingCvs] = useState(true);
  const [cvId, setCvId] = useState("");
  const [file, setFile] = useState(null);
  const [letter, setLetter] = useState("");
  const [error, setError] = useState("");
  const [submitConflict, setSubmitConflict] = useState(null); // { type, title, message, cvId?, expectedVersion? }
  const [refreshingCv, setRefreshingCv] = useState(false);
  const [pending, setPending] = useState(false);
  const [sentData, setSentData] = useState(null);

  // CV PDF preview modal (safe object URL with guaranteed cleanup)
  const [previewUrl, setPreviewUrl] = useState("");
  const [previewTitle, setPreviewTitle] = useState("");
  const [previewSourceLabel, setPreviewSourceLabel] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false);
  const previewUrlRef = useRef("");
  const previewTriggerRef = useRef(null);

  useEffect(() => {
    let active = true;
    apiRequest(`/api/cvs?page=${cvPage}&size=20`, { session: { accessToken } })
      .then((pageRes) => {
        if (!active) return;
        const list = Array.isArray(pageRes?.content) ? pageRes.content : [];
        setCvs((prev) => (cvPage === 0 ? list : [...prev, ...list]));
        setCvTotalPages(Number(pageRes?.totalPages ?? 1));
        if (cvPage === 0 && list.length > 0) {
          const preferred = list.find((cv) => cv.primary) ?? list[0];
          setCvId((cur) => cur || String(preferred.id));
        }
      })
      .catch((failure) => {
        if (active) setError(failure.message || "Không tải được danh sách CV.");
      })
      .finally(() => {
        if (active) setLoadingCvs(false);
      });
    return () => {
      active = false;
    };
  }, [accessToken, cvPage]);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = "";
      }
    };
  }, []);

  const closePreview = () => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = "";
    }
    setPreviewUrl("");
    setPreviewTitle("");
    setPreviewSourceLabel("");
    const triggerEl = previewTriggerRef.current;
    previewTriggerRef.current = null;
    if (triggerEl && typeof triggerEl.focus === "function") {
      requestAnimationFrame(() => {
        if (document.contains(triggerEl)) triggerEl.focus();
      });
    }
  };

  useEffect(() => {
    if (!previewUrl) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closePreview();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [previewUrl]);

  const openLocalFilePreview = (localFile) => {
    if (!localFile) return;
    previewTriggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    const url = URL.createObjectURL(localFile);
    previewUrlRef.current = url;
    setPreviewUrl(url);
    setPreviewTitle(localFile.name);
    setPreviewSourceLabel("Tệp PDF cá nhân bạn vừa chọn — giữ nguyên 100% bố cục và thiết kế khi gửi nhà tuyển dụng.");
  };

  const openCvPreview = async (cv) => {
    previewTriggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setPreviewLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/cvs/${cv.id}/pdf`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!response.ok) throw new Error("Không thể tải bản xem trước CV PDF.");
      const blob = await response.blob();
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
      const url = URL.createObjectURL(blob);
      previewUrlRef.current = url;
      setPreviewUrl(url);
      setPreviewTitle(cv.title || `CV #${cv.id}`);
      setPreviewSourceLabel(
        String(cv.sourceType || "").toUpperCase() === "UPLOADED"
          ? "Tệp PDF bạn đã tải lên — đúng tệp nhà tuyển dụng sẽ nhận."
          : "Bản PDF tiêu chuẩn hệ thống — đúng tệp nhà tuyển dụng sẽ nhận nếu bạn chọn CV này."
      );
    } catch (err) {
      toast(err.message || "Không thể xem trước CV.", "danger");
    } finally {
      setPreviewLoading(false);
    }
  };

  const selectedCv = cvs.find((c) => String(c.id) === String(cvId));
  const selectedCvSafety = file ? { isBuilderCv: false, blockedForPrivacy: false, hiddenSectionLabels: [] } : inspectCvApplySafety(selectedCv);
  const selectedCvPlaceholders = file
    ? []
    : detectUnreplacedPlaceholders(selectedCv?.structuredContent || selectedCv?.content || null);
  const placeholderConfirmKey = `${cvId || ""}:${file ? file.name : ""}`;
  const [confirmedPlaceholderKey, setConfirmedPlaceholderKey] = useState(null);
  const placeholderConfirmed = confirmedPlaceholderKey === placeholderConfirmKey;

  const handleReviewLatestCv = async () => {
    if (!selectedCv || refreshingCv) return;
    setRefreshingCv(true);
    setError("");
    try {
      const pageRes = await apiRequest(`/api/cvs?page=0&size=20`, { session: { accessToken } });
      const list = Array.isArray(pageRes?.content) ? pageRes.content : [];
      setCvs(list);
      setCvPage(0);
      setCvTotalPages(Number(pageRes?.totalPages ?? 1));
      const updated = list.find((item) => String(item.id) === String(selectedCv.id));
      setSubmitConflict(null);
      if (updated) {
        await openCvPreview(updated);
      } else {
        toast("CV trước đó không còn tồn tại. Vui lòng chọn CV khác.", "warning");
      }
    } catch (err) {
      toast(err.message || "Không thể tải phiên bản CV mới nhất.", "danger");
    } finally {
      setRefreshingCv(false);
    }
  };

  async function submit(event) {
    event.preventDefault();
    if (pending) return;
    if (!cvId && !file) {
      setError("Vui lòng chọn một CV có sẵn hoặc tải lên tệp PDF.");
      return;
    }
    if (!file && selectedCvSafety.blockedForPrivacy) {
      setError(
        `Không thể gửi trực tiếp CV này vì các mục đang ẩn (${selectedCvSafety.hiddenSectionLabels.join(", ")}) vẫn còn dữ liệu và có thể bị lộ trong bản PDF máy chủ. Hãy xóa hẳn nội dung mục đó hoặc tải lên tệp PDF đã xuất từ Trình tạo CV.`
      );
      return;
    }
    if (!file && selectedCvPlaceholders.length > 0 && !placeholderConfirmed) {
      setError(
        "CV đã chọn vẫn còn nội dung mẫu/placeholder chưa thay thế. Vui lòng chỉnh sửa CV hoặc đánh dấu xác nhận bên trên trước khi gửi hồ sơ."
      );
      return;
    }
    setPending(true);
    setError("");
    setSubmitConflict(null);
    try {
      let selected = cvId;
      let expectedVersion = null;
      if (file) {
        const body = new FormData();
        body.set("title", file.name.slice(0, 200));
        body.set("file", file);
        const uploaded = await apiRequest("/api/cvs/upload", { method: "POST", body, session });
        selected = String(uploaded.id);
        setCvId(selected);
        setCvs((current) => [uploaded, ...current]);
        setFile(null);
      } else if (selectedCv?.version != null) {
        expectedVersion = Number(selectedCv.version);
      }
      const response = await applyJob(id, job.id, Number(selected), letter.trim(), {
        expectedVersion,
        includeMeta: true,
        silentSuccessToast: true,
      });
      if (!response?.ok) {
        const classified = classifyApplicationError({
          status: response?.status,
          code: response?.code,
          error: response?.error,
          expectedVersion,
        });
        if (classified.type !== "GENERIC") {
          setSubmitConflict({
            ...classified,
            cvId: Number(selected),
            expectedVersion,
            code: response?.code || null,
          });
          return;
        }
        throw new Error(classified.message);
      }
      setSentData(response.data || { appliedAt: new Date().toISOString() });
    } catch (failure) {
      setError(failure.message || "Không thể gửi hồ sơ ứng tuyển. Vui lòng thử lại.");
    } finally {
      setPending(false);
    }
  }

  if (sentData || applied) {
    const isFreshSubmit = Boolean(sentData);
    return (
      <section className="tvn-scale-in mx-auto max-w-xl rounded-2xl border border-emerald-200 bg-white p-7 text-center shadow-xs sm:p-8">
        <div
          className={`mx-auto flex size-14 items-center justify-center rounded-full ring-4 ${
            isFreshSubmit
              ? "bg-emerald-50 text-emerald-600 ring-emerald-100/70"
              : "bg-sky-50 text-[#1A73A8] ring-sky-100/70"
          }`}
        >
          <CheckCircle2 className="size-8" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-xl font-extrabold text-[#12263F]">
          {isFreshSubmit ? "Đã gửi hồ sơ ứng tuyển thành công" : "Bạn đã ứng tuyển vị trí này từ trước"}
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          Vị trí <strong className="text-slate-900">{job.title}</strong> tại{" "}
          <strong className="text-slate-900">{job.companyName}</strong>.
        </p>
        {isFreshSubmit && (
          <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50/80 px-4 py-3 text-left text-xs text-slate-600 space-y-1">
            {sentData?.appliedAt && (
              <p>
                Thời điểm nộp: <strong className="text-slate-900">{formatDate(sentData.appliedAt)}</strong>
              </p>
            )}
            {sentData?.cvId != null && (
              <p>
                Hồ sơ đã gửi: <strong className="text-slate-900">CV #{sentData.cvId}</strong>
                {sentData?.cvVersion != null ? ` (phiên bản v${sentData.cvVersion})` : ""}
              </p>
            )}
            <p className="text-[11px] text-slate-500">
              Hệ thống đã lưu bản chụp hồ sơ tại thời điểm ứng tuyển; các chỉnh sửa CV về sau sẽ không làm thay đổi hồ sơ đã gửi.
            </p>
          </div>
        )}
        {!isFreshSubmit && (
          <p className="mt-2 text-xs text-slate-500">
            Bạn có thể xem trạng thái công khai và lịch sử cập nhật hồ sơ này tại mục <strong>Việc của tôi</strong>.
          </p>
        )}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/my-jobs"
            className="inline-flex items-center gap-2 rounded-full bg-brand-blue px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-blue-hover"
          >
            Theo dõi hồ sơ đã nộp
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
          <Link
            href="/jobs"
            className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Tiếp tục tìm việc
          </Link>
        </div>
      </section>
    );
  }

  return (
    <>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left: Application Form */}
        <form
          onSubmit={submit}
          className="tvn-fade-up space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7 lg:col-span-7"
        >
          {/* Candidate Info (read-only from authenticated session) */}
          <section className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">Thông tin ứng viên</h2>
            <div className="mt-2.5 space-y-2.5 text-sm">
              <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                <span className="shrink-0 text-xs text-slate-500">Họ và tên</span>
                <p className="font-semibold text-slate-900 break-words sm:text-right">{session.fullName || "Ứng viên"}</p>
              </div>
              <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                <span className="shrink-0 text-xs text-slate-500">Email liên hệ</span>
                <p className="min-w-0 font-semibold text-slate-900 [overflow-wrap:anywhere] sm:text-right">{session.email}</p>
              </div>
            </div>
          </section>

          {/* CV Selection */}
          <fieldset disabled={pending} className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <legend className="text-sm font-extrabold text-[#12263F]">Chọn CV ứng tuyển</legend>
              <Link
                href="/cv-templates"
                className="text-xs font-bold text-brand-blue-dark hover:underline"
              >
                + Tạo CV mới từ mẫu
              </Link>
            </div>

            {loadingCvs ? (
              <div className="space-y-2">
                <div className="h-14 animate-pulse rounded-xl bg-slate-100" />
                <div className="h-14 animate-pulse rounded-xl bg-slate-100" />
              </div>
            ) : cvs.length > 0 ? (
              <div className="space-y-2">
                {cvs.map((cv) => {
                  const active = !file && String(cvId) === String(cv.id);
                  return (
                    <div
                      key={cv.id}
                      onClick={() => {
                        setCvId(String(cv.id));
                        setFile(null);
                      }}
                      className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 transition-[border-color,background-color] duration-150 cursor-pointer ${
                        active
                          ? "border-brand-blue bg-brand-blue-soft/40 ring-1 ring-brand-blue/20"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <input
                          type="radio"
                          name="selectedCv"
                          checked={active}
                          onChange={() => {
                            setCvId(String(cv.id));
                            setFile(null);
                          }}
                          className="size-4 accent-brand-blue"
                          aria-label={cv.title}
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="truncate text-sm font-semibold text-slate-900">{cv.title}</p>
                            {cv.version != null && (
                              <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-bold text-slate-600">
                                v{cv.version}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500">
                            Cập nhật: {formatDate(cv.updatedAt || cv.createdAt)}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={previewLoading}
                        onClick={(e) => {
                          e.stopPropagation();
                          openCvPreview(cv);
                        }}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <Eye className="size-3.5" aria-hidden="true" />
                        Xem PDF gửi đi
                      </button>
                    </div>
                  );
                })}
                {cvPage + 1 < cvTotalPages && (
                  <button
                    type="button"
                    onClick={() => setCvPage((p) => p + 1)}
                    className="w-full rounded-xl border border-dashed border-slate-300 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Tải thêm CV ({cvPage + 1}/{cvTotalPages})
                  </button>
                )}
              </div>
            ) : (
              <p className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
                Bạn chưa có CV trong tài khoản. Hãy tải lên tệp PDF bên dưới hoặc tạo CV từ thư viện mẫu.
              </p>
            )}

            {/* Concise 2-Choice PDF Notice */}
            {!file && selectedCvSafety.isBuilderCv && (
              <div className="rounded-xl border border-sky-200/80 bg-sky-50/70 p-3.5 text-xs leading-relaxed text-slate-700 space-y-1.5">
                <div className="flex items-start gap-2">
                  <Info className="mt-0.5 size-4 shrink-0 text-brand-blue" aria-hidden="true" />
                  <div className="space-y-1">
                    <p>
                      <strong>CV đã lưu:</strong> gửi PDF tiêu chuẩn hệ thống (bấm <strong>Xem PDF gửi đi</strong> để kiểm tra trước).
                    </p>
                    <p>
                      <strong>Tải PDF cá nhân:</strong> giữ nguyên thiết kế và bố cục bạn đã xuất.
                    </p>
                    {selectedCvSafety.hasHiddenSections && (
                      <p className="font-medium text-emerald-800">
                        Các mục đang ẩn ({selectedCvSafety.hiddenSectionLabels.join(", ")}) được tự động loại bỏ khỏi bản gửi đi.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Placeholder Warning Before Apply */}
            {!file && selectedCvPlaceholders.length > 0 && (
              <div
                data-testid="apply-placeholder-warning"
                className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-950 space-y-2"
              >
                <div className="flex items-start gap-2">
                  <Info className="mt-0.5 size-4 shrink-0 text-amber-700" aria-hidden="true" />
                  <div className="space-y-1">
                    <p className="font-bold text-amber-900">
                      Phát hiện {selectedCvPlaceholders.length} nội dung mẫu (placeholder) chưa thay thế trong CV
                    </p>
                    <p className="text-amber-900/90">
                      Ví dụ: {selectedCvPlaceholders.slice(0, 3).map((p) => (p.placeholders || []).join(", ")).filter(Boolean).join("; ")}. Bạn nên cập nhật thông tin thật trước khi gửi nhà tuyển dụng.
                    </p>
                    {selectedCv?.id && (
                      <Link
                        href={`/cv-templates/builder?cvId=${selectedCv.id}`}
                        className="inline-flex font-bold text-[#1A73A8] underline underline-offset-2 hover:text-[#12263F]"
                      >
                        Quay lại chỉnh sửa CV
                      </Link>
                    )}
                  </div>
                </div>
                <label className="flex items-start gap-2 pt-1 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    data-testid="apply-placeholder-confirm"
                    checked={placeholderConfirmed}
                    onChange={(e) => setConfirmedPlaceholderKey(e.target.checked ? placeholderConfirmKey : null)}
                    className="mt-0.5 size-4 rounded border-amber-400 accent-amber-700"
                  />
                  <span className="font-semibold text-amber-950">
                    Tôi đã kiểm tra và vẫn xác nhận nộp CV này cho nhà tuyển dụng.
                  </span>
                </label>
              </div>
            )}

            {/* Upload New PDF Option */}
            <div className="pt-1">
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/50 px-4 py-3 text-xs font-semibold text-slate-700 transition-colors hover:border-brand-blue hover:bg-brand-blue-soft/30">
                <Upload className="size-4 text-brand-blue" aria-hidden="true" />
                <span>
                  {file
                    ? `Đã chọn tệp PDF cá nhân: ${file.name}`
                    : "Hoặc tải lên tệp PDF cá nhân (giữ nguyên 100% thiết kế đã xuất)"}
                </span>
                <input
                  key={file ? "selected" : "empty"}
                  type="file"
                  accept=".pdf,application/pdf"
                  className="sr-only"
                  onChange={(event) => {
                    const selected = event.target.files?.[0];
                    if (!selected) return;
                    if (!/\.pdf$/i.test(selected.name)) {
                      setError("Vui lòng chọn tệp có định dạng PDF.");
                      return;
                    }
                    setError("");
                    setSubmitConflict(null);
                    setFile(selected);
                    setCvId("");
                  }}
                />
              </label>
              {file && (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-brand-blue-soft/50 px-3 py-2 text-xs text-brand-blue-dark">
                  <span className="flex min-w-0 items-center gap-1.5 truncate font-medium">
                    <FileText className="size-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{file.name}</span>
                  </span>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openLocalFilePreview(file)}
                      className="inline-flex items-center gap-1 rounded-md border border-brand-blue/30 bg-white px-2 py-1 text-[11px] font-semibold text-brand-blue-dark hover:bg-sky-50 cursor-pointer"
                    >
                      <Eye className="size-3" aria-hidden="true" />
                      Xem PDF sẽ gửi
                    </button>
                    <button
                      type="button"
                      onClick={() => setFile(null)}
                      className="font-bold text-slate-600 hover:text-brand-red cursor-pointer"
                    >
                      Bỏ tệp
                    </button>
                  </div>
                </div>
              )}
            </div>
          </fieldset>

          {/* Cover Letter */}
          <fieldset disabled={pending}>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="cover-letter" className="text-sm font-extrabold text-[#12263F]">
                Thư giới thiệu <span className="font-normal text-slate-400">(không bắt buộc)</span>
              </label>
              <span className="text-xs tabular-nums text-slate-400">
                {letter.length.toLocaleString("vi-VN")} / 5.000
              </span>
            </div>
            <textarea
              id="cover-letter"
              name="letter"
              rows={4}
              maxLength={5000}
              value={letter}
              onChange={(e) => setLetter(e.target.value)}
              placeholder="Giới thiệu ngắn gọn về kinh nghiệm, dự án nổi bật và lý do bạn phù hợp với vị trí này…"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-[border-color,background-color,box-shadow] duration-150 focus:border-brand-blue focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-blue/20"
            />
          </fieldset>

          {submitConflict && (
            <div
              role="alert"
              data-conflict-type={submitConflict.type}
              className={`rounded-xl border p-4 text-xs space-y-3 ${
                submitConflict.type === "DUPLICATE_APPLICATION"
                  ? "border-sky-300 bg-sky-50/90 text-sky-950"
                  : submitConflict.type === "JOB_CLOSED"
                    ? "border-slate-300 bg-slate-100/90 text-slate-900"
                    : "border-amber-300 bg-amber-50/90 text-amber-950"
              }`}
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle
                  className={`mt-0.5 size-4 shrink-0 ${
                    submitConflict.type === "DUPLICATE_APPLICATION"
                      ? "text-sky-600"
                      : submitConflict.type === "JOB_CLOSED"
                        ? "text-slate-600"
                        : "text-amber-600"
                  }`}
                  aria-hidden="true"
                />
                <div>
                  <p className="font-bold">{submitConflict.title}</p>
                  <p className="mt-1 leading-relaxed">{submitConflict.message}</p>
                  {submitConflict.type === "CV_VERSION_CONFLICT" && (
                    <p className="mt-1 text-[11px] opacity-90">
                      Thư giới thiệu bạn đang nhập vẫn được giữ nguyên. Hệ thống không tự động gửi phiên bản mới khi bạn chưa xem lại.
                    </p>
                  )}
                </div>
              </div>

              {submitConflict.type === "CV_VERSION_CONFLICT" && (
                <div className="flex flex-wrap items-center gap-2 pl-6">
                  <button
                    type="button"
                    disabled={refreshingCv}
                    onClick={handleReviewLatestCv}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-brand-blue px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-blue-hover disabled:opacity-60 cursor-pointer"
                  >
                    <RefreshCw className={`size-3.5 ${refreshingCv ? "animate-spin" : ""}`} aria-hidden="true" />
                    {refreshingCv ? "Đang tải CV mới…" : "Xem CV mới nhất"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSubmitConflict(null);
                      setCvId("");
                    }}
                    className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100/60 cursor-pointer"
                  >
                    Chọn CV khác
                  </button>
                  <Link
                    href={`/jobs/${job.slug}`}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Quay lại
                  </Link>
                </div>
              )}

              {submitConflict.type === "DUPLICATE_APPLICATION" && (
                <div className="flex flex-wrap items-center gap-2 pl-6">
                  <Link
                    href="/my-jobs"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-brand-blue px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-blue-hover"
                  >
                    Xem hồ sơ đã nộp
                  </Link>
                  <Link
                    href="/jobs"
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Tìm việc làm khác
                  </Link>
                </div>
              )}

              {submitConflict.type === "JOB_CLOSED" && (
                <div className="flex flex-wrap items-center gap-2 pl-6">
                  <Link
                    href="/jobs"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-brand-blue px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-blue-hover"
                  >
                    Xem việc làm đang mở
                  </Link>
                  <Link
                    href={`/jobs/${job.slug}`}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Quay lại tin tuyển dụng
                  </Link>
                </div>
              )}

              {submitConflict.type === "BUSINESS_CONFLICT" && (
                <div className="flex flex-wrap items-center gap-2 pl-6">
                  <button
                    type="button"
                    onClick={() => setSubmitConflict(null)}
                    className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100/60 cursor-pointer"
                  >
                    Đã hiểu
                  </button>
                  <Link
                    href={`/jobs/${job.slug}`}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Quay lại
                  </Link>
                </div>
              )}
            </div>
          )}

          <JobSafetyPanel job={job} mode="apply" />

          {error && (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-1">
            <Link
              href={`/jobs/${job.slug}`}
              className="rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Quay lại
            </Link>
            <button
              type="submit"
              disabled={pending || selectedCvSafety.blockedForPrivacy}
              className="inline-flex items-center gap-2 rounded-full bg-brand-red px-6 py-2.5 text-sm font-bold text-white shadow-sm shadow-brand-red/25 transition-[background-color,transform] duration-150 hover:bg-brand-red-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              {pending && <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
              <span>{pending ? "Đang gửi hồ sơ…" : "Gửi hồ sơ ứng tuyển"}</span>
            </button>
          </div>
        </form>

        {/* Right: Sticky Job & CV Summary */}
        <aside className="space-y-4 lg:sticky lg:top-20 lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">Vị trí bạn đang ứng tuyển</h2>
            <p className="text-base font-extrabold text-[#12263F]">{job.title}</p>
            <p className="flex items-center gap-1.5 text-sm font-medium text-slate-600">
              <Building2 className="size-4 text-slate-400" aria-hidden="true" />
              {job.companyName}
            </p>
            <div className="flex flex-wrap gap-2 pt-1 text-xs">
              <span className="inline-flex items-center gap-1 rounded-lg bg-brand-red-soft px-2.5 py-1 font-bold tabular-nums text-brand-red">
                <Wallet className="size-3.5" aria-hidden="true" />
                {formatSalary(job)}
              </span>
              {job.location && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-slate-700">
                  <MapPin className="size-3.5 text-slate-400" aria-hidden="true" />
                  {job.location}
                </span>
              )}
              {job.workType && (
                <span className="rounded-lg bg-brand-blue-soft/70 px-2.5 py-1 font-semibold text-brand-blue-dark">
                  {WORK_TYPES[job.workType] || job.workType}
                </span>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">CV sẽ gửi đi</h3>
            {file ? (
              <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-brand-blue-dark">
                <FileText className="size-4 shrink-0" aria-hidden="true" />
                {file.name} (tệp mới tải lên)
              </p>
            ) : selectedCv ? (
              <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-slate-900">
                <FileText className="size-4 shrink-0 text-brand-blue" aria-hidden="true" />
                {selectedCv.title}
              </p>
            ) : (
              <p className="mt-2 text-xs text-slate-500">Chưa chọn CV.</p>
            )}
          </div>
        </aside>
      </div>

      {/* CV PDF Preview Modal */}
      {previewUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[1.5px]"
          role="dialog"
          aria-modal="true"
          aria-label={`Xem trước ${previewTitle}`}
          onClick={(e) => { if (e.target === e.currentTarget) closePreview(); }}
        >
          <div className="flex h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-5 py-3.5">
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-sm font-bold text-slate-900">Bản PDF sẽ gửi nhà tuyển dụng: {previewTitle}</h3>
                <p className="text-[11px] text-slate-500">
                  {previewSourceLabel || "Tệp PDF thực tế — đúng bản nhà tuyển dụng nhận được khi bạn ứng tuyển."}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <a
                  href={previewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Mở tab mới
                </a>
                <a
                  href={previewUrl}
                  download={`${previewTitle || "cv"}.pdf`}
                  className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Tải PDF
                </a>
                <button
                  type="button"
                  autoFocus
                  onClick={closePreview}
                  aria-label="Đóng xem trước CV"
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="relative flex-1 overflow-hidden isolate bg-slate-100">
              <iframe
                src={`${previewUrl}#toolbar=1&navpanes=0&scrollbar=1&view=FitH`}
                title={previewTitle}
                className="block h-full w-full border-0 bg-white"
              />
            </div>
            <div className="border-t border-slate-200 bg-slate-50 px-5 py-2 text-[11px] text-slate-500">
              Nếu trình duyệt không hiển thị trực tiếp hoặc khung PDF giữ phím Esc, bạn có thể bấm nút Đóng (×), Mở tab mới hoặc Tải PDF ở thanh trên.
            </div>
          </div>
        </div>
      )}
    </>
  );
}
