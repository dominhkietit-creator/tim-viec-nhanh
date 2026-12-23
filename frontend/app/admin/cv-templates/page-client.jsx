"use client";

import { Badge, Card, PageHeader, Toggle } from "@/components/ui";
import { useStore, updateTemplate, refreshAdminData } from "@/lib/store";
import { AdminDataStatus } from "@/components/admin-data-status";

export default function AdminTemplates() {
  const templates = useStore((s) => s.templates);
  const status = useStore((s) => s.dataStatus.templates);
  return (
    <>
      <PageHeader eyebrow="Quản trị" title="Quản lý mẫu CV" description="Bật/tắt hiển thị và đánh dấu mẫu Premium (chỉ gói Pro được lưu & xuất)." />
      <AdminDataStatus status={status} onRetry={refreshAdminData} />
      {status && !status.loading && !status.error && <>
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {templates.map((t) => (
          <Card key={t.id} className="overflow-hidden">
            <div className="space-y-3 p-5">
              <div className="flex items-center justify-between"><h3 className="font-semibold text-slate-900">{t.name}</h3>{t.isPremium ? <Badge tone="danger">Premium</Badge> : <Badge>Miễn phí</Badge>}</div>
              <label className="flex items-center justify-between text-sm text-slate-700">Hiển thị cho người dùng<Toggle checked={t.isActive} onChange={(isActive) => updateTemplate(t.id, { isActive })} label={`Hiển thị ${t.name}`} /></label>
              <label className="flex items-center justify-between text-sm text-slate-700">Chỉ dành cho Pro<Toggle checked={t.isPremium} onChange={(isPremium) => updateTemplate(t.id, { isPremium })} label={`Premium ${t.name}`} /></label>
            </div>
          </Card>
        ))}
      </div>
      </>}
    </>
  );
}
