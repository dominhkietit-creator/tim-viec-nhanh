"use client";

import { useState } from "react";
import { Pencil, Plus, Receipt, Save } from "lucide-react";
import {
  Alert, Badge, Button, Card, Input, Modal, PageHeader, PortalEmptyState,
  Select, Table, Td, Th, Toggle,
} from "@/components/portal-ui";
import { useStore, createPlan, updatePlan, refreshAdminData } from "@/lib/store";
import { formatVND, ROLE_LABEL } from "@/lib/format";
import { AdminDataStatus } from "@/components/admin-data-status";

const EMPTY_PLAN = {
  code: "",
  name: "",
  targetRole: "CANDIDATE",
  priceVnd: 0,
  durationDays: 30,
  maxMatchResults: 10,
  autoRematchEnabled: false,
  allowPremiumCvTemplates: false,
  monthlyAiInterviews: 5,
  bonusAiCredits: 0,
  maxCandidateDiscoveryViews: 0,
  isActive: true,
};

export default function AdminPlans() {
  const plans = useStore((s) => s.plans);
  const status = useStore((s) => s.dataStatus.plans);
  const [modalMode, setModalMode] = useState(null); // "create" | "edit"
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_PLAN);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState(null);

  const openCreate = () => {
    setForm(EMPTY_PLAN);
    setEditingId(null);
    setFormError("");
    setModalMode("create");
  };

  const openEdit = (plan) => {
    setForm({
      code: plan.code,
      name: plan.name,
      targetRole: plan.targetRole,
      priceVnd: plan.priceVnd,
      durationDays: plan.durationDays || 30,
      maxMatchResults: plan.maxMatchResults,
      autoRematchEnabled: !!plan.autoRematchEnabled,
      allowPremiumCvTemplates: !!plan.allowPremiumCvTemplates,
      monthlyAiInterviews: plan.monthlyAiInterviews,
      bonusAiCredits: plan.bonusAiCredits,
      maxCandidateDiscoveryViews: plan.maxCandidateDiscoveryViews,
      isActive: !!plan.isActive,
    });
    setEditingId(plan.id);
    setFormError("");
    setModalMode("edit");
  };

  const setNum = (key) => (e) => setForm((prev) => ({ ...prev, [key]: Math.max(0, Number(e.target.value) || 0) }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;
    if (!form.name.trim()) return setFormError("Tên gói không được để trống.");
    if (modalMode === "create" && !/^[A-Za-z0-9_]+$/.test(form.code.trim())) {
      return setFormError("Mã gói chỉ gồm chữ cái, số và dấu gạch dưới (ví dụ: PRO_CANDIDATE_Q2).");
    }
    if (form.durationDays < 1 || form.durationDays > 3650) {
      return setFormError("Thời hạn gói phải từ 1 đến 3650 ngày.");
    }
    setFormError("");
    setSaving(true);
    const res =
      modalMode === "create"
        ? await createPlan({ ...form, code: form.code.trim(), name: form.name.trim() })
        : await updatePlan(editingId, { ...form, name: form.name.trim() });
    setSaving(false);
    if (res?.ok) {
      setModalMode(null);
    } else if (res?.error) {
      setFormError(res.error);
    }
  };

  const handleToggleActive = async (plan, nextActive) => {
    if (togglingId !== null) return;
    setTogglingId(plan.id);
    await updatePlan(plan.id, { isActive: nextActive });
    setTogglingId(null);
  };

  return (
    <>
      <PageHeader
        eyebrow="Vận hành thương mại"
        title="Cấu hình gói dịch vụ"
        description="Quyền lợi và hạn mức gói dịch vụ được áp dụng trực tiếp cho kiểm tra hạn mức hệ thống."
        actions={<Button icon={Plus} onClick={openCreate}>Tạo gói mới</Button>}
      />
      <AdminDataStatus status={status} onRetry={refreshAdminData} />
      {status && !status.loading && !status.error && (
        plans.length === 0 ? (
          <PortalEmptyState
            icon={Receipt}
            title="Chưa có gói dịch vụ"
            description="Tạo gói dịch vụ đầu tiên cho ứng viên hoặc nhà tuyển dụng."
            action={<Button icon={Plus} onClick={openCreate}>Tạo gói mới</Button>}
          />
        ) : (
          <Card>
            <Table stickyHeader className="min-w-[1000px]">
              <thead>
                <tr>
                  <Th>Gói dịch vụ</Th>
                  <Th>Đối tượng</Th>
                  <Th>Giá & Thời hạn</Th>
                  <Th>Top Match</Th>
                  <Th>Quyền lợi AI & CV</Th>
                  <Th>Xem HS B2B</Th>
                  <Th>Mở bán</Th>
                  <Th className="sticky right-0 bg-slate-50 text-right shadow-[-6px_0_10px_-6px_rgba(15,23,42,0.1)]">Thao tác</Th>
                </tr>
              </thead>
              <tbody>
                {plans.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/60">
                    <Td>
                      <p className="font-medium text-slate-900">{p.name}</p>
                      <p className="font-mono text-[11px] text-slate-400">{p.code}</p>
                    </Td>
                    <Td><Badge tone={p.targetRole === "RECRUITER" ? "primary" : "neutral"}>{ROLE_LABEL[p.targetRole] || p.targetRole}</Badge></Td>
                    <Td>
                      <p className="font-semibold text-slate-900">{formatVND(p.priceVnd)}</p>
                      <p className="text-xs text-slate-500">{p.durationDays || 30} ngày</p>
                    </Td>
                    <Td>
                      <p className="font-medium">{p.maxMatchResults} kết quả</p>
                      <p className="text-xs text-slate-500">{p.autoRematchEnabled ? "Tự động tính lại" : "Thủ công"}</p>
                    </Td>
                    <Td className="text-xs text-slate-600">
                      <p>{p.monthlyAiInterviews} phiên PV AI/tháng · +{p.bonusAiCredits} credits</p>
                      <p className="mt-0.5 text-slate-500">{p.allowPremiumCvTemplates ? "Mở mẫu CV Pro" : "Chỉ mẫu cơ bản"}</p>
                    </Td>
                    <Td className="font-medium">{p.maxCandidateDiscoveryViews} lượt</Td>
                    <Td>
                      <Toggle
                        checked={p.isActive}
                        disabled={togglingId === p.id}
                        onChange={(v) => handleToggleActive(p, v)}
                        label={`Mở bán ${p.name}`}
                      />
                    </Td>
                    <Td className="sticky right-0 bg-white text-right shadow-[-6px_0_10px_-6px_rgba(15,23,42,0.08)]">
                      <Button size="sm" variant="secondary" icon={Pencil} onClick={() => openEdit(p)}>
                        Chỉnh sửa
                      </Button>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        )
      )}

      <Modal
        open={!!modalMode}
        onClose={saving ? undefined : () => setModalMode(null)}
        title={modalMode === "create" ? "Tạo gói dịch vụ mới" : `Chỉnh sửa gói · ${form.code}`}
        description="Thay đổi sẽ được lưu xuống subscription-service và áp dụng ngay."
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalMode(null)} disabled={saving}>Hủy</Button>
            <Button icon={Save} onClick={handleSubmit} disabled={saving}>
              {saving ? "Đang lưu…" : modalMode === "create" ? "Tạo gói" : "Lưu thay đổi"}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && <Alert tone="danger">{formError}</Alert>}
          <div className="grid gap-3 sm:grid-cols-2">
            {modalMode === "create" && (
              <Input
                label="Mã gói"
                required
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="PRO_RECRUITER"
                hint="Chỉ gồm A-Z, 0-9 và _"
              />
            )}
            <Input
              wrapperClassName={modalMode === "edit" ? "sm:col-span-2" : ""}
              label="Tên gói"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            {modalMode === "create" && (
              <Select
                label="Đối tượng áp dụng"
                value={form.targetRole}
                onChange={(e) => setForm({ ...form, targetRole: e.target.value })}
              >
                <option value="CANDIDATE">Ứng viên</option>
                <option value="RECRUITER">Nhà tuyển dụng</option>
              </Select>
            )}
            <Input label="Giá (VND)" type="number" min={0} value={form.priceVnd} onChange={setNum("priceVnd")} />
            <Input label="Thời hạn (ngày)" type="number" min={1} max={3650} value={form.durationDays} onChange={setNum("durationDays")} />
            <Input label="Top Match tối đa" type="number" min={0} max={1000} value={form.maxMatchResults} onChange={setNum("maxMatchResults")} />
            <Input label="Phiên PV AI / tháng" type="number" min={0} max={1000} value={form.monthlyAiInterviews} onChange={setNum("monthlyAiInterviews")} />
            <Input label="AI Credits tặng kèm" type="number" min={0} value={form.bonusAiCredits} onChange={setNum("bonusAiCredits")} />
            <Input label="Lượt xem hồ sơ B2B" type="number" min={0} max={10000} value={form.maxCandidateDiscoveryViews} onChange={setNum("maxCandidateDiscoveryViews")} />
          </div>
          <div className="space-y-2.5 rounded-xl bg-slate-50 p-3.5 text-sm">
            <label className="flex items-center justify-between">
              <span className="text-slate-700">Tự động tính lại Matching khi cập nhật CV/JD</span>
              <Toggle checked={form.autoRematchEnabled} onChange={(v) => setForm({ ...form, autoRematchEnabled: v })} label="Auto rematch" />
            </label>
            <label className="flex items-center justify-between">
              <span className="text-slate-700">Cho phép dùng mẫu CV Premium</span>
              <Toggle checked={form.allowPremiumCvTemplates} onChange={(v) => setForm({ ...form, allowPremiumCvTemplates: v })} label="Mẫu CV Premium" />
            </label>
            {modalMode === "create" && (
              <label className="flex items-center justify-between">
                <span className="text-slate-700">Mở bán ngay sau khi tạo</span>
                <Toggle checked={form.isActive} onChange={(v) => setForm({ ...form, isActive: v })} label="Mở bán" />
              </label>
            )}
          </div>
        </form>
      </Modal>
    </>
  );
}
