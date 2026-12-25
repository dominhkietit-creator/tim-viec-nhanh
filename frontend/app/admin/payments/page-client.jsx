"use client";

import { useEffect, useState } from "react";
import { Eye, RotateCcw, Search, Wallet } from "lucide-react";
import {
  Badge, Button, Card, Input, PageHeader, PortalDrawer, PortalEmptyState, PortalErrorState,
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
  const [detailTx, setDetailTx] = useState(null);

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
          <div
            role="note"
            data-testid="admin-payments-sandbox-summary"
            className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/90 bg-slate-50/80 px-4 py-2.5 text-xs text-slate-600"
          >
            <span>
              Tổng giao dịch khớp lọc: <strong className="text-slate-900">{data.totalElements ?? (data.content?.length || 0)}</strong>
              {" · "}Đã thanh toán trên trang: <strong className="text-emerald-700">{(data.content || []).filter((t) => t.status === "PAID" || t.status === "SUCCESS").length}</strong>
              {" · "}Chờ / Khác: <strong className="text-amber-700">{(data.content || []).filter((t) => t.status !== "PAID" && t.status !== "SUCCESS").length}</strong>
            </span>
            <span className="rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#0369A1]">
              Dữ liệu đối soát Sandbox (không tính doanh thu thật)
            </span>
          </div>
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
                    <Th className="whitespace-nowrap">Mã đơn & mã cổng</Th>
                    <Th className="whitespace-nowrap">Tài khoản</Th>
                    <Th className="whitespace-nowrap">Gói dịch vụ</Th>
                    <Th className="whitespace-nowrap">Số tiền</Th>
                    <Th className="whitespace-nowrap">Phương thức</Th>
                    <Th className="whitespace-nowrap">Trạng thái</Th>
                    <Th className="whitespace-nowrap">Ngày tạo</Th>
                    <Th className="whitespace-nowrap">Thanh toán lúc</Th>
                    <Th className="sticky right-0 whitespace-nowrap bg-slate-50 text-right shadow-[-6px_0_10px_-6px_rgba(15,23,42,0.1)]">Chi tiết</Th>
                  </tr>
                </thead>
                <tbody>
                  {data.content.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50/60">
                      <Td>
                        <button
                          type="button"
                          onClick={() => setDetailTx(tx)}
                          className="text-left font-mono text-xs font-semibold text-slate-900 hover:text-primary-700"
                        >
                          {tx.orderCode}
                        </button>
                        <p className="font-mono text-[11px] text-slate-500">{tx.gatewayTransactionId || "—"}</p>
                      </Td>
                      <Td className="font-mono text-xs">#{tx.userId}</Td>
                      <Td className="font-medium text-slate-800">{tx.planName}</Td>
                      <Td className="whitespace-nowrap font-semibold text-slate-900">{formatVND(tx.amountVnd)}</Td>
                      <Td><Badge>{PAYMENT_METHOD[tx.paymentMethod] || tx.paymentMethod}</Badge></Td>
                      <Td><StatusBadge map={PAY_STATUS} value={tx.status} /></Td>
                      <Td className="whitespace-nowrap text-xs text-slate-500">{formatDateTime(tx.createdAt)}</Td>
                      <Td className="whitespace-nowrap text-xs text-slate-500">{tx.paidAt ? formatDateTime(tx.paidAt) : "—"}</Td>
                      <Td className="sticky right-0 whitespace-nowrap bg-white text-right shadow-[-6px_0_10px_-6px_rgba(15,23,42,0.08)]">
                        <Button size="sm" variant="secondary" icon={Eye} onClick={() => setDetailTx(tx)}>
                          Xem
                        </Button>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Card>
          )}
          <PortalPagination className="mt-5" page={page} totalPages={data.totalPages || 0} onPageChange={changePage} />
        </>
      )}

      <PortalDrawer
        open={Boolean(detailTx)}
        onClose={() => setDetailTx(null)}
        title={detailTx ? `Giao dịch ${detailTx.orderCode}` : ""}
        description={detailTx ? `${detailTx.planName || "Gói dịch vụ"} · Tài khoản #${detailTx.userId}` : ""}
      >
        {detailTx && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Trạng thái giao dịch</span>
              <StatusBadge map={PAY_STATUS} value={detailTx.status} />
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs space-y-2">
              <div className="flex justify-between gap-2"><span className="text-slate-500">Mã đơn hàng</span><span className="font-mono font-semibold text-slate-900">{detailTx.orderCode}</span></div>
              <div className="flex justify-between gap-2"><span className="text-slate-500">Mã cổng thanh toán</span><span className="font-mono text-slate-800">{detailTx.gatewayTransactionId || "Chưa phát sinh"}</span></div>
              <div className="flex justify-between gap-2"><span className="text-slate-500">Giá trị giao dịch</span><span className="font-semibold text-slate-900">{formatVND(detailTx.amountVnd)}</span></div>
              <div className="flex justify-between gap-2"><span className="text-slate-500">Phương thức</span><span>{PAYMENT_METHOD[detailTx.paymentMethod] || detailTx.paymentMethod}</span></div>
              <div className="flex justify-between gap-2"><span className="text-slate-500">Gói liên quan</span><span className="font-medium text-slate-900">{detailTx.planName || "—"}</span></div>
              <div className="flex justify-between gap-2"><span className="text-slate-500">Thời điểm tạo</span><span>{formatDateTime(detailTx.createdAt)}</span></div>
              <div className="flex justify-between gap-2"><span className="text-slate-500">Thời điểm thanh toán</span><span>{detailTx.paidAt ? formatDateTime(detailTx.paidAt) : "—"}</span></div>
            </div>
            <p className="text-xs text-slate-500">
              Dữ liệu hiển thị trực tiếp từ Subscription Service phục vụ đối soát. Mọi thao tác hoàn tiền cần được thực hiện qua quy trình đối soát có xác nhận.
            </p>
          </div>
        )}
      </PortalDrawer>
    </>
  );
}
