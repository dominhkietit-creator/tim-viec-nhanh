"use client";

import { useEffect, useState } from "react";
import { PageHeader, Table, Td, Th } from "@/components/ui";
import { apiRequest } from "@/lib/apiClient";
import { useStore } from "@/lib/store";
import { formatDateTime, formatVND, PAYMENT_METHOD, PAY_STATUS } from "@/lib/format";

export default function AdminPayments() {
  const accessToken = useStore((s) => s.session?.accessToken);
  const [filters, setFilters] = useState({});
  const [page, setPage] = useState(0);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!accessToken) return;
    const controller = new AbortController();
    const query = new URLSearchParams({ ...filters, page: String(page) });
    apiRequest(`/api/admin/payments?${query}`, { session: { accessToken }, signal: controller.signal })
      .then((result) => { if (!controller.signal.aborted) setData(result); })
      .catch((failure) => { if (!controller.signal.aborted) setError(failure.message); });
    return () => controller.abort();
  }, [accessToken, filters, page]);

  function search(event) {
    event.preventDefault();
    const entries = [...new FormData(event.currentTarget)].map(([key, value]) => [key, value.trim()]);
    setData(null);
    setError("");
    setPage(0);
    setFilters(Object.fromEntries(entries.filter(([, value]) => value)));
  }

  function go(target) {
    setData(null);
    setError("");
    setPage(target);
  }

  return <>
    <PageHeader title="Đối soát giao dịch" description="Tra cứu giao dịch đã ghi nhận, trạng thái thanh toán và mã tham chiếu của cổng thanh toán." />
    <form onSubmit={search} className="tvn-panel mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <label className="grid gap-1 text-sm">Mã đơn <input className="tvn-input" name="orderCode" maxLength={80} /></label>
      <label className="grid gap-1 text-sm">Mã giao dịch của cổng <input className="tvn-input" name="gatewayTransactionId" maxLength={120} /></label>
      <label className="grid gap-1 text-sm">Mã tài khoản <input className="tvn-input" name="userId" type="number" min={1} step={1} /></label>
      <label className="grid gap-1 text-sm">Trạng thái <select className="tvn-input" name="status"><option value="">Tất cả</option>{Object.entries(PAY_STATUS).map(([code, option]) => <option key={code} value={code}>{option.label}</option>)}</select></label>
      <label className="grid gap-1 text-sm">Phương thức <select className="tvn-input" name="method"><option value="">Tất cả</option>{Object.entries(PAYMENT_METHOD).map(([code, label]) => <option key={code} value={code}>{label}</option>)}</select></label>
      <button className="tvn-primary self-end justify-self-start">Tra cứu</button>
    </form>
    {error && <p role="alert" className="text-red-700">{error}</p>}
    {!data && !error && <p role="status">Đang tải giao dịch…</p>}
    {data && <>
      <p className="mb-3" role="status">{data.totalElements} giao dịch</p>
      {!data.content.length ? <p className="tvn-panel">Không có giao dịch phù hợp.</p> : <div className="tvn-panel">
        <Table className="min-w-[800px]">
          <thead><tr><Th>Mã đơn và mã cổng</Th><Th>Tài khoản</Th><Th>Gói</Th><Th>Số tiền</Th><Th>Phương thức</Th><Th>Trạng thái</Th><Th>Ngày tạo</Th><Th>Thanh toán lúc</Th></tr></thead>
          <tbody>{data.content.map((tx) => <tr key={tx.id}>
            <Td><p className="font-mono">{tx.orderCode}</p><p className="text-xs text-slate-600">{tx.gatewayTransactionId || "—"}</p></Td>
            <Td>#{tx.userId}</Td><Td>{tx.planName}</Td><Td>{formatVND(tx.amountVnd)}</Td>
            <Td>{PAYMENT_METHOD[tx.paymentMethod] || tx.paymentMethod}</Td><Td>{PAY_STATUS[tx.status]?.label || tx.status}</Td>
            <Td>{formatDateTime(tx.createdAt)}</Td><Td>{tx.paidAt ? formatDateTime(tx.paidAt) : "—"}</Td>
          </tr>)}</tbody>
        </Table>
      </div>}
      {data.totalPages > 1 && <nav aria-label="Phân trang giao dịch" className="mt-5 flex items-center gap-3">
        <button type="button" className="tvn-secondary" disabled={page === 0} onClick={() => go(page - 1)}>Trang trước</button>
        <span>Trang {page + 1} / {data.totalPages}</span>
        <button type="button" className="tvn-secondary" disabled={page + 1 >= data.totalPages} onClick={() => go(page + 1)}>Trang sau</button>
      </nav>}
    </>}
  </>;
}
