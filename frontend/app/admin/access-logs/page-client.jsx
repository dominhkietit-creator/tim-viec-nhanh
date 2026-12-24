"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, History } from "lucide-react";
import {
  Alert, Badge, Card, PageHeader, PortalEmptyState, PortalErrorState, PortalPagination,
  PortalRefreshingBadge, PortalSearchInput, PortalSkeleton, Table, Tabs, Td, Th,
} from "@/components/portal-ui";
import { useStore } from "@/lib/store";
import { useAdminPage } from "@/lib/useAdminPage";
import { ACTION_TYPE, formatDateTime } from "@/lib/format";

const PAGE_SIZE = 20;

export default function AdminAccessLogs() {
  const users = useStore((s) => s.users);
  const [tab, setTab] = useState("ALL");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);

  const { rows: logs, totalElements, totalPages, loading, error, reload } = useAdminPage(
    "/api/admin/access-logs",
    { page, size: PAGE_SIZE }
  );

  const flagged = useMemo(() => logs.filter((l) => l.flagged), [logs]);

  const shown = useMemo(() => {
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

  return (
    <>
      <PageHeader
        eyebrow="Bảo mật & tuân thủ"
        title="Nhật ký truy cập hồ sơ ứng viên"
        description="Ghi nhận IP, hành động và thời điểm mọi lượt xem để phát hiện sớm hành vi thu thập dữ liệu hàng loạt."
      />
      {error && <PortalErrorState message={error} onRetry={reload} />}
      {!error && (
        <>
          {flagged.length > 0 && (
            <Alert tone="danger" className="mb-5" title="Phát hiện truy cập bất thường">
              <AlertTriangle className="mr-1 inline size-4" aria-hidden="true" />
              Ghi nhận {flagged.length} lượt truy cập bất thường, gần nhất từ tài khoản “
              {users.find((u) => u.id === flagged[0].recruiterId)?.fullName || `#${flagged[0].recruiterId}`}”
              (IP {flagged[0].ipAddress || "không xác định"}). Quyền truy cập đã được áp dụng giới hạn an toàn.
            </Alert>
          )}

          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <Tabs
              value={tab}
              onChange={(v) => { setTab(v); setPage(0); }}
              tabs={[
                { key: "ALL", label: "Tất cả", count: totalElements },
                { key: "FLAGGED", label: "Bị gắn cờ", count: flagged.length },
              ]}
            />
            <PortalSearchInput
              className="w-64 max-w-full"
              ariaLabel="Tìm nhật ký truy cập"
              value={q}
              onChange={setQ}
              placeholder="Lọc trên trang hiện tại…"
            />
          </div>

          <div className="mb-3 flex items-center justify-between gap-2 text-xs text-slate-500" role="status">
            <span>
              Hiển thị <strong>{shown.length}</strong> / <strong>{totalElements}</strong> bản ghi
            </span>
            <PortalRefreshingBadge active={loading && logs.length > 0} />
          </div>

          {loading && logs.length === 0 ? (
            <Card className="p-5"><PortalSkeleton lines={5} /></Card>
          ) : shown.length === 0 ? (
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
              <PortalPagination className="mt-5" page={page} totalPages={totalPages} onPageChange={setPage} />
            </>
          )}
        </>
      )}
    </>
  );
}
