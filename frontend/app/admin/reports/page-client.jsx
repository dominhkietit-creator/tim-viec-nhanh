"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, EyeOff, Loader } from "lucide-react";
import { Badge, Button, Card, EmptyState, PageHeader, StatusBadge, Tabs } from "@/components/ui";
import { RiskBadge } from "@/components/job-parts";
import { useStore, resolveReport, reviewReport, refreshAdminData } from "@/lib/store";
import { REPORT_STATUS, REASON_CODE, formatDateTime } from "@/lib/format";
import { AdminDataStatus } from "@/components/admin-data-status";

export default function AdminReports() {
  const reports = useStore((s) => s.reports);
  const jobs = useStore((s) => s.jobs);
  const users = useStore((s) => s.users);
  const status = useStore((s) => s.dataStatus.reports);
  const [tab, setTab] = useState("OPEN");
  const shown = reports.filter((r) => tab === "ALL" || r.status === tab);
  return (
    <>
      <PageHeader eyebrow="Quản trị" title="Báo cáo tin đáng ngờ" description="Xem xét phản ánh từ ứng viên. Hệ thống không tự kết luận lừa đảo – quyết định ẩn tin do Quản trị viên." />
      <AdminDataStatus status={status} onRetry={refreshAdminData} />
      {status && !status.loading && !status.error && <>
      <Tabs className="mb-5" value={tab} onChange={setTab} tabs={[{ key: "OPEN", label: "Mới", count: reports.filter((r) => r.status === "OPEN").length }, { key: "REVIEWING", label: "Đang xử lý" }, { key: "RESOLVED", label: "Đã xử lý" }, { key: "ALL", label: "Tất cả" }]} />
      {shown.length === 0 ? <EmptyState title="Không có báo cáo" /> : (
        <div className="space-y-3">{shown.map((r) => {
          const j = jobs.find((x) => x.id === r.jobId); const u = users.find((x) => x.id === r.reporterUserId);
          return (
            <Card key={r.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2"><Badge tone="danger">{REASON_CODE[r.reasonCode]}</Badge><StatusBadge map={REPORT_STATUS} value={r.status} /></div>
                  <Link href={`/jobs?job=${j?.id}`} className="mt-2 block font-semibold text-slate-900 hover:text-primary-600">{j?.title}</Link>
                  <p className="mt-0.5 text-xs text-slate-500">Báo cáo bởi {u?.fullName || `#${r.reporterUserId}`} · {formatDateTime(r.createdAt)}</p>
                </div>
                {j && <div className="flex items-center gap-2"><RiskBadge level={j.riskLevel} /><Badge>{j.status === "HIDDEN" ? "Đã ẩn" : "Đang hiển thị"}</Badge></div>}
              </div>
              {r.details && <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">{r.details}</p>}
              {j?.riskSignals?.length > 0 && <p className="mt-2 text-xs text-slate-500">Dấu hiệu hệ thống: {j.riskSignals.join(" · ")}</p>}
              {r.status !== "RESOLVED" && (
                <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                  {r.status === "OPEN" && <Button size="sm" variant="secondary" icon={Loader} onClick={() => reviewReport(r.id)}>Nhận xử lý</Button>}
                  <Button size="sm" variant="danger" icon={EyeOff} onClick={() => resolveReport(r.id, true)}>Xác thực & ẩn tin</Button>
                  <Button size="sm" variant="soft" icon={Check} onClick={() => resolveReport(r.id, false)}>Không vi phạm</Button>
                </div>
              )}
            </Card>
          );
        })}</div>
      )}
      </>}
    </>
  );
}
