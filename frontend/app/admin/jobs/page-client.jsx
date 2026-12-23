"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, EyeOff, Eye } from "lucide-react";
import { Button, Card, PageHeader, StatusBadge, Table, Tabs, Td, Th } from "@/components/ui";
import { RiskBadge } from "@/components/job-parts";
import { useStore, setJobStatus, refreshAdminData } from "@/lib/store";
import { JOB_STATUS } from "@/lib/format";
import { AdminDataStatus } from "@/components/admin-data-status";

export default function AdminJobs() {
  const jobs = useStore((s) => s.jobs);
  const companies = useStore((s) => s.companies);
  const status = useStore((s) => s.dataStatus.jobs);
  const [busyJobId, setBusyJobId] = useState(null);
  const changeStatus = async (jobId, nextStatus) => {
    if (busyJobId !== null) return;
    setBusyJobId(jobId);
    await setJobStatus(jobId, nextStatus);
    setBusyJobId(null);
  };
  const [tab, setTab] = useState("PENDING_REVIEW");
  const shown = jobs.filter((j) => tab === "ALL" || j.status === tab);
  return (
    <>
      <PageHeader eyebrow="Quản trị" title="Kiểm duyệt tin tuyển dụng" description="Duyệt tin chờ đăng, ẩn tin vi phạm. Tin bị report xác thực được chuyển ngay sang “Đã ẩn”." />
      <AdminDataStatus status={status} onRetry={refreshAdminData} />
      {status && !status.loading && !status.error && <>
      <Tabs className="mb-5" value={tab} onChange={setTab} tabs={[{ key: "PENDING_REVIEW", label: "Chờ duyệt", count: jobs.filter((j) => j.status === "PENDING_REVIEW").length }, { key: "PUBLISHED", label: "Đang đăng" }, { key: "HIDDEN", label: "Đã ẩn" }, { key: "CLOSED", label: "Đã đóng" }, { key: "ALL", label: "Tất cả" }]} />
      <Card>
        <Table>
          <thead><tr><Th>Tin</Th><Th>Doanh nghiệp</Th><Th>Trạng thái</Th><Th>Rủi ro & lý do</Th><Th className="text-right">Thao tác</Th></tr></thead>
          <tbody>{shown.map((j) => (
            <tr key={j.id}>
              <Td className="max-w-60"><Link href={`/jobs?job=${j.id}`} className="font-medium text-slate-900 hover:text-primary-600">{j.title}</Link></Td>
              <Td>{companies.find((c) => c.id === j.companyId)?.name}</Td>
              <Td><StatusBadge map={JOB_STATUS} value={j.status} /></Td>
              <Td className="max-w-72"><RiskBadge level={j.riskLevel} />{j.riskSignals.length > 0 && <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-xs text-slate-500">{j.riskSignals.map((s) => <li key={s}>{s}</li>)}</ul>}</Td>
              <Td className="text-right"><div className="flex justify-end gap-1.5">
                {j.status === "PENDING_REVIEW" && <Button size="sm" icon={Check} disabled={busyJobId !== null} onClick={() => changeStatus(j.id, "PUBLISHED")}>{busyJobId === j.id ? "Đang cập nhật…" : "Duyệt đăng"}</Button>}
                {["PUBLISHED", "PENDING_REVIEW"].includes(j.status) && <Button size="sm" variant="dangerSoft" icon={EyeOff} disabled={busyJobId !== null} onClick={() => changeStatus(j.id, "HIDDEN")}>{busyJobId === j.id ? "Đang cập nhật…" : "Ẩn"}</Button>}
                {j.status === "HIDDEN" && <Button size="sm" variant="secondary" icon={Eye} disabled={busyJobId !== null} onClick={() => changeStatus(j.id, "PUBLISHED")}>{busyJobId === j.id ? "Đang cập nhật…" : "Hiện lại"}</Button>}
              </div></Td>
            </tr>))}
            {shown.length === 0 && <tr><Td className="py-10 text-center text-slate-500" colSpan={5}>Không có tin nào.</Td></tr>}
          </tbody>
        </Table>
      </Card>
      </>}
    </>
  );
}
