"use client";

import { Badge, Card, PageHeader, Toggle } from "@/components/ui";
import { CvPreview } from "@/components/cv-preview";
import { useStore, updateTemplate, toast } from "@/lib/store";
import cvs from "@/data/cvs.json";

export default function AdminTemplates() {
  const templates = useStore((s) => s.templates);
  const sample = cvs[0].structuredContent;
  return (
    <>
      <PageHeader eyebrow="Quản trị" title="Quản lý mẫu CV" description="Bật/tắt hiển thị và đánh dấu mẫu Premium (chỉ gói Pro được lưu & xuất)." />
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {templates.map((t) => (
          <Card key={t.id} className="overflow-hidden">
            <div className="pointer-events-none h-56 origin-top overflow-hidden bg-slate-100 p-3"><div className="origin-top-left scale-[0.6] w-[166%]"><CvPreview content={sample} template={t} /></div></div>
            <div className="space-y-3 p-5">
              <div className="flex items-center justify-between"><h3 className="font-semibold text-slate-900">{t.name}</h3>{t.isPremium ? <Badge tone="danger">Premium</Badge> : <Badge>Miễn phí</Badge>}</div>
              <label className="flex items-center justify-between text-sm text-slate-700">Hiển thị cho người dùng<Toggle checked={t.isActive} onChange={(v) => { updateTemplate(t.id, { isActive: v }); toast(v ? "Đã hiển thị mẫu." : "Đã ẩn mẫu.", "info"); }} label={`Hiển thị ${t.name}`} /></label>
              <label className="flex items-center justify-between text-sm text-slate-700">Chỉ dành cho Pro<Toggle checked={t.isPremium} onChange={(v) => { updateTemplate(t.id, { isPremium: v }); toast("Đã cập nhật quyền mẫu.", "info"); }} label={`Premium ${t.name}`} /></label>
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}
