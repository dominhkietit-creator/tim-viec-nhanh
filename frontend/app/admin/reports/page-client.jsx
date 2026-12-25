"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Check, Eye, EyeOff, Loader, Search } from "lucide-react";
import {
  Badge, Button, Card, PageHeader, PortalConfirmModal, PortalDrawer, PortalEmptyState, PortalErrorState,
  PortalPagination, PortalRefreshingBadge, PortalSkeleton, Select, StatusBadge, Tabs,
} from "@/components/portal-ui";
import { RiskBadge } from "@/components/job-parts";
import { useStore, resolveReport, reviewReport } from "@/lib/store";
import { useAdminPage } from "@/lib/useAdminPage";
import { REPORT_STATUS, REASON_CODE, formatDateTime } from "@/lib/format";

const PAGE_SIZE = 15;

export default function AdminReports() {
  const jobs = useStore((s) => s.jobs);
  const users = useStore((s) => s.users);
  const [tab, setTab] = useState("ALL");
  const [reasonFilter, setReasonFilter] = useState("ALL");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const [busyReportId, setBusyReportId] = useState(null);
  const [confirmState, setConfirmState] = useState(null);
  const [detailReport, setDetailReport] = useState(null);

  const { rows: reports, totalElements, totalPages, loading, error, reload } = useAdminPage(
    "/api/admin/reports",
    {
      status: tab !== "ALL" ? tab : undefined,
      page,
      size: PAGE_SIZE,
    }
  );

  const shown = useMemo(() => {
    const keyword = q.trim().toLowerCase();
    return reports.filter((r) => {
      if (reasonFilter !== "ALL" && r.reasonCode !== reasonFilter) return false;
      if (!keyword) return true;
      const job = jobs.find((x) => x.id === r.jobId);
      const user = users.find((x) => x.id === r.reporterUserId);
      return `${job?.title || ""} ${user?.fullName || ""} ${r.details || ""} #${r.jobId}`.toLowerCase().includes(keyword);
    });
  }, [reports, jobs, users, reasonFilter, q]);

  const startReview = async (reportId) => {
    if (busyReportId !== null) return;
    setBusyReportId(reportId);
    const res = await reviewReport(reportId);
    setBusyReportId(null);
    if (res?.ok) reload();
  };

  const processReport = async (reportId, hideJob) => {
    if (busyReportId !== null) return;
    setBusyReportId(reportId);
    const res = await resolveReport(reportId, hideJob);
    setBusyReportId(null);
    if (res?.ok) {
      setConfirmState(null);
      reload();
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="An toàn nền tảng"
        title="Báo cáo tin đáng ngờ"
        description="Xem xét phản ánh từ ứng viên. Hệ thống không tự kết luận lừa đảo – quyết định ẩn tin do Quản trị viên thực hiện."
      />
      {error && <PortalErrorState message={error} onRetry={reload} />}
      {!error && (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <Tabs
              value={tab}
              onChange={(v) => { setTab(v); setPage(0); }}
              tabs={[
                { key: "ALL", label: "Tất cả", count: totalElements },
                { key: "OPEN", label: "Mới" },
                { key: "REVIEWING", label: "Đang xử lý" },
                { key: "RESOLVED", label: "Đã xử lý" },
              ]}
            />
            <div className="flex flex-wrap items-center gap-2">
              <Select
                wrapperClassName="w-48"
                aria-label="Lọc theo lý do"
                value={reasonFilter}
                onChange={(e) => { setReasonFilter(e.target.value); setPage(0); }}
              >
                <option value="ALL">Tất cả lý do</option>
                {Object.entries(REASON_CODE).map(([code, label]) => (
                  <option key={code} value={code}>{label}</option>
                ))}
              </Select>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-slate-400" aria-hidden="true" />
                <input
                  aria-label="Tìm báo cáo"
                  value={q}
                  onChange={(e) => { setQ(e.target.value); setPage(0); }}
                  placeholder="Tìm tin, nội dung…"
                  className="w-52 max-w-full rounded-xl border-0 bg-white py-2 pl-9 pr-3 text-sm ring-1 ring-inset ring-slate-300 focus:ring-2 focus:ring-primary-500"
                />
              </div>
            </div>
          </div>

          {shown.length === 0 ? (
            <PortalEmptyState
              title={
                tab === "ALL" && reasonFilter === "ALL" && !q.trim() && totalElements === 0
                  ? "Chưa có báo cáo vi phạm nào"
                  : "Không có báo cáo phù hợp"
              }
              description={
                tab === "ALL" && reasonFilter === "ALL" && !q.trim() && totalElements === 0
                  ? "Hệ thống hiện chưa ghi nhận phản ánh tin đáng ngờ nào từ ứng viên."
                  : "Thử chuyển trạng thái hoặc xóa bộ lọc tìm kiếm."
              }
            />
          ) : (
            <>
              <div className="space-y-3">
                {shown.map((r) => {
                  const j = jobs.find((x) => x.id === r.jobId);
                  const u = users.find((x) => x.id === r.reporterUserId);
                  return (
                    <Card key={r.id} className="p-5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge tone="danger">{REASON_CODE[r.reasonCode] || r.reasonCode}</Badge>
                            <StatusBadge map={REPORT_STATUS} value={r.status} />
                          </div>
                          <Link href={`/jobs?job=${r.jobId}`} className="mt-2 block font-semibold text-slate-900 hover:text-primary-700">
                            {j?.title || `Tin tuyển dụng #${r.jobId}`}
                          </Link>
                          <p className="mt-0.5 text-xs text-slate-500">
                            Báo cáo bởi {u?.fullName || `#${r.reporterUserId}`} · {formatDateTime(r.createdAt)}
                          </p>
                        </div>
                        {j && (
                          <div className="flex items-center gap-2">
                            <RiskBadge level={j.riskLevel} />
                            <Badge>{j.status === "HIDDEN" ? "Đã ẩn" : "Đang hiển thị"}</Badge>
                          </div>
                        )}
                      </div>
                      {r.details && (
                        <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">{r.details}</p>
                      )}
                      {j?.riskSignals?.length > 0 && (
                        <p className="mt-2 text-xs text-slate-500">
                          Dấu hiệu hệ thống: {j.riskSignals.join(" · ")}
                        </p>
                      )}
                      {r.status !== "RESOLVED" && (
                        <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                          <Button
                            size="sm"
                            variant="secondary"
                            icon={Eye}
                            onClick={() => setDetailReport({ report: r, job: j, reporter: u })}
                          >
                            Xem chi tiết
                          </Button>
                          {r.status === "OPEN" && (
                            <Button
                              size="sm"
                              variant="secondary"
                              icon={Loader}
                              disabled={busyReportId !== null}
                              onClick={() => startReview(r.id)}
                            >
                              {busyReportId === r.id ? "Đang cập nhật…" : "Nhận xử lý"}
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="danger"
                            icon={EyeOff}
                            disabled={busyReportId !== null}
                            onClick={() => setConfirmState({ report: r, jobTitle: j?.title || `Tin #${r.jobId}` })}
                          >
                            Xác thực & ẩn tin
                          </Button>
                          <Button
                            size="sm"
                            variant="soft"
                            icon={Check}
                            disabled={busyReportId !== null}
                            onClick={() => processReport(r.id, false)}
                          >
                            Không vi phạm
                          </Button>
                        </div>
                      )}
                    </Card>
                  );
                })}
              </div>
              <PortalPagination className="mt-5" page={page} totalPages={totalPages} onPageChange={setPage} />
            </>
          )}
        </>
      )}

      <PortalDrawer
        open={Boolean(detailReport)}
        onClose={() => setDetailReport(null)}
        title={detailReport ? `Chi tiết báo cáo #${detailReport.report.id}` : ""}
        description={detailReport ? (detailReport.job?.title || `Tin tuyển dụng #${detailReport.report.jobId}`) : ""}
      >
        {detailReport && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="danger">{REASON_CODE[detailReport.report.reasonCode] || detailReport.report.reasonCode}</Badge>
              <StatusBadge map={REPORT_STATUS} value={detailReport.report.status} />
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs space-y-2">
              <div><strong>Đối tượng bị báo cáo:</strong> {detailReport.job?.title || `Tin tuyển dụng #${detailReport.report.jobId}`}</div>
              <div><strong>Người gửi phản ánh:</strong> {detailReport.reporter?.fullName || `Tài khoản #${detailReport.report.reporterUserId}`}</div>
              <div><strong>Thời điểm ghi nhận:</strong> {formatDateTime(detailReport.report.createdAt)}</div>
              {detailReport.report.resolvedBy && <div><strong>Người xử lý:</strong> #{detailReport.report.resolvedBy}</div>}
              {detailReport.report.resolutionNote && <div><strong>Kết quả xử lý:</strong> {detailReport.report.resolutionNote}</div>}
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Nội dung phản ánh</p>
              <p className="mt-1.5 whitespace-pre-wrap rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-700">
                {detailReport.report.details || "Không có mô tả chi tiết kèm theo."}
              </p>
            </div>
            <p className="text-xs text-slate-500">
              Hệ thống không tự động ẩn tin hay khóa tài khoản chỉ dựa trên báo cáo. Mọi quyết định xử lý do Quản trị viên xác nhận thủ công.
            </p>
            {detailReport.report.status !== "RESOLVED" && (
              <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                <Button
                  size="sm"
                  variant="danger"
                  icon={EyeOff}
                  disabled={busyReportId !== null}
                  onClick={() => {
                    const target = detailReport;
                    setDetailReport(null);
                    setConfirmState({ report: target.report, jobTitle: target.job?.title || `Tin #${target.report.jobId}` });
                  }}
                >
                  Xác thực & ẩn tin
                </Button>
                <Button
                  size="sm"
                  variant="soft"
                  icon={Check}
                  disabled={busyReportId !== null}
                  onClick={() => {
                    const id = detailReport.report.id;
                    setDetailReport(null);
                    processReport(id, false);
                  }}
                >
                  Không vi phạm
                </Button>
              </div>
            )}
          </div>
        )}
      </PortalDrawer>

      <PortalConfirmModal
        open={!!confirmState}
        onClose={() => setConfirmState(null)}
        onConfirm={() => confirmState && processReport(confirmState.report.id, true)}
        busy={busyReportId !== null}
        tone="danger"
        title="Xác thực báo cáo và ẩn tin tuyển dụng"
        confirmLabel="Xác thực & ẩn tin"
        description={
          confirmState
            ? `Xác nhận báo cáo vi phạm đối với "${confirmState.jobTitle}" và chuyển tin sang trạng thái Đã ẩn? Tin sẽ ngừng hiển thị công khai ngay lập tức.`
            : ""
        }
      />
    </>
  );
}
