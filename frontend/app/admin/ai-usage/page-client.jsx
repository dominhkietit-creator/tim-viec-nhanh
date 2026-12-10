"use client";

import { useMemo } from "react";
import { BarChart, Card, CardHeader, PageHeader, ProgressBar, Table, Td, Th, StatCard, Badge } from "@/components/ui";
import { Cpu, Coins, Hash } from "lucide-react";
import { useStore } from "@/lib/store";
import { FEATURE_TYPE, formatDateTime } from "@/lib/format";

export default function AdminAiUsage() {
  const logs = useStore((s) => s.usageLogs);
  const users = useStore((s) => s.users);
  const total = logs.reduce((a, l) => a + l.estimatedCostUsd, 0);
  const tokens = logs.reduce((a, l) => a + l.promptTokens + l.completionTokens, 0);
  const budget = 60;
  const byFeature = useMemo(() => Object.keys(FEATURE_TYPE).map((f) => { const ls = logs.filter((l) => l.featureType === f); return { f, n: ls.length, cost: ls.reduce((a, l) => a + l.estimatedCostUsd, 0) }; }), [logs]);
  return (
    <>
      <PageHeader eyebrow="Quản trị" title="AI & chi phí" description="Theo dõi token và chi phí ước tính theo tính năng để giữ trong trần ngân sách MVP." />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard icon={Cpu} label="Lượt gọi AI" value={logs.length} tone="primary" />
        <StatCard icon={Hash} label="Tổng token" value={tokens.toLocaleString("vi-VN")} tone="neutral" />
        <StatCard icon={Coins} label="Chi phí ước tính" value={`$${total.toFixed(3)}`} hint={`Trần $${budget}`} tone="danger" />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="p-5">
          <h3 className="text-sm font-semibold text-slate-900">Ngân sách đã dùng</h3>
          <ProgressBar className="mt-3" value={total} max={budget} label="Ngân sách AI" />
          <p className="mt-2 text-xs text-slate-500">{((total / budget) * 100).toFixed(2)}% trần chi phí</p>
          <div className="mt-5 space-y-3">{byFeature.map((x) => <div key={x.f} className="flex items-center justify-between text-sm"><span className="text-slate-600">{FEATURE_TYPE[x.f]}</span><span className="text-slate-900"><strong>{x.n}</strong> lượt · ${x.cost.toFixed(3)}</span></div>)}</div>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader title="Nhật ký gần đây" />
          <Table className="min-w-[640px]">
            <thead><tr><Th>Thời gian</Th><Th>Người dùng</Th><Th>Tính năng</Th><Th>Token (vào/ra)</Th><Th>Chi phí</Th></tr></thead>
            <tbody>{logs.slice(0, 12).map((l) => (
              <tr key={l.id}>
                <Td className="whitespace-nowrap text-xs text-slate-500">{formatDateTime(l.createdAt)}</Td>
                <Td>{users.find((u) => u.id === l.userId)?.fullName || `#${l.userId}`}</Td>
                <Td><Badge tone="primary">{FEATURE_TYPE[l.featureType]}</Badge></Td>
                <Td className="text-xs">{l.promptTokens} / {l.completionTokens}</Td>
                <Td className="font-mono text-xs">${l.estimatedCostUsd.toFixed(4)}</Td>
              </tr>))}</tbody>
          </Table>
        </Card>
      </div>
    </>
  );
}
