"use client";

import { useMemo, useState } from "react";
import { Plus, Search, Trash2 } from "lucide-react";
import {
  Badge, Button, Card, CardHeader, Input, PageHeader, PortalConfirmModal,
  PortalEmptyState, PortalPagination, Select, Table, Td, Th,
} from "@/components/portal-ui";
import { useStore, addSkill, removeSkill } from "@/lib/store";
import { SKILL_CATEGORY } from "@/lib/format";

const PAGE_SIZE = 12;

export default function AdminSkills() {
  const skills = useStore((s) => s.skills);
  const [q, setQ] = useState("");
  const [catFilter, setCatFilter] = useState("ALL");
  const [page, setPage] = useState(0);
  const [f, setF] = useState({ name: "", category: "TECHNICAL", aliases: "" });
  const [formError, setFormError] = useState("");
  const [adding, setAdding] = useState(false);
  const [confirmSkill, setConfirmSkill] = useState(null);
  const [busySkillId, setBusySkillId] = useState(null);

  const filtered = useMemo(() => {
    const keyword = q.trim().toLowerCase();
    return skills.filter((s) => {
      if (catFilter !== "ALL" && s.category !== catFilter) return false;
      if (!keyword) return true;
      return `${s.name} ${s.aliases.join(" ")}`.toLowerCase().includes(keyword);
    });
  }, [skills, q, catFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const shown = filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  const handleAdd = async (event) => {
    event.preventDefault();
    if (adding) return;
    const trimmed = f.name.trim();
    if (!trimmed) {
      setFormError("Vui lòng nhập tên kỹ năng.");
      return;
    }
    if (skills.some((s) => s.name.toLowerCase() === trimmed.toLowerCase())) {
      setFormError("Kỹ năng này đã tồn tại trong từ điển.");
      return;
    }
    setFormError("");
    setAdding(true);
    const res = await addSkill({
      name: trimmed,
      category: f.category,
      aliases: f.aliases.split(",").map((x) => x.trim()).filter(Boolean),
    });
    setAdding(false);
    if (res?.ok) {
      setF({ name: "", category: "TECHNICAL", aliases: "" });
    } else if (res?.error) {
      setFormError(res.error);
    }
  };

  const confirmRemove = async () => {
    if (!confirmSkill || busySkillId !== null) return;
    setBusySkillId(confirmSkill.id);
    const res = await removeSkill(confirmSkill.id);
    setBusySkillId(null);
    if (res?.ok) setConfirmSkill(null);
  };

  return (
    <>
      <PageHeader
        eyebrow="Nền tảng dữ liệu"
        title="Từ điển kỹ năng chuẩn hóa"
        description="Bộ kỹ năng chuẩn hóa dùng chung cho CV, JD và Matching (hỗ trợ từ đồng nghĩa Anh–Việt)."
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-4 lg:col-span-2">
          <Card>
            <CardHeader
              title={`${filtered.length} kỹ năng`}
              description={`Tổng cộng ${skills.length} kỹ năng trong từ điển`}
              action={
                <div className="flex flex-wrap items-center gap-2">
                  <Select
                    wrapperClassName="w-40"
                    aria-label="Lọc theo nhóm kỹ năng"
                    value={catFilter}
                    onChange={(e) => { setCatFilter(e.target.value); setPage(0); }}
                  >
                    <option value="ALL">Tất cả nhóm</option>
                    {Object.entries(SKILL_CATEGORY).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </Select>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-slate-400" aria-hidden="true" />
                    <input
                      aria-label="Tìm kỹ năng"
                      value={q}
                      onChange={(e) => { setQ(e.target.value); setPage(0); }}
                      placeholder="Tìm kỹ năng…"
                      className="w-44 rounded-lg border-0 bg-white py-2 pl-8 pr-3 text-sm ring-1 ring-inset ring-slate-300 focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                </div>
              }
            />
            {shown.length === 0 ? (
              <div className="p-6">
                <PortalEmptyState
                  title="Không tìm thấy kỹ năng"
                  description="Thử đổi nhóm kỹ năng hoặc từ khóa tìm kiếm."
                />
              </div>
            ) : (
              <Table stickyHeader>
                <thead>
                  <tr>
                    <Th>Tên kỹ năng</Th>
                    <Th>Nhóm</Th>
                    <Th>Từ đồng nghĩa</Th>
                    <Th className="w-12 text-right"><span className="sr-only">Xóa</span></Th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/60">
                      <Td className="font-medium text-slate-900">{s.name}</Td>
                      <Td><Badge>{SKILL_CATEGORY[s.category] || s.category}</Badge></Td>
                      <Td className="max-w-64 text-xs text-slate-500">{s.aliases.join(", ") || "—"}</Td>
                      <Td className="text-right">
                        <button
                          type="button"
                          aria-label={`Xóa ${s.name}`}
                          disabled={busySkillId !== null}
                          className="rounded-md p-1.5 text-slate-400 hover:bg-danger-50 hover:text-danger-600 disabled:opacity-50"
                          onClick={() => setConfirmSkill(s)}
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>
          <PortalPagination page={safePage} totalPages={totalPages} onPageChange={setPage} />
        </div>

        <Card className="h-fit">
          <CardHeader title="Thêm kỹ năng mới" description="Bổ sung vào danh mục chuẩn hóa" />
          <form onSubmit={handleAdd} className="space-y-4 p-5">
            <Input
              label="Tên kỹ năng"
              required
              value={f.name}
              error={formError}
              onChange={(e) => { setF({ ...f, name: e.target.value }); if (formError) setFormError(""); }}
              placeholder="Ví dụ: Spring Boot"
            />
            <Select
              label="Nhóm kỹ năng"
              value={f.category}
              onChange={(e) => setF({ ...f, category: e.target.value })}
            >
              {Object.entries(SKILL_CATEGORY).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </Select>
            <Input
              label="Từ đồng nghĩa"
              value={f.aliases}
              onChange={(e) => setF({ ...f, aliases: e.target.value })}
              hint="Ngăn cách bằng dấu phẩy (ví dụ: Java Spring, Spring Framework)"
            />
            <Button type="submit" className="w-full" icon={Plus} disabled={adding}>
              {adding ? "Đang thêm…" : "Thêm vào từ điển"}
            </Button>
          </form>
        </Card>
      </div>

      <PortalConfirmModal
        open={!!confirmSkill}
        onClose={() => setConfirmSkill(null)}
        onConfirm={confirmRemove}
        busy={busySkillId !== null}
        tone="danger"
        title="Xóa kỹ năng khỏi từ điển"
        confirmLabel="Xóa kỹ năng"
        description={
          confirmSkill
            ? `Bạn có chắc muốn xóa kỹ năng "${confirmSkill.name}" khỏi từ điển chuẩn hóa?`
            : ""
        }
      />
    </>
  );
}
