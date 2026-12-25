"use client";

import { useEffect, useState } from "react";
import { Coins, Cpu, Hash, RefreshCw } from "lucide-react";
import {
  Badge, Button, Card, CardHeader, PageHeader, PortalEmptyState,
  PortalErrorState, PortalPagination, PortalSkeleton, PortalStatCard,
  Select, Table, Td, Th,
} from "@/components/portal-ui";
import { useStore } from "@/lib/store";
import { FEATURE_TYPE, formatDateTime } from "@/lib/format";
import { apiRequest } from "@/lib/apiClient";
import { formatAiCostLabel } from "@/lib/admin-metrics";

const PAGE_SIZE = 20;

export default function AdminAiUsage() {
  const accessToken = useStore((s) => s.session?.accessToken);
  const [days, setDays] = useState(30);
  const [page, setPage] = useState(0);
  const [usage, setUsage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    if (!accessToken) return;
    const controller = new AbortController();
    const options = { session: { accessToken }, signal: controller.signal };
    Promise.all([
      apiRequest(`/api/admin/ai/usage?days=${days}&page=${page}&size=${PAGE_SIZE}`, options),
      apiRequest(`/api/admin/ai/usage/stats?days=${days}`, options),
    ])
      .then(([logPage, stats]) => {
        if (!controller.signal.aborted) {
          setUsage({
            logs: logPage?.content || [],
            totalPages: logPage?.totalPages || 0,
            totalElements: logPage?.totalElements ?? (logPage?.content?.length || 0),
            stats: stats || { calls: 0, promptTokens: 0, completionTokens: 0, estimatedCostUsd: 0 },
          });
          setLoading(false);
        }
      })
      .catch((failure) => {
        if (!controller.signal.aborted) {
          setError(failure.message || "Không thể tải thống kê sử dụng AI.");
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [accessToken, days, page, reloadTick]);

  const changeDays = (nextDays) => {
    setDays(nextDays);
    setPage(0);
    setLoading(true);
    setError("");
  };

  const changePage = (nextPage) => {
    setPage(nextPage);
    setLoading(true);
    setError("");
  };

  const retry = () => {
    setLoading(true);
    setError("");
    setReloadTick((n) => n + 1);
  };

  return (
    <>
      <PageHeader
        eyebrow="Giám sát AI"
        title="Sử dụng AI & chi phí"
        description="Thống kê lượt gọi, lượng token và chi phí ước tính từ AI Service (không thay đổi mô hình hay cấu hình AI)."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Select
              wrapperClassName="w-40"
              aria-label="Khoảng thời gian thống kê"
              value={String(days)}
              onChange={(e) => changeDays(Number(e.target.value))}
            >
              <option value="7">7 ngày qua</option>
              <option value="30">30 ngày qua</option>
              <option value="90">90 ngày qua</option>
            </Select>
            <Button variant="secondary" size="sm" icon={RefreshCw} onClick={retry} disabled={loading}>
              Làm mới
            </Button>
          </div>
        }
      />

      {error && (
        <PortalErrorState title="Không thể tải dữ liệu AI" description={error} onRetry={retry} />
      )}

      {loading && !error && (
        <Card className="p-5"><PortalSkeleton lines={6} /></Card>
      )}

      {!loading && !error && usage && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <PortalStatCard
              icon={Cpu}
              label={`Lượt gọi AI (${days} ngày)`}
              value={usage.stats.calls}
            />
            <PortalStatCard
              icon={Hash}
              label="Tổng token tiêu thụ"
              value={(
                (usage.stats.promptTokens || 0) + (usage.stats.completionTokens || 0)
              ).toLocaleString("vi-VN")}
              hint={`Vào: ${(usage.stats.promptTokens || 0).toLocaleString("vi-VN")} · Ra: ${(usage.stats.completionTokens || 0).toLocaleString("vi-VN")}`}
            />
            <PortalStatCard
              icon={Coins}
              label="Chi phí API ước tính"
              value={formatAiCostLabel(usage.stats.estimatedCostUsd, usage.stats.costUnavailable)}
              hint="Chưa đo chi phí thực theo từng model (không phản ánh chi phí vận hành máy chủ)"
              tone="primary"
            />
          </div>

          <Card className="mt-5">
            <CardHeader
              title="Nhật ký gọi AI"
              description={`${usage.totalElements} bản ghi trong ${days} ngày qua`}
            />
            {!usage.logs.length ? (
              <div className="p-6">
                <PortalEmptyState
                  icon={Cpu}
                  title="Chưa có nhật ký AI"
                  description="Chưa ghi nhận lượt gọi AI nào trong khoảng thời gian đã chọn."
                />
              </div>
            ) : (
              <Table stickyHeader className="min-w-[720px]">
                <thead>
                  <tr>
                    <Th>Thời gian</Th>
                    <Th>Người dùng</Th>
                    <Th>Tính năng</Th>
                    <Th>Engine / Model</Th>
                    <Th>Token vào / ra</Th>
                  </tr>
                </thead>
                <tbody>
                  {usage.logs.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/60">
                      <Td className="whitespace-nowrap text-xs text-slate-500">{formatDateTime(item.createdAt)}</Td>
                      <Td className="font-mono text-xs">#{item.userId}</Td>
                      <Td><Badge>{FEATURE_TYPE[item.featureType] || item.featureType}</Badge></Td>
                      <Td className="font-mono text-xs text-slate-700">{item.modelName || "—"}</Td>
                      <Td className="font-mono text-xs">
                        {(item.promptTokens || 0).toLocaleString("vi-VN")} / {(item.completionTokens || 0).toLocaleString("vi-VN")}
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>

          <PortalPagination className="mt-5" page={page} totalPages={usage.totalPages} onPageChange={changePage} />
        </>
      )}
    </>
  );
}
