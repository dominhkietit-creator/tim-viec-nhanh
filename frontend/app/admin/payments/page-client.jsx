"use client";

import { useState } from "react";
import { Braces } from "lucide-react";
import { Button, Card, Modal, PageHeader, StatusBadge, Table, Td, Th, Alert } from "@/components/ui";
import { useStore } from "@/lib/store";
import { PAY_STATUS, PAYMENT_METHOD, formatVND, formatDateTime } from "@/lib/format";

export default function AdminPayments() {
  const tx = useStore((s) => s.transactions);
  const users = useStore((s) => s.users);
  const [open, setOpen] = useState(null);
  return (
    <>
      <PageHeader eyebrow="Quản trị" title="Giao dịch & đối soát" description="Chuyển sang PAID bắt buộc qua xác thực chữ ký Webhook; order_code là khóa chống xử lý trùng." />
      <Card>
        <Table className="min-w-[860px]">
          <thead><tr><Th>Mã đơn</Th><Th>Người dùng</Th><Th>Gói</Th><Th>Số tiền</Th><Th>Kênh</Th><Th>Trạng thái</Th><Th>Thanh toán lúc</Th><Th>Webhook</Th></tr></thead>
          <tbody>{tx.map((t) => (
            <tr key={t.id}>
              <Td className="font-mono text-xs">{t.orderCode}</Td>
              <Td>{users.find((u) => u.id === t.userId)?.fullName || `#${t.userId}`}</Td>
              <Td className="text-xs">{t.planCode}</Td>
              <Td>{formatVND(t.amountVnd)}</Td>
              <Td>{PAYMENT_METHOD[t.paymentMethod]}</Td>
              <Td><StatusBadge map={PAY_STATUS} value={t.status} /></Td>
              <Td className="whitespace-nowrap text-xs text-slate-500">{formatDateTime(t.paidAt)}</Td>
              <Td><Button size="sm" variant="ghost" icon={Braces} disabled={!t.webhookPayload} onClick={() => setOpen(t)}>Xem</Button></Td>
            </tr>))}</tbody>
        </Table>
      </Card>
      <Modal open={!!open} onClose={() => setOpen(null)} title="Nội dung Webhook (kiểm toán)" description={open?.orderCode}>
        <pre className="overflow-x-auto rounded-xl bg-slate-900 p-4 text-xs leading-relaxed text-emerald-200">{JSON.stringify(open?.webhookPayload, null, 2)}</pre>
        <Alert tone="info" className="mt-4">Lưu nguyên văn callback giúp đối soát khi có khiếu nại.</Alert>
      </Modal>
    </>
  );
}
