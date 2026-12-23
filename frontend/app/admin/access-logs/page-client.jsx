"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, History } from "lucide-react";
import {
  Alert, Badge, Card, PageHeader, PortalEmptyState, PortalPagination,
  PortalSearchInput, Table, Tabs, Td, Th,
} from "@/components/portal-ui";
import { useStore, refreshAdminData } from "@/lib/store";
import { ACTION_TYPE, formatDateTime } from "@/lib/format";
import { AdminDataStatus } from "@/components/admin-data-status";

const PAGE_SIZE = 15;

export default function AdminAccessLogs() {
  const logs = useStore((s) => s.accessLogs);
  const status = useStore((s) => s.dataStatus.accessLogs);
  const users = useStore((s) => s.users);
  const [tab, setTab] = useState("ALL");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);

  const flagged = useMemo(() => logs.filter((l) => l.flagged), [logs]);

  const filtered = useMemo(() => {
    const keyword = q.trim().toLowerCase();
    return logs.filter((l) => {
      if (tab === "FLAGGED" && !l.flagged) return false;
      if (!keyword) return true;
      const recruiter = users.find((u) => u.id === l.recruiterId)?.fullName || "";
      return `${recruiter} ${l.ipAddress || ""} UV-${l.candidateId} ${ACTION_TYPE[l.actionType] || ""}`
        .toLowerCase()
        .includes(keyword);
    });
  }, [logs, users, tab, q]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const shown = filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  return (
    <>
      <PageHeader
        eyebrow="Bảo mật & tuân thủ"
        title="Nhật ký truy cập hồ sơ ứng viên"
        description="Ghi nhận IP, hành động và thời điểm mọi lượt xem để phát hiện sớm hành vi thu thập dữ liệu hàng loạt."
      />
      <AdminDataStatus status={status} onRetry={refreshAdminData} />
      {status && !status.loading && !status.error && (
        <>
          {flagged.length > 0 && (
            <Alert tone="danger" className="mb-5" title="Phát hiện truy cập bất thường">
              <AlertTriangle className="mr-1 inline size-4" aria-hidden="true" />
              Ghi nhận {flagged.length} lượt truy cập bất thường, gần nhất từ tài khoản “
              {users.find((u) => u.id === flagged[0].recruiterId)?.fullName || `#${flagged[0].recruiterId}`}”
              (IP {flagged[0].ipAddress || "không xác định"}). Quyền truy cập đã được áp dụng giới hạn an toàn.
            </Alert>
          )}

          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <Tabs
              value={tab}
              onChange={(v) => { setTab(v); setPage(0); }}
              tabs={[
                { key: "ALL", label: "Tất cả", count: logs.length },
                { key: "FLAGGED", label: "Bị gắn cờ", count: flagged.length },
              ]}
            />
            <PortalSearchInput
              className="w-64 max-w-full"
              ariaLabel="Tìm nhật ký truy cập"
              value={q}
              onChange={(val) => { setQ(val); setPage(0); }}
              placeholder="Tìm nhà tuyển dụng, IP, UV-…"
            />
          </div>

          {shown.length === 0 ? (
            <PortalEmptyState
              icon={History}
              title="Không có nhật ký phù hợp"
              description="Chưa có bản ghi truy cập hồ sơ nào khớp với bộ lọc hiện tại."
            />
          ) : (
            <>
              <Card>
                <Table stickyHeader className="min-w-[740px]">
                  <thead>
                    <tr>
                      <Th>Thời gian</Th>
                      <Th>Nhà tuyển dụng</Th>
                      <Th>Ứng viên</Th>
                      <Th>Hành động</Th>
                      <Th>Địa chỉ IP</Th>
                      <Th>Cảnh báo</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((l) => (
                      <tr key={l.id} className={l.flagged ? "bg-danger-50/50" : "hover:bg-slate-50/60"}>
                        <Td className="whitespace-nowrap text-xs text-slate-500">{formatDateTime(l.accessedAt)}</Td>
                        <Td className="font-medium text-slate-800">
                          {users.find((u) => u.id === l.recruiterId)?.fullName || `#${l.recruiterId}`}
                        </Td>
                        <Td className="font-mono text-xs">UV-{l.candidateId}</Td>
                        <Td>{ACTION_TYPE[l.actionType] || l.actionType}</Td>
                        <Td className="font-mono text-xs text-slate-600">{l.ipAddress || "—"}</Td>
                        <Td>
                          {l.flagged ? <Badge tone="danger">Bất thường</Badge> : <span className="text-slate-300">—</span>}
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </Card>
              <PortalPagination className="mt-5" page={safePage} totalPages={totalPages} onPageChange={setPage} />
            </>
          )}
        </>
      )}
    </>
  );
}
