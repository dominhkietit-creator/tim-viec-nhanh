"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Check, EyeOff, Loader, Search } from "lucide-react";
import {
  Badge, Button, Card, PageHeader, PortalConfirmModal, PortalEmptyState,
  PortalPagination, Select, StatusBadge, Tabs,
} from "@/components/portal-ui";
import { RiskBadge } from "@/components/job-parts";
import { useStore, resolveReport, reviewReport, refreshAdminData } from "@/lib/store";
import { REPORT_STATUS, REASON_CODE, formatDateTime } from "@/lib/format";
import { AdminDataStatus } from "@/components/admin-data-status";

const PAGE_SIZE = 8;

export default function AdminReports() {
  const reports = useStore((s) => s.reports);
  const jobs = useStore((s) => s.jobs);
  const users = useStore((s) => s.users);
  const status = useStore((s) => s.dataStatus.reports);
  const [tab, setTab] = useState("OPEN");
  const [reasonFilter, setReasonFilter] = useState("ALL");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const [busyReportId, setBusyReportId] = useState(null);
  const [confirmState, setConfirmState] = useState(null);

  const filtered = useMemo(() => {
    const keyword = q.trim().toLowerCase();
    return reports.filter((r) => {
      if (tab !== "ALL" && r.status !== tab) return false;
      if (reasonFilter !== "ALL" && r.reasonCode !== reasonFilter) return false;
      if (!keyword) return true;
      const job = jobs.find((x) => x.id === r.jobId);
      const user = users.find((x) => x.id === r.reporterUserId);
      return `${job?.title || ""} ${user?.fullName || ""} ${r.details || ""} #${r.jobId}`.toLowerCase().includes(keyword);
    });
  }, [reports, jobs, users, tab, reasonFilter, q]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const shown = filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  const startReview = async (reportId) => {
    if (busyReportId !== null) return;
    setBusyReportId(reportId);
    await reviewReport(reportId);
    setBusyReportId(null);
  };

  const processReport = async (reportId, hideJob) => {
    if (busyReportId !== null) return;
    setBusyReportId(reportId);
    const res = await resolveReport(reportId, hideJob);
    setBusyReportId(null);
    if (res?.ok) setConfirmState(null);
  };

  return (
    <>
      <PageHeader
        eyebrow="An toàn nền tảng"
        title="Báo cáo tin đáng ngờ"
        description="Xem xét phản ánh từ ứng viên. Hệ thống không tự kết luận lừa đảo – quyết định ẩn tin do Quản trị viên thực hiện."
      />
      <AdminDataStatus status={status} onRetry={refreshAdminData} />
      {status && !status.loading && !status.error && (
        <>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <Tabs
              value={tab}
              onChange={(v) => { setTab(v); setPage(0); }}
              tabs={[
                { key: "OPEN", label: "Mới", count: reports.filter((r) => r.status === "OPEN").length },
                { key: "REVIEWING", label: "Đang xử lý", count: reports.filter((r) => r.status === "REVIEWING").length },
                { key: "RESOLVED", label: "Đã xử lý" },
                { key: "ALL", label: "Tất cả", count: reports.length },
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
              title="Không có báo cáo phù hợp"
              description="Thử chuyển trạng thái hoặc xóa bộ lọc tìm kiếm."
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
              <PortalPagination className="mt-5" page={safePage} totalPages={totalPages} onPageChange={setPage} />
            </>
          )}
        </>
      )}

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
