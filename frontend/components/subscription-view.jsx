"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Crown, CreditCard, RefreshCw, Receipt } from "lucide-react";
import { Badge, Button, Card, CardHeader, Modal, PageHeader, ProgressBar, StatusBadge, Table, Td, Th, ProBadge } from "@/components/ui";
import { useStore, createCheckout, interviewQuota, recruiterQuota } from "@/lib/store";
import { useSession, useMyPlan, useMySub } from "@/lib/hooks";
import { formatVND, formatDate, formatDateTime, PAY_STATUS, PAYMENT_METHOD, cx } from "@/lib/format";

export function SubscriptionView({ role }) {
  const session = useSession();
  const router = useRouter();
  const myPlan = useMyPlan();
  const sub = useMySub();
  const plans = useStore((s) => s.plans);
  const txAll = useStore((s) => s.transactions);
  const [target, setTarget] = useState(null);
  const [checkoutPending, setCheckoutPending] = useState(false);

  const txs = useMemo(() => txAll.filter((t) => t.userId === session.id), [txAll, session.id]);
  const options = plans.filter((p) => p.isActive && p.targetRole === role);
  const iq = interviewQuota(session.id);
  const rq = recruiterQuota(session.id);

  const closeModal = () => { if (!checkoutPending) setTarget(null); };
  const pay = async () => {
    setCheckoutPending(true);
    try {
      const tx = await createCheckout(session.id, target.code);
      if (tx?.orderCode) router.push(`/pricing/result?orderCode=${encodeURIComponent(tx.orderCode)}`);
    } finally { setCheckoutPending(false); }
  };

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
                <Td className="font-mono text-xs"><Link className="underline" href={`/pricing/result?orderCode=${encodeURIComponent(t.orderCode)}`}>{t.orderCode}</Link></Td>
                <Td>{plans.find((p) => p.code === t.planCode)?.name}</Td>
                <Td>{formatVND(t.amountVnd)}</Td>
                <Td>{PAYMENT_METHOD[t.paymentMethod]}</Td>
                <Td><StatusBadge map={PAY_STATUS} value={t.status} /></Td>
                <Td className="whitespace-nowrap text-xs text-slate-500">{formatDateTime(t.createdAt)}</Td>
              </tr>))}</tbody>
          </Table>
        )}
      </Card>

      <Modal open={!!target} onClose={closeModal} size="md" title="Xác nhận thanh toán Sandbox" description={target?.name}
        footer={<><Button variant="secondary" onClick={closeModal} disabled={checkoutPending}>Hủy</Button><Button icon={CreditCard} onClick={pay} disabled={checkoutPending}>Tạo đơn {target && formatVND(target.priceVnd)}</Button></>}>
        <p className="text-sm text-slate-600">Đây là giao dịch thử nghiệm. Sandbox không thu tiền.</p>
      </Modal>
    </>
  );
}
