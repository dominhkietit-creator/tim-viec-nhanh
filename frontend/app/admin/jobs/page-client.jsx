"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Eye, EyeOff, FileText } from "lucide-react";
import {
  Button, Card, Modal, PageHeader, PortalDrawer, PortalEmptyState, PortalErrorState,
  PortalPagination, PortalRefreshingBadge, PortalSearchInput, PortalSkeleton,
  StatusBadge, Table, Tabs, Td, Textarea, Th,
} from "@/components/portal-ui";
import { RiskBadge } from "@/components/job-parts";
import { useStore, setJobStatus } from "@/lib/store";
import { apiRequest, mapJobFromBackend } from "@/lib/apiClient";
import { useAdminPage } from "@/lib/useAdminPage";
import {
  ADMIN_RISK_FILTER_RUNTIME_READY,
  ADMIN_RISK_LEVEL_OPTIONS,
  buildAdminJobsQuery,
  buildAdminJobsUrl,
  parseAdminJobsUrlState,
  sanitizeAdminKeyword,
} from "@/lib/admin-metrics";
import { RISK_ADVISORY_DISCLAIMER, buildAdminRiskBreakdown } from "@/lib/risk";
import { JOB_STATUS, LEVELS, WORK_TYPES, formatDate, formatSalary } from "@/lib/format";

const PAGE_SIZE = 15;

export default function AdminJobs() {
  const companies = useStore((s) => s.companies);
  const accessToken = useStore((s) => s.session?.accessToken);
  const initialUrl =
    typeof window !== "undefined"
      ? parseAdminJobsUrlState(new URLSearchParams(window.location.search))
      : { status: "ALL", riskLevel: "ALL", keyword: "", page: 0 };
  const [tab, setTab] = useState(initialUrl.status);
  const [riskLevel, setRiskLevel] = useState(initialUrl.riskLevel);
  const [q, setQ] = useState(initialUrl.keyword);
  const [keyword, setKeyword] = useState(initialUrl.keyword);
  const [page, setPage] = useState(initialUrl.page);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [summary, setSummary] = useState(null);
  const [detail, setDetail] = useState(null);
  const [confirmState, setConfirmState] = useState(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [busyJobId, setBusyJobId] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => {
      const next = sanitizeAdminKeyword(q);
      if (next !== keyword) {
        setKeyword(next);
        setPage(0);
      }
    }, 280);
    return () => clearTimeout(t);
  }, [q, keyword]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const nextUrl = buildAdminJobsUrl({
      status: tab,
      riskLevel,
      keyword,
      page,
      riskFilterEnabled: ADMIN_RISK_FILTER_RUNTIME_READY,
    });
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (nextUrl !== currentUrl) {
      window.history.replaceState(null, "", nextUrl);
    }
  }, [tab, riskLevel, keyword, page]);

  const hasActiveFilters =
    tab !== "ALL" ||
    (ADMIN_RISK_FILTER_RUNTIME_READY && riskLevel !== "ALL") ||
    Boolean(keyword);

  const clearAllFilters = () => {
    setTab("ALL");
    setRiskLevel("ALL");
    setQ("");
    setKeyword("");
    setPage(0);
  };

  useEffect(() => {
    if (!accessToken) return undefined;
    const controller = new AbortController();
    apiRequest("/api/admin/jobs/summary", { session: { accessToken }, signal: controller.signal })
      .then((d) => { if (!controller.signal.aborted) setSummary(d || null); })
      .catch(() => {});
    return () => controller.abort();
  }, [accessToken]);

  const { rows: jobs, totalElements, totalPages, loading, error, reload } = useAdminPage(
    "/api/admin/jobs",
    buildAdminJobsQuery({
      status: tab,
      keyword,
      riskLevel,
      page,
      size: pageSize,
      riskFilterEnabled: ADMIN_RISK_FILTER_RUNTIME_READY,
    }),
    { mapItem: mapJobFromBackend }
  );

  const companyNameOf = (job) =>
    job.companyName || companies.find((c) => c.id === job.companyId)?.name || "—";

  const shown = jobs;

  const runModeration = async (job, nextStatus, reason = null) => {
    if (busyJobId !== null) return;
    setBusyJobId(job.id);
    const res = await setJobStatus(job.id, nextStatus, reason);
    setBusyJobId(null);
    if (res?.ok) {
      setConfirmState(null);
      setRejectionReason("");
      if (detail?.id === job.id) setDetail(res.job);
      reload();
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Kiểm duyệt nội dung"
        title="Kiểm duyệt tin tuyển dụng"
        description="Duyệt tin chờ đăng hoặc ẩn tin có dấu hiệu vi phạm. Quyết định hiển thị công khai thuộc về Quản trị viên."
      />
      {error && <PortalErrorState message={error} onRetry={reload} />}
      {!error && (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <Tabs
              value={tab}
              onChange={(v) => { setTab(v); setPage(0); }}
              tabs={[
                { key: "ALL", label: "Tất cả", count: summary?.totalJobs ?? undefined },
                { key: "PENDING_REVIEW", label: "Chờ duyệt", count: summary?.pendingReviewJobs ?? undefined },
                { key: "PUBLISHED", label: "Đang đăng", count: summary?.publishedJobs ?? undefined },
                { key: "DRAFT", label: "Bản nháp", count: summary?.draftJobs ?? undefined },
                { key: "HIDDEN", label: "Đã ẩn", count: summary?.hiddenJobs ?? undefined },
                { key: "CLOSED", label: "Đã đóng", count: summary?.closedJobs ?? undefined },
              ]}
            />
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
              {ADMIN_RISK_FILTER_RUNTIME_READY && (
                <select
                  aria-label="Lọc theo mức đánh giá"
                  value={riskLevel}
                  onChange={(e) => {
                    setRiskLevel(e.target.value);
                    setPage(0);
                  }}
                  className="h-10 max-w-full rounded-xl border border-slate-200 bg-white px-3 py-0 text-xs font-semibold leading-none text-slate-700 outline-none focus:border-[#329DD2]"
                >
                  {ADMIN_RISK_LEVEL_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              )}
              <PortalSearchInput
                className="w-full sm:w-64 max-w-full"
                ariaLabel="Tìm tin tuyển dụng"
                value={q}
                onChange={setQ}
                placeholder="Tìm tiêu đề hoặc công ty…"
              />
              {hasActiveFilters && (
                <Button size="sm" variant="secondary" onClick={clearAllFilters}>
                  Xóa bộ lọc
                </Button>
              )}
            </div>
          </div>

          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500" role="status">
            <span>
              Hiển thị <strong>{shown.length}</strong> / <strong>{totalElements}</strong> tin tuyển dụng (Trang {page + 1}/{Math.max(1, totalPages)})
            </span>
            <div className="flex items-center gap-2">
              <PortalRefreshingBadge active={loading && jobs.length > 0} />
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                <span>Số dòng:</span>
                <select
                  aria-label="Số dòng mỗi trang"
                  value={pageSize}
                  onChange={(e) => { setPageSize(Number(e.target.value)); setPage(0); }}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700"
                >
                  {[10, 15, 20, 50].map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </label>
            </div>
          </div>

          {loading && jobs.length === 0 ? (
            <Card className="p-5"><PortalSkeleton lines={6} /></Card>
          ) : shown.length === 0 ? (
            <PortalEmptyState
              title="Không có tin tuyển dụng phù hợp"
              description="Thử đổi trạng thái tin, mức đánh giá hoặc từ khóa tìm kiếm."
              action={
                hasActiveFilters ? (
                  <Button size="sm" variant="secondary" onClick={clearAllFilters}>
                    Xóa bộ lọc
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <>
              <Card>
                <Table stickyHeader className="min-w-[820px]">
                  <thead>
                    <tr>
                      <Th>Tin tuyển dụng</Th>
                      <Th>Doanh nghiệp</Th>
                      <Th>Trạng thái</Th>
                      <Th>Rủi ro & tín hiệu</Th>
                      <Th className="text-right">Thao tác</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((j) => (
                      <tr key={j.id} className="hover:bg-slate-50/60">
                        <Td className="max-w-64">
                          <button
                            type="button"
                            onClick={() => setDetail(j)}
                            className="text-left font-medium text-slate-900 hover:text-primary-700"
                          >
                            {j.title}
                          </button>
                          <p className="mt-0.5 text-xs text-slate-500">{j.location || "—"} · {formatSalary(j)}</p>
                        </Td>
                        <Td>{companyNameOf(j)}</Td>
                        <Td><StatusBadge map={JOB_STATUS} value={j.status} /></Td>
                        <Td className="max-w-72">
                          <RiskBadge level={j.riskLevel} />
                          {j.riskSignals?.length > 0 && (
                            <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-xs text-slate-500">
                              {j.riskSignals.slice(0, 2).map((s) => <li key={s}>{s}</li>)}
                              {j.riskSignals.length > 2 && <li>+{j.riskSignals.length - 2} dấu hiệu khác</li>}
                            </ul>
                          )}
                        </Td>
                        <Td className="text-right">
                          <div className="flex justify-end gap-1.5">
                            <Button size="sm" variant="ghost" icon={FileText} onClick={() => setDetail(j)} aria-label={`Xem chi tiết ${j.title}`} />
                            {j.status === "PENDING_REVIEW" && (
                              <Button
                                size="sm"
                                icon={Check}
                                loading={busyJobId === j.id}
                                disabled={busyJobId !== null}
                                onClick={() => runModeration(j, "PUBLISHED")}
                              >
                                Duyệt đăng
                              </Button>
                            )}
                            {["PUBLISHED", "PENDING_REVIEW"].includes(j.status) && (
                              <Button
                                size="sm"
                                variant="dangerSoft"
                                icon={EyeOff}
                                disabled={busyJobId !== null}
                                onClick={() => setConfirmState({ job: j, nextStatus: "HIDDEN" })}
                              >
                                Ẩn
                              </Button>
                            )}
                            {j.status === "HIDDEN" && (
                              <Button
                                size="sm"
                                variant="secondary"
                                icon={Eye}
                                disabled={busyJobId !== null}
                                onClick={() => runModeration(j, "PUBLISHED")}
                              >
                                {busyJobId === j.id ? "Đang mở…" : "Hiện lại"}
                              </Button>
                            )}
                          </div>
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </Card>
              <PortalPagination className="mt-5" page={page} totalPages={totalPages} onPageChange={setPage} />
            </>
          )}
        </>
      )}

      <PortalDrawer
        open={!!detail}
        onClose={() => setDetail(null)}
        title={detail?.title || "Chi tiết tin tuyển dụng"}
        description={detail ? `${companyNameOf(detail)} · #${detail.id}` : ""}
        width="max-w-lg"
        headerActions={
          detail && shown.length > 1 && (() => {
            const idx = shown.findIndex((x) => x.id === detail.id);
            const prev = idx > 0 ? shown[idx - 1] : null;
            const next = idx >= 0 && idx < shown.length - 1 ? shown[idx + 1] : null;
            return (
              <div className="flex items-center gap-1" aria-label="Chuyển tin kiểm duyệt">
                <button
                  type="button"
                  disabled={!prev}
                  onClick={() => prev && setDetail(prev)}
                  aria-label="Tin trước"
                  title="Tin trước"
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-800 disabled:opacity-40"
                >
                  <ChevronLeft className="size-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={!next}
                  onClick={() => next && setDetail(next)}
                  aria-label="Tin tiếp theo"
                  title="Tin tiếp theo"
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-800 disabled:opacity-40"
                >
                  <ChevronRight className="size-4" aria-hidden="true" />
                </button>
              </div>
            );
          })()
        }
        footer={
          detail && (
            <>
              <Button size="sm" variant="secondary" href={`/jobs?job=${detail.id}`}>Mở trang công khai</Button>
              {detail.status === "PENDING_REVIEW" && (
                <Button size="sm" icon={Check} disabled={busyJobId !== null} onClick={() => runModeration(detail, "PUBLISHED")}>
                  Duyệt đăng
                </Button>
              )}
              {["PUBLISHED", "PENDING_REVIEW"].includes(detail.status) && (
                <Button size="sm" variant="danger" icon={EyeOff} disabled={busyJobId !== null} onClick={() => setConfirmState({ job: detail, nextStatus: "HIDDEN" })}>
                  Ẩn tin
                </Button>
              )}
              {detail.status === "HIDDEN" && (
                <Button size="sm" variant="primary" icon={Eye} disabled={busyJobId !== null} onClick={() => runModeration(detail, "PUBLISHED")}>
                  Hiện lại
                </Button>
              )}
            </>
          )
        }
      >
        {detail && (() => {
          const riskBreakdown = buildAdminRiskBreakdown(detail);
          const companyRecord = companies.find((c) => String(c.id) === String(detail.companyId));
          const verificationStatus = detail.companyVerificationStatus || companyRecord?.verificationStatus || null;
          const verificationLabel =
            verificationStatus === "VERIFIED"
              ? "Đã xác minh pháp nhân"
              : verificationStatus === "PENDING"
                ? "Đang chờ duyệt xác minh"
                : verificationStatus === "REJECTED"
                  ? "Chưa đạt xác minh"
                  : verificationStatus === "UNVERIFIED"
                    ? "Chưa gửi hồ sơ xác minh"
                    : "Chưa có thông tin xác minh";
          return (
          <div className="space-y-4 text-sm">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <StatusBadge map={JOB_STATUS} value={detail.status} />
                <RiskBadge level={detail.riskLevel} />
              </div>
              {riskBreakdown.meta?.tooltip && (
                <p className="text-xs leading-relaxed text-slate-600">
                  {riskBreakdown.meta.tooltip}
                </p>
              )}
              <p className="text-[11px] leading-relaxed text-slate-500">
                {RISK_ADVISORY_DISCLAIMER} Quyết định duyệt hoặc ẩn tin thuộc về Quản trị viên.
              </p>
              {riskBreakdown.evaluatorVersion && (
                <p className="text-[11px] font-medium text-slate-500">
                  Bộ quy tắc đánh giá: <span className="font-mono text-slate-700">{riskBreakdown.evaluatorVersion}</span>
                </p>
              )}
            </div>

            <div className="grid gap-3">
              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  1. Trạng thái xác minh doanh nghiệp
                </p>
                <p className="mt-1 text-xs font-semibold text-slate-800">{verificationLabel}</p>
                {riskBreakdown.companyVerificationSignals.length > 0 && (
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-amber-800">
                    {riskBreakdown.companyVerificationSignals.map((sig) => <li key={sig}>{sig}</li>)}
                  </ul>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  2. Dấu hiệu từ nội dung tin đăng
                </p>
                {riskBreakdown.contentRiskSignals.length > 0 ? (
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-rose-700">
                    {riskBreakdown.contentRiskSignals.map((sig) => <li key={sig}>{sig}</li>)}
                  </ul>
                ) : (
                  <p className="mt-1 text-xs text-slate-500">
                    Chưa ghi nhận dấu hiệu nhạy cảm từ nội dung tin tuyển dụng.
                  </p>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  3. Chất lượng và độ minh bạch JD
                </p>
                {riskBreakdown.jobQualitySignals.length > 0 ? (
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-amber-800">
                    {riskBreakdown.jobQualitySignals.map((sig) => <li key={sig}>{sig}</li>)}
                  </ul>
                ) : (
                  <p className="mt-1 text-xs text-slate-500">
                    {detail.description ? "Có mô tả công việc" : "Chưa có mô tả công việc"} ·{" "}
                    {detail.sourceUrl ? "Có liên kết nguồn đối chiếu" : "Chưa bổ sung liên kết nguồn"}
                  </p>
                )}
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-slate-400">Cấp bậc</dt><dd className="font-medium">{LEVELS[detail.level] || detail.level}</dd></div>
              <div className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-slate-400">Hình thức</dt><dd className="font-medium">{WORK_TYPES[detail.workType] || detail.workType}</dd></div>
              <div className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-slate-400">Mức lương</dt><dd className="font-medium">{formatSalary(detail)}</dd></div>
              <div className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-slate-400">Hạn nộp</dt><dd className="font-medium">{detail.expiresAt ? formatDate(detail.expiresAt) : "Không giới hạn"}</dd></div>
            </dl>
            <div>
              <h4 className="font-semibold text-slate-900">Mô tả công việc</h4>
              <p className="mt-1 whitespace-pre-line text-slate-600">{detail.description || "Không có mô tả."}</p>
            </div>
            {detail.requirements?.length > 0 && (
              <div>
                <h4 className="font-semibold text-slate-900">Yêu cầu</h4>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-slate-600">
                  {detail.requirements.map((item, idx) => <li key={idx}>{item}</li>)}
                </ul>
              </div>
            )}
            {detail.sourceUrl && (
              <p className="text-xs text-slate-500">
                Nguồn kiểm chứng:{" "}
                <Link href={detail.sourceUrl} target="_blank" rel="noreferrer" className="text-primary-700 underline">
                  {detail.sourceUrl}
                </Link>
              </p>
            )}
          </div>
          );
        })()}
      </PortalDrawer>

      <Modal
        open={!!confirmState}
        onClose={busyJobId !== null ? undefined : () => { setConfirmState(null); setRejectionReason(""); }}
        title="Từ chối / Ẩn tin tuyển dụng"
        description={confirmState ? confirmState.job.title : ""}
        footer={
          <>
            <Button variant="secondary" onClick={() => { setConfirmState(null); setRejectionReason(""); }} disabled={busyJobId !== null}>Hủy</Button>
            <Button
              variant="danger"
              disabled={busyJobId !== null}
              onClick={() => confirmState && runModeration(confirmState.job, confirmState.nextStatus, rejectionReason.trim() || null)}
            >
              {busyJobId !== null ? "Đang xử lý…" : "Xác nhận ẩn tin"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Tin tuyển dụng sẽ bị gỡ khỏi kết quả tìm kiếm công khai và Matching. Nhà tuyển dụng sẽ nhìn thấy lý do từ chối để chỉnh sửa và gửi duyệt lại.
          </p>
          <Textarea
            label="Lý do từ chối / ẩn tin"
            rows={3}
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
            placeholder="Ví dụ: Thiếu thông tin mô tả công việc cụ thể hoặc có nội dung yêu cầu đóng phí."
          />
        </div>
      </Modal>
    </>
  );
}
