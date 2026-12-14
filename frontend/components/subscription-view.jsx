"use client";

import { useMemo, useState } from "react";
import { Check, Crown, CreditCard, ShieldCheck, Loader2, CheckCircle2, XCircle, RefreshCw, FileWarning, Receipt } from "lucide-react";
import { Alert, Badge, Button, Card, CardHeader, Modal, PageHeader, ProgressBar, Select, StatusBadge, Table, Td, Th, ProBadge } from "@/components/ui";
import { useStore, createCheckout, simulateWebhook, interviewQuota, recruiterQuota } from "@/lib/store";
import { useSession, useMyPlan, useMySub } from "@/lib/hooks";
import { formatVND, formatDate, formatDateTime, PAY_STATUS, PAYMENT_METHOD, cx } from "@/lib/format";

export function SubscriptionView({ role }) {
  const session = useSession();
  const myPlan = useMyPlan();
  const sub = useMySub();
  const plans = useStore((s) => s.plans);
  const txAll = useStore((s) => s.transactions);
  const [target, setTarget] = useState(null);
  const [method, setMethod] = useState("SANDBOX");
  const [orderCode, setOrderCode] = useState(null);

  const txs = useMemo(() => txAll.filter((t) => t.userId === session.id), [txAll, session.id]);
  const order = txAll.find((t) => t.orderCode === orderCode);
  const options = plans.filter((p) => p.isActive && p.targetRole === role);
  const iq = interviewQuota(session.id);
  const rq = recruiterQuota(session.id);

  const closeModal = () => { setTarget(null); setOrderCode(null); setMethod("SANDBOX"); };
  const pay = async () => { const tx = await createCheckout(session.id, target.code, method); if (tx?.orderCode) setOrderCode(tx.orderCode); };

  return (
    <>
      <PageHeader eyebrow="Gói dịch vụ" title="Gói dịch vụ & thanh toán" description="Quyền lợi chỉ được kích hoạt sau khi Backend xác minh Webhook hợp lệ từ cổng thanh toán." />

      <Card className="mb-6 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm text-slate-500">Gói hiện tại</p>
            <p className="mt-1 flex items-center gap-2 text-xl font-bold text-slate-900">{myPlan?.name || "Chưa đăng ký gói nào"}{myPlan && myPlan.priceVnd > 0 && <ProBadge />}</p>
            {sub?.endDate && <p className="mt-1 text-sm text-slate-500">Hiệu lực đến {formatDate(sub.endDate)}</p>}
          </div>
          {role === "CANDIDATE" ? (
            <div className="grid min-w-64 gap-3 text-sm">
              <div><div className="mb-1 flex justify-between text-xs text-slate-500"><span>Phiên phỏng vấn AI</span><span>{iq.used}/{iq.max}</span></div><ProgressBar value={iq.used} max={iq.max || 1} /></div>
              <p className="text-xs text-slate-500">AI Credits: <strong className="text-slate-800">{iq.credits}</strong> · Top matching: <strong className="text-slate-800">{myPlan?.maxMatchResults}</strong></p>
            </div>
          ) : (
            <div className="min-w-64 text-sm"><div className="mb-1 flex justify-between text-xs text-slate-500"><span>Lượt xem hồ sơ ứng viên</span><span>{rq.used}/{rq.max}</span></div><ProgressBar value={rq.used} max={rq.max || 1} tone={rq.max && rq.used >= rq.max ? "danger" : "primary"} /></div>
          )}
        </div>
      </Card>

      <div className="grid gap-5 md:grid-cols-2">
        {options.map((p) => {
          const current = myPlan?.code === p.code;
          return (
            <Card key={p.code} className={cx("flex flex-col p-6", p.priceVnd > 0 && "ring-2 ring-primary-500")}>
              <div className="flex items-center justify-between"><h3 className="text-lg font-bold text-slate-900">{p.name}</h3>{current && <Badge tone="success">Đang dùng</Badge>}</div>
              <p className="mt-2 text-3xl font-extrabold text-slate-900">{p.priceVnd ? formatVND(p.priceVnd) : "0đ"}<span className="text-sm font-medium text-slate-500">{p.durationDays ? ` / ${p.durationDays} ngày` : ""}</span></p>
              <ul className="mt-4 flex-1 space-y-2 text-sm text-slate-600">{p.features.map((f) => <li key={f} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-primary-500" />{f}</li>)}</ul>
              {p.priceVnd > 0 ? (
                <Button className="mt-5 w-full" icon={current ? RefreshCw : Crown} onClick={() => setTarget(p)}>{current ? "Gia hạn" : "Nâng cấp"}</Button>
              ) : <Button className="mt-5 w-full" variant="secondary" disabled>{current ? "Gói mặc định" : "Miễn phí"}</Button>}
            </Card>
          );
        })}
      </div>

      <Card className="mt-6">
        <CardHeader title="Lịch sử giao dịch" action={<Receipt className="size-4 text-slate-400" />} />
        {txs.length === 0 ? <p className="p-6 text-sm text-slate-500">Chưa có giao dịch.</p> : (
          <Table>
            <thead><tr><Th>Mã đơn</Th><Th>Gói</Th><Th>Số tiền</Th><Th>Kênh</Th><Th>Trạng thái</Th><Th>Thời gian</Th></tr></thead>
            <tbody>{txs.map((t) => (
              <tr key={t.id}>
                <Td className="font-mono text-xs">{t.orderCode}</Td>
                <Td>{plans.find((p) => p.code === t.planCode)?.name}</Td>
                <Td>{formatVND(t.amountVnd)}</Td>
                <Td>{PAYMENT_METHOD[t.paymentMethod]}</Td>
                <Td><StatusBadge map={PAY_STATUS} value={t.status} /></Td>
                <Td className="whitespace-nowrap text-xs text-slate-500">{formatDateTime(t.createdAt)}</Td>
              </tr>))}</tbody>
          </Table>
        )}
      </Card>

      <Modal open={!!target} onClose={closeModal} size="md" title={order ? "Hoàn tất thanh toán" : "Xác nhận thanh toán"} description={target?.name}
        footer={!order ? <><Button variant="secondary" onClick={closeModal}>Hủy</Button><Button icon={CreditCard} onClick={pay}>Thanh toán {target && formatVND(target.priceVnd)}</Button></> : order.status !== "PENDING" ? <Button onClick={closeModal}>Đóng</Button> : null}>
        {!order && target && (
          <div className="space-y-4">
            <dl className="space-y-2 rounded-xl bg-slate-50 p-4 text-sm">
              <div className="flex justify-between"><dt className="text-slate-500">Gói</dt><dd className="font-medium">{target.name}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Thời hạn</dt><dd className="font-medium">{target.durationDays} ngày</dd></div>
              <div className="flex justify-between border-t border-slate-200 pt-2"><dt className="text-slate-500">Tổng cộng</dt><dd className="font-bold text-slate-900">{formatVND(target.priceVnd)}</dd></div>
            </dl>
            <Select label="Phương thức" value={method} onChange={(e) => setMethod(e.target.value)} hint="Bản MVP chỉ bật Sandbox. VNPay/MoMo sẽ mở khi đủ điều kiện pháp lý.">
              <option value="SANDBOX">Sandbox (thử nghiệm)</option><option value="VNPAY" disabled>VNPay – chưa mở</option><option value="MOMO" disabled>MoMo – chưa mở</option>
            </Select>
          </div>
        )}
        {order && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between rounded-xl bg-slate-50 p-4"><div><p className="text-xs text-slate-500">Mã đơn hàng (khóa idempotency)</p><p className="font-mono font-semibold">{order.orderCode}</p></div><StatusBadge map={PAY_STATUS} value={order.status} /></div>
            {order.status === "PENDING" && (
              <>
                <div className="flex items-center gap-3 text-slate-600"><Loader2 className="size-5 animate-spin text-primary-500" />Đang chờ cổng thanh toán (Sandbox) gọi Webhook về hệ thống…</div>
                <Alert tone="info" title="Khu vực giả lập cổng thanh toán"><ShieldCheck className="mr-1 inline size-4" />Frontend không thể tự đổi trạng thái sang PAID. Hãy bấm giả lập Webhook bên dưới.</Alert>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Button icon={CheckCircle2} onClick={() => simulateWebhook(order.orderCode, "PAID")}>Webhook: thành công</Button>
                  <Button variant="secondary" icon={XCircle} onClick={() => simulateWebhook(order.orderCode, "FAILED")}>Webhook: thất bại</Button>
                  <Button variant="dangerSoft" icon={FileWarning} className="sm:col-span-2" onClick={() => simulateWebhook(order.orderCode, "PAID", { validSignature: false })}>Webhook sai chữ ký (E1)</Button>
                </div>
              </>
            )}
            {order.status === "PAID" && (
              <>
                <Alert tone="success" title="Thanh toán thành công">Gói đã được kích hoạt và quyền lợi đã được cấp.</Alert>
                <Button variant="secondary" size="sm" icon={RefreshCw} onClick={() => simulateWebhook(order.orderCode, "PAID")}>Gửi lại Webhook (kiểm tra chống trùng lặp)</Button>
              </>
            )}
            {order.status === "FAILED" && <Alert tone="danger" title="Thanh toán thất bại">Gói chưa được kích hoạt. Bạn có thể thử thanh toán lại.</Alert>}
          </div>
        )}
      </Modal>
    </>
  );
}
