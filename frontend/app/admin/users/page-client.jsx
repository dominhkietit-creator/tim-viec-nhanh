"use client";

import { useState } from "react";
import { Ban, RotateCcw, Search } from "lucide-react";
import { Avatar, Badge, Button, Card, PageHeader, StatusBadge, Table, Tabs, Td, Th } from "@/components/ui";
import { useStore, setUserStatus, refreshAdminData } from "@/lib/store";
import { ROLE_LABEL, USER_STATUS, formatDate } from "@/lib/format";
import { AdminDataStatus } from "@/components/admin-data-status";

export default function AdminUsers() {
  const users = useStore((s) => s.users);
  const status = useStore((s) => s.dataStatus.users);
  const [tab, setTab] = useState("ALL");
  const [q, setQ] = useState("");
  const shown = users.filter((u) => (tab === "ALL" || u.role === tab) && `${u.fullName} ${u.email}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <PageHeader eyebrow="Quản trị" title="Người dùng" description="Tài khoản bị khóa (BANNED) không thể đăng nhập." />
      <AdminDataStatus status={status} onRetry={refreshAdminData} />
      {status && !status.loading && !status.error && <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Tabs value={tab} onChange={setTab} tabs={[{ key: "ALL", label: "Tất cả", count: users.length }, ...Object.entries(ROLE_LABEL).map(([k, v]) => ({ key: k, label: v }))]} />
        <div className="relative"><Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-slate-400" /><input aria-label="Tìm người dùng" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm tên, email…" className="w-60 rounded-xl border-0 py-2 pl-9 pr-3 text-sm ring-1 ring-inset ring-slate-300" /></div>
      </div>
      <Card>
        <Table>
          <thead><tr><Th>Người dùng</Th><Th>Vai trò</Th><Th>Trạng thái</Th><Th>Ngày tạo</Th><Th className="text-right">Thao tác</Th></tr></thead>
          <tbody>{shown.map((u) => (
            <tr key={u.id}>
              <Td><div className="flex items-center gap-3"><Avatar name={u.fullName} size="sm" tone={u.role === "ADMIN" ? "danger" : "primary"} /><div><p className="font-medium text-slate-900">{u.fullName}</p><p className="text-xs text-slate-500">{u.email}</p></div></div></Td>
              <Td><Badge tone={u.role === "ADMIN" ? "danger" : "neutral"}>{ROLE_LABEL[u.role]}</Badge></Td>
              <Td><StatusBadge map={USER_STATUS} value={u.status} /></Td>
              <Td className="text-xs">{formatDate(u.createdAt)}</Td>
              <Td className="text-right">
                {u.role !== "ADMIN" && (u.status === "BANNED" ? <Button size="sm" variant="secondary" icon={RotateCcw} onClick={() => setUserStatus(u.id, "ACTIVE")}>Mở khóa</Button> : <Button size="sm" variant="dangerSoft" icon={Ban} onClick={() => setUserStatus(u.id, "BANNED")}>Khóa</Button>)}
              </Td>
            </tr>))}</tbody>
        </Table>
      </Card>
      </>}
    </>
  );
}
