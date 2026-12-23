"use client";

import { useEffect, useState } from "react";
import { RotateCcw, Search, Wallet } from "lucide-react";
import {
  Badge, Button, Card, Input, PageHeader, PortalEmptyState, PortalErrorState,
  PortalPagination, PortalSkeleton, Select, StatusBadge, Table, Td, Th,
} from "@/components/portal-ui";
import { apiRequest } from "@/lib/apiClient";
import { useStore } from "@/lib/store";
import { formatDateTime, formatVND, PAYMENT_METHOD, PAY_STATUS } from "@/lib/format";

const INITIAL_FORM = {
  orderCode: "",
  gatewayTransactionId: "",
  userId: "",
  status: "",
  method: "",
};

export default function AdminPayments() {
  const accessToken = useStore((s) => s.session?.accessToken);
  const [form, setForm] = useState(INITIAL_FORM);
  const [filters, setFilters] = useState({});
  const [page, setPage] = useState(0);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    if (!accessToken) return;
    const controller = new AbortController();
    const query = new URLSearchParams({ ...filters, page: String(page) });
    apiRequest(`/api/admin/payments?${query}`, { session: { accessToken }, signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) {
          setData(result);
          setLoading(false);
        }
      })
      .catch((failure) => {
        if (!controller.signal.aborted) {
          setError(failure.message || "Không thể tải danh sách giao dịch.");
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [accessToken, filters, page, reloadTick]);

  const handleSearch = (event) => {
    event.preventDefault();
    const cleaned = Object.fromEntries(
      Object.entries(form)
        .map(([k, v]) => [k, String(v).trim()])
        .filter(([, v]) => v)
    );
    setLoading(true);
    setError("");
    setPage(0);
    setFilters(cleaned);
  };

  const handleReset = () => {
    setForm(INITIAL_FORM);
    setLoading(true);
    setError("");
    setPage(0);
    setFilters({});
  };

  const changePage = (nextPage) => {
    setLoading(true);
    setError("");
    setPage(nextPage);
  };

  const retry = () => {
    setLoading(true);
    setError("");
    setReloadTick((n) => n + 1);
  };

  return (
    <>
      <PageHeader
        eyebrow="Tài chính & đối soát"
        title="Đối soát giao dịch thanh toán"
        description="Tra cứu giao dịch theo mã đơn, mã cổng thanh toán, tài khoản, trạng thái hoặc phương thức."
      />

      <Card className="mb-5 p-5">
        <form onSubmit={handleSearch} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <Input
            label="Mã đơn"
            maxLength={80}
            value={form.orderCode}
            onChange={(e) => setForm({ ...form, orderCode: e.target.value })}
            placeholder="TVN-..."
          />
          <Input
            label="Mã giao dịch cổng"
            maxLength={120}
            value={form.gatewayTransactionId}
            onChange={(e) => setForm({ ...form, gatewayTransactionId: e.target.value })}
            placeholder="Mã tham chiếu cổng"
          />
          <Input
            label="Mã tài khoản (User ID)"
            type="number"
            min={1}
            step={1}
            value={form.userId}
            onChange={(e) => setForm({ ...form, userId: e.target.value })}
            placeholder="Ví dụ: 12"
          />
          <Select
            label="Trạng thái"
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
          >
            <option value="">Tất cả trạng thái</option>
            {Object.entries(PAY_STATUS).map(([code, option]) => (
              <option key={code} value={code}>{option.label}</option>
            ))}
          </Select>
          <Select
            label="Phương thức"
            value={form.method}
            onChange={(e) => setForm({ ...form, method: e.target.value })}
          >
            <option value="">Tất cả phương thức</option>
            {Object.entries(PAYMENT_METHOD).map(([code, label]) => (
              <option key={code} value={code}>{label}</option>
            ))}
          </Select>
          <div className="flex items-end gap-2">
            <Button type="submit" icon={Search} disabled={loading}>Tra cứu</Button>
            <Button type="button" variant="secondary" icon={RotateCcw} onClick={handleReset} disabled={loading}>
              Đặt lại
            </Button>
          </div>
        </form>
      </Card>

      {error && (
        <PortalErrorState
          title="Không thể tải dữ liệu giao dịch"
          description={error}
          onRetry={retry}
        />
      )}

      {loading && !error && (
        <Card className="p-5"><PortalSkeleton lines={6} /></Card>
      )}

      {!loading && !error && data && (
        <>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
            <span role="status">
              Tìm thấy <strong className="text-slate-900">{data.totalElements}</strong> giao dịch
            </span>
            {Object.keys(filters).length > 0 && <Badge tone="primary">Đang áp dụng bộ lọc</Badge>}
          </div>

          {!data.content?.length ? (
            <PortalEmptyState
              icon={Wallet}
              title="Không có giao dịch phù hợp"
              description="Thử điều chỉnh điều kiện lọc hoặc đặt lại bộ lọc để xem toàn bộ giao dịch."
              action={Object.keys(filters).length > 0 ? <Button variant="secondary" onClick={handleReset}>Đặt lại bộ lọc</Button> : undefined}
            />
          ) : (
            <Card>
              <Table stickyHeader className="min-w-[880px]">
                <thead>
                  <tr>
                    <Th>Mã đơn & mã cổng</Th>
                    <Th>Tài khoản</Th>
                    <Th>Gói dịch vụ</Th>
                    <Th>Số tiền</Th>
                    <Th>Phương thức</Th>
                    <Th>Trạng thái</Th>
                    <Th>Ngày tạo</Th>
                    <Th>Thanh toán lúc</Th>
                  </tr>
                </thead>
                <tbody>
                  {data.content.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50/60">
                      <Td>
                        <p className="font-mono text-xs font-semibold text-slate-900">{tx.orderCode}</p>
                        <p className="font-mono text-[11px] text-slate-500">{tx.gatewayTransactionId || "—"}</p>
                      </Td>
                      <Td className="font-mono text-xs">#{tx.userId}</Td>
                      <Td className="font-medium text-slate-800">{tx.planName}</Td>
                      <Td className="whitespace-nowrap font-semibold text-slate-900">{formatVND(tx.amountVnd)}</Td>
                      <Td><Badge>{PAYMENT_METHOD[tx.paymentMethod] || tx.paymentMethod}</Badge></Td>
                      <Td><StatusBadge map={PAY_STATUS} value={tx.status} /></Td>
                      <Td className="whitespace-nowrap text-xs text-slate-500">{formatDateTime(tx.createdAt)}</Td>
                      <Td className="whitespace-nowrap text-xs text-slate-500">{tx.paidAt ? formatDateTime(tx.paidAt) : "—"}</Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Card>
          )}
          <PortalPagination className="mt-5" page={page} totalPages={data.totalPages || 0} onPageChange={changePage} />
        </>
      )}
    </>
  );
}
