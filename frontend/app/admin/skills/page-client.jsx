"use client";

import { useState } from "react";
import { Plus, Trash2, Search } from "lucide-react";
import { Badge, Button, Card, CardHeader, Input, PageHeader, Select, Table, Td, Th } from "@/components/ui";
import { useStore, addSkill, removeSkill, toast } from "@/lib/store";
import { SKILL_CATEGORY } from "@/lib/format";

export default function AdminSkills() {
  const skills = useStore((s) => s.skills);
  const [q, setQ] = useState("");
  const [f, setF] = useState({ name: "", category: "TECHNICAL", aliases: "" });
  const shown = skills.filter((s) => `${s.name} ${s.aliases.join(" ")}`.toLowerCase().includes(q.toLowerCase()));
  const add = () => {
    if (!f.name.trim()) return toast("Nhập tên kỹ năng.", "warning");
    if (skills.some((s) => s.name.toLowerCase() === f.name.trim().toLowerCase())) return toast("Kỹ năng đã tồn tại trong từ điển.", "danger");
    addSkill({ name: f.name.trim(), category: f.category, aliases: f.aliases.split(",").map((x) => x.trim()).filter(Boolean) });
    setF({ name: "", category: "TECHNICAL", aliases: "" });
  };
  return (
    <>
      <PageHeader eyebrow="Quản trị" title="Từ điển kỹ năng chuẩn hóa" description="Bộ chuẩn hóa dùng chung cho CV và JD (kèm từ đồng nghĩa Anh–Việt)." />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title={`${skills.length} kỹ năng`} action={<div className="relative"><Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-slate-400" /><input aria-label="Tìm kỹ năng" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm…" className="w-44 rounded-lg border-0 py-2 pl-8 pr-3 text-sm ring-1 ring-inset ring-slate-300" /></div>} />
          <Table>
            <thead><tr><Th>Tên</Th><Th>Nhóm</Th><Th>Từ đồng nghĩa</Th><Th className="w-10"><span className="sr-only">Xóa</span></Th></tr></thead>
            <tbody>{shown.map((s) => (
              <tr key={s.id}>
                <Td className="font-medium text-slate-900">{s.name}</Td>
                <Td><Badge>{SKILL_CATEGORY[s.category]}</Badge></Td>
                <Td className="max-w-64 text-xs text-slate-500">{s.aliases.join(", ") || "—"}</Td>
                <Td><button aria-label={`Xóa ${s.name}`} className="rounded-md p-1.5 text-slate-400 hover:bg-danger-50 hover:text-danger-600" onClick={() => removeSkill(s.id)}><Trash2 className="size-4" /></button></Td>
              </tr>))}</tbody>
          </Table>
        </Card>
        <Card className="h-fit">
          <CardHeader title="Thêm kỹ năng" />
          <div className="space-y-4 p-5">
            <Input label="Tên kỹ năng" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
            <Select label="Nhóm" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{Object.entries(SKILL_CATEGORY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
            <Input label="Từ đồng nghĩa" value={f.aliases} onChange={(e) => setF({ ...f, aliases: e.target.value })} hint="Cách nhau bằng dấu phẩy" />
            <Button className="w-full" icon={Plus} onClick={add}>Thêm vào từ điển</Button>
          </div>
        </Card>
      </div>
    </>
  );
}
