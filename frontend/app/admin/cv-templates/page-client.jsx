"use client";

import { useState } from "react";
import { Palette } from "lucide-react";
import { Badge, Card, PageHeader, PortalEmptyState, Toggle } from "@/components/portal-ui";
import { useStore, updateTemplate, refreshAdminData } from "@/lib/store";
import { AdminDataStatus } from "@/components/admin-data-status";

export default function AdminTemplates() {
  const templates = useStore((s) => s.templates);
  const status = useStore((s) => s.dataStatus.templates);
  const [busyId, setBusyId] = useState(null);

  const toggleField = async (id, patch) => {
    if (busyId !== null) return;
    setBusyId(id);
    await updateTemplate(id, patch);
    setBusyId(null);
  };

  return (
    <>
      <PageHeader
        eyebrow="Nền tảng CV"
        title="Quản lý mẫu CV"
        description="Bật/tắt hiển thị và đánh dấu mẫu Premium (chỉ gói Pro được lưu và xuất PDF)."
      />
      <AdminDataStatus status={status} onRetry={refreshAdminData} />
      {status && !status.loading && !status.error && (
        templates.length === 0 ? (
          <PortalEmptyState
            icon={Palette}
            title="Chưa có mẫu CV nào"
            description="Danh sách mẫu CV từ CV Service sẽ hiển thị tại đây."
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {templates.map((t) => (
              <Card key={t.id} className="overflow-hidden">
                <div className="space-y-4 p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-semibold text-slate-900">{t.name}</h3>
                      {t.slug && <p className="font-mono text-xs text-slate-400">{t.slug}</p>}
                    </div>
                    <div className="flex gap-1.5">
                      {!t.isActive && <Badge tone="neutral">Đang ẩn</Badge>}
                      {t.isPremium ? <Badge tone="danger">Premium</Badge> : <Badge tone="success">Miễn phí</Badge>}
                    </div>
                  </div>
                  <div className="space-y-3 border-t border-slate-100 pt-3">
                    <label className="flex items-center justify-between text-sm text-slate-700">
                      <span>Hiển thị cho người dùng</span>
                      <Toggle
                        checked={t.isActive}
                        disabled={busyId === t.id}
                        onChange={(isActive) => toggleField(t.id, { isActive })}
                        label={`Hiển thị ${t.name}`}
                      />
                    </label>
                    <label className="flex items-center justify-between text-sm text-slate-700">
                      <span>Chỉ dành cho gói Pro</span>
                      <Toggle
                        checked={t.isPremium}
                        disabled={busyId === t.id}
                        onChange={(isPremium) => toggleField(t.id, { isPremium })}
                        label={`Premium ${t.name}`}
                      />
                    </label>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )
      )}
    </>
  );
}
