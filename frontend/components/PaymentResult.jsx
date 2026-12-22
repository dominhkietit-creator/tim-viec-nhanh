"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { CreditCard } from "lucide-react";
import { apiRequest } from "@/lib/apiClient";
import { formatDate, formatVND, PAY_STATUS, PAYMENT_METHOD } from "@/lib/format";
import { syncFromBackend, useStore } from "@/lib/store";
import CareerPage from "./CareerPage";

export default function PaymentResult() {
  const code = useSearchParams().get("orderCode");
  const ready = useStore((s) => s.ready);
  const session = useStore((s) => s.session);
  const next = code ? `/pricing/result?orderCode=${encodeURIComponent(code)}` : "/pricing/result";

  return <CareerPage icon={CreditCard} title="Trạng thái thanh toán"><section className="tvn-panel max-w-xl space-y-4">
    {!ready ? <p role="status">Đang tải phiên…</p> :
      !session ? <Link href={`/login?next=${encodeURIComponent(next)}`} className="tvn-primary">Đăng nhập để xem đơn</Link> :
      !code ? <p>Chưa có mã đơn thanh toán.</p> :
      <Order key={`${session.id}:${code}`} code={code} session={session} />}
    <p><Link href="/pricing" className="text-blue-800 underline">Về gói dịch vụ</Link></p>
  </section></CareerPage>;
}

function Order({ code, session }) {
  const path = `/api/payments/me/${encodeURIComponent(code)}`;
  const { accessToken } = session;
  const [detail, setDetail] = useState(null);
  const [subscription, setSubscription] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const options = { session: { accessToken }, signal: controller.signal };
    apiRequest(path, options).then(async (result) => {
      if (controller.signal.aborted) return;
      setDetail(result);
      if (result.transaction.status === "PAID") {
        const current = await apiRequest("/api/subscriptions/me", options);
        if (!controller.signal.aborted) setSubscription(current);
      }
    }).catch((failure) => { if (!controller.signal.aborted) setError(failure.message); })
      .finally(() => { if (!controller.signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, [path, accessToken, revision]);

  function refresh() {
    setError("");
    setBusy(true);
    setRevision((value) => value + 1);
  }

  async function confirm(resultCode) {
    setError("");
    setBusy(true);
    try {
      await apiRequest("/api/payments/sandbox/simulate", { session, method: "POST", body: { orderCode: code, resultCode } });
      setRevision((value) => value + 1);
      void syncFromBackend(session);
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  }

  const order = detail?.transaction;
  return <>
    {error && <p role="alert" className="text-red-800">{error}</p>}
    {!order && !error && <p role="status">Đang tải đơn…</p>}
    {order && <>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
        <dt>Mã đơn</dt><dd className="font-mono">{order.orderCode}</dd>
        <dt>Gói</dt><dd>{order.planName}</dd>
        <dt>Số tiền</dt><dd>{formatVND(order.amountVnd)}</dd>
        <dt>Phương thức</dt><dd>{PAYMENT_METHOD[order.paymentMethod] || order.paymentMethod}</dd>
        <dt>Trạng thái</dt><dd aria-live="polite" className="font-semibold">{PAY_STATUS[order.status]?.label || order.status}</dd>
      </dl>
      {order.status === "PENDING" && order.paymentMethod === "SANDBOX" && detail.sandboxEnabled && <>
        <p className="text-sm text-slate-600">Chọn kết quả thanh toán thử nghiệm. Sandbox không thu tiền.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy} className="tvn-primary" onClick={() => confirm("SUCCESS")}>Xác nhận thành công</button>
          <button type="button" disabled={busy} className="tvn-secondary" onClick={() => confirm("FAILED")}>Xác nhận thất bại</button>
        </div>
      </>}
      {order.status === "PAID" && <div role="status" className="rounded-lg bg-emerald-50 p-3 text-emerald-900">
        <p>Thanh toán thành công.</p>
        {subscription && <p>Gói hiện tại: <strong>{subscription.planName || subscription.planCode}</strong>{subscription.endDate ? ` · Hiệu lực đến ${formatDate(subscription.endDate)}` : ""}</p>}
      </div>}
      {order.status === "FAILED" && <p role="status" className="rounded-lg bg-red-50 p-3 text-red-900">Thanh toán thất bại. Giao dịch này không kích hoạt gói.</p>}
    </>}
    {(order || error) && <button type="button" className="tvn-secondary" onClick={refresh} disabled={busy}>Cập nhật trạng thái</button>}
  </>;
}
