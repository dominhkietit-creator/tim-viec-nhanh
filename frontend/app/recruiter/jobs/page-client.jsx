"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Plus, Send, XCircle, Eye } from "lucide-react";
import { Button, Card, EmptyState, PageHeader, StatusBadge, Table, Td, Th } from "@/components/ui";
import { RiskBadge } from "@/components/job-parts";
import { useStore, setJobStatus } from "@/lib/store";
import { useSession } from "@/lib/hooks";
import { JOB_STATUS, formatDate, formatSalary } from "@/lib/format";

export default function RecruiterJobs() {
  const session = useSession();
  const jobs = useStore((s) => s.jobs);
  const apps = useStore((s) => s.applications);
  const [busyJobId, setBusyJobId] = useState(null);
  const mine = useMemo(() => jobs.filter((j) => j.companyId === session.companyId), [jobs, session.companyId]);
  const changeStatus = async (jobId, status) => {
    if (busyJobId !== null) return;
    setBusyJobId(jobId);
    await setJobStatus(jobId, status);
    setBusyJobId(null);
  };
  return (
    <>
      <PageHeader eyebrow="Tuyển dụng" title="Tin tuyển dụng" description="Vòng đời: Bản nháp → Chờ duyệt → Đang đăng → Đã đóng / Đã ẩn. Chỉ tin “Đang đăng” tham gia tìm kiếm và Matching." actions={<Button href="/recruiter/jobs/new" icon={Plus}>Đăng tin mới</Button>} />
      {mine.length === 0 ? <EmptyState title="Chưa có tin tuyển dụng" action={<Button href="/recruiter/jobs/new">Đăng tin đầu tiên</Button>} /> : (
        <Card>
          <Table>
            <thead><tr><Th>Vị trí</Th><Th>Trạng thái</Th><Th>Rủi ro</Th><Th>Lương</Th><Th>Đơn</Th><Th>Ver.</Th><Th>Hạn nộp</Th><Th className="text-right">Thao tác</Th></tr></thead>
            <tbody>{mine.map((j) => (
              <tr key={j.id} className="hover:bg-slate-50/60">
                <Td className="max-w-64"><Link href={`/jobs?job=${j.id}`} className="font-medium text-slate-900 hover:text-primary-600">{j.title}</Link></Td>
                <Td><StatusBadge map={JOB_STATUS} value={j.status} /></Td>
                <Td><RiskBadge level={j.riskLevel} /></Td>
                <Td className="whitespace-nowrap">{formatSalary(j)}</Td>
                <Td>{apps.filter((a) => a.jobId === j.id).length}</Td>
                <Td>v{j.version}</Td>
                <Td className="whitespace-nowrap">{formatDate(j.expiresAt)}</Td>
                <Td className="text-right">
                  <div className="flex justify-end gap-1.5">
                    {j.status === "DRAFT" && <Button size="sm" variant="soft" icon={Send} disabled={busyJobId !== null} onClick={() => changeStatus(j.id, "PENDING_REVIEW")}>{busyJobId === j.id ? "Đang cập nhật…" : "Gửi duyệt"}</Button>}
                    {j.status === "PUBLISHED" && <Button size="sm" variant="secondary" icon={XCircle} disabled={busyJobId !== null} onClick={() => changeStatus(j.id, "CLOSED")}>{busyJobId === j.id ? "Đang cập nhật…" : "Đóng tin"}</Button>}
                    <Button size="sm" variant="ghost" icon={Eye} href={`/jobs?job=${j.id}`} aria-label="Xem tin" />
                  </div>
                </Td>
              </tr>))}</tbody>
          </Table>
        </Card>
      )}
    </>
  );
}
