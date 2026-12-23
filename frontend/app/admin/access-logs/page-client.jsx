"use client";

import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Alert, Badge, Card, PageHeader, Table, Tabs, Td, Th } from "@/components/ui";
import { useStore, refreshAdminData } from "@/lib/store";
import { ACTION_TYPE, formatDateTime } from "@/lib/format";
import { AdminDataStatus } from "@/components/admin-data-status";

export default function AdminAccessLogs() {
  const logs = useStore((s) => s.accessLogs);
  const status = useStore((s) => s.dataStatus.accessLogs);
  const users = useStore((s) => s.users);
  const [tab, setTab] = useState("ALL");
  const shown = logs.filter((l) => tab === "ALL" || l.flagged);
  const flagged = logs.filter((l) => l.flagged);
  return (
    <>
      <PageHeader eyebrow="Quản trị" title="Nhật ký truy cập hồ sơ ứng viên" description="Ghi IP và thời gian mọi lượt xem để chống thu thập hàng loạt." />
      <AdminDataStatus status={status} onRetry={refreshAdminData} />
      {status && !status.loading && !status.error && <>
      {flagged.length > 0 && <Alert tone="danger" className="mb-5" title="Phát hiện truy cập bất thường" ><AlertTriangle className="mr-1 inline size-4" />{flagged.length} lượt từ tài khoản “{users.find((u) => u.id === flagged[0].recruiterId)?.fullName}” (IP {flagged[0].ipAddress}) trong vài giây. Quyền truy cập đã bị giới hạn tạm thời.</Alert>}
      <Tabs className="mb-5" value={tab} onChange={setTab} tabs={[{ key: "ALL", label: "Tất cả", count: logs.length }, { key: "FLAGGED", label: "Bị gắn cờ", count: flagged.length }]} />
      <Card>
        <Table>
          <thead><tr><Th>Thời gian</Th><Th>Nhà tuyển dụng</Th><Th>Ứng viên</Th><Th>Hành động</Th><Th>IP</Th><Th>Cờ</Th></tr></thead>
          <tbody>{shown.map((l) => (
            <tr key={l.id} className={l.flagged ? "bg-danger-50/50" : ""}>
              <Td className="whitespace-nowrap text-xs">{formatDateTime(l.accessedAt)}</Td>
              <Td>{users.find((u) => u.id === l.recruiterId)?.fullName || `#${l.recruiterId}`}</Td>
              <Td className="font-mono text-xs">UV-{l.candidateId}</Td>
              <Td>{ACTION_TYPE[l.actionType]}</Td>
              <Td className="font-mono text-xs">{l.ipAddress}</Td>
              <Td>{l.flagged ? <Badge tone="danger">Bất thường</Badge> : <span className="text-slate-300">—</span>}</Td>
            </tr>))}</tbody>
        </Table>
      </Card>
      </>}
    </>
  );
}
