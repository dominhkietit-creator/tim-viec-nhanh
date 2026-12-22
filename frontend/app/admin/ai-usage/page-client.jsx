"use client";
import { useEffect, useState } from "react";
import { Card, PageHeader, Table, Td, Th, StatCard } from "@/components/ui";
import { Cpu, Coins, Hash } from "lucide-react";
import { useStore } from "@/lib/store";
import { FEATURE_TYPE, formatDateTime } from "@/lib/format";
import { apiRequest } from "@/lib/apiClient";

export default function AdminAiUsage() {
  const accessToken = useStore((s) => s.session?.accessToken);
  const [usage, setUsage] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    const options = { session: { accessToken } };
    Promise.all([
      apiRequest("/api/admin/ai/usage?size=20", options),
      apiRequest("/api/admin/ai/usage/stats", options),
    ]).then(([page, stats]) => { if (active) setUsage({ logs: page.content, stats }); })
      .catch((failure) => { if (active) setError(failure.message); });
    return () => { active = false; };
  }, [accessToken]);
  return <>
    <PageHeader title="Sử dụng AI" description="Thống kê sử dụng và chi phí API ước tính trong 30 ngày." />
    {error && <p role="alert" className="text-red-700">{error}</p>}
    {!usage && !error && <p role="status">Đang tải thống kê…</p>}
    {usage && <>
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard icon={Cpu} label="Lượt gọi AI" value={usage.stats.calls} />
        <StatCard icon={Hash} label="Tổng token" value={(usage.stats.promptTokens + usage.stats.completionTokens).toLocaleString("vi-VN")} />
        <StatCard icon={Coins} label="Chi phí ước tính" value={`$${Number(usage.stats.estimatedCostUsd).toFixed(3)}`} />
      </div>
      <Card className="mt-5"><Table>
        <thead><tr><Th>Thời gian</Th><Th>Người dùng</Th><Th>Tính năng</Th><Th>Engine</Th><Th>Token vào / ra</Th></tr></thead>
        <tbody>{usage.logs.map((item) => <tr key={item.id}>
          <Td>{formatDateTime(item.createdAt)}</Td><Td>#{item.userId}</Td>
          <Td>{FEATURE_TYPE[item.featureType] || item.featureType}</Td><Td>{item.modelName}</Td>
          <Td>{item.promptTokens} / {item.completionTokens}</Td>
        </tr>)}</tbody>
      </Table>{!usage.logs.length && <p className="p-4">Chưa có nhật ký AI.</p>}</Card>
    </>}
  </>;
}
