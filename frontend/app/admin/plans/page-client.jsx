"use client";

import { Badge, Card, PageHeader, Table, Td, Th, Toggle } from "@/components/ui";
import { useStore, updatePlan, toast, refreshAdminData } from "@/lib/store";
import { formatVND, ROLE_LABEL } from "@/lib/format";
import { AdminDataStatus } from "@/components/admin-data-status";

const cell = "w-20 rounded-lg border-0 py-1.5 px-2 text-sm ring-1 ring-inset ring-slate-300";

export default function AdminPlans() {
  const plans = useStore((s) => s.plans);
  const status = useStore((s) => s.dataStatus.plans);
  const num = (id, k) => (e) => updatePlan(id, { [k]: Math.max(0, Number(e.target.value) || 0) });
  return (
    <>
      <PageHeader eyebrow="Quản trị" title="Cấu hình gói dịch vụ" description="Quyền lợi được quản lý động theo bảng subscription_plans – thay đổi áp dụng ngay cho kiểm tra hạn mức." />
      <AdminDataStatus status={status} onRetry={refreshAdminData} />
      {status && !status.loading && !status.error && <>
      <Card>
        <Table className="min-w-[1000px]">
          <thead><tr><Th>Gói</Th><Th>Đối tượng</Th><Th>Giá (đ)</Th><Th>Top Match</Th><Th>Auto</Th><Th>Mẫu Pro</Th><Th>PV AI/tháng</Th><Th>Credits</Th><Th>Xem HS B2B</Th><Th>Mở bán</Th></tr></thead>
          <tbody>{plans.map((p) => (
            <tr key={p.id}>
              <Td><p className="font-medium text-slate-900">{p.name}</p><p className="font-mono text-[11px] text-slate-400">{p.code}</p></Td>
              <Td><Badge>{ROLE_LABEL[p.targetRole]}</Badge></Td>
              <Td><input aria-label="Giá" type="number" className="w-28 rounded-lg border-0 px-2 py-1.5 text-sm ring-1 ring-inset ring-slate-300" value={p.priceVnd} onChange={num(p.id, "priceVnd")} /><p className="mt-1 text-[11px] text-slate-400">{formatVND(p.priceVnd)}</p></Td>
              <Td><input aria-label="Top match" type="number" className={cell} value={p.maxMatchResults} onChange={num(p.id, "maxMatchResults")} /></Td>
              <Td><Toggle checked={p.autoRematchEnabled} onChange={(v) => updatePlan(p.id, { autoRematchEnabled: v })} label="Tự động tính lại" /></Td>
              <Td><Toggle checked={p.allowPremiumCvTemplates} onChange={(v) => updatePlan(p.id, { allowPremiumCvTemplates: v })} label="Mẫu CV Premium" /></Td>
              <Td><input aria-label="Phiên PV" type="number" className={cell} value={p.monthlyAiInterviews} onChange={num(p.id, "monthlyAiInterviews")} /></Td>
              <Td><input aria-label="Credits" type="number" className={cell} value={p.bonusAiCredits} onChange={num(p.id, "bonusAiCredits")} /></Td>
              <Td><input aria-label="Lượt xem" type="number" className={cell} value={p.maxCandidateDiscoveryViews} onChange={num(p.id, "maxCandidateDiscoveryViews")} /></Td>
              <Td><Toggle checked={p.isActive} onChange={(v) => { updatePlan(p.id, { isActive: v }); toast(v ? "Đã mở bán gói." : "Đã ngừng bán gói.", "info"); }} label="Mở bán" /></Td>
            </tr>))}</tbody>
        </Table>
      </Card>
      </>}
    </>
  );
}
