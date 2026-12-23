"use client";

import { useState } from "react";
import { Check, X, Globe, MapPin } from "lucide-react";
import { Button, Card, EmptyState, PageHeader, StatusBadge, Tabs } from "@/components/ui";
import { useStore, reviewCompany, refreshAdminData } from "@/lib/store";
import { VERIFY_STATUS, formatDate } from "@/lib/format";
import { AdminDataStatus } from "@/components/admin-data-status";

export default function AdminCompanies() {
  const companies = useStore((s) => s.companies);
  const status = useStore((s) => s.dataStatus.companies);
  const [tab, setTab] = useState("PENDING");
  const shown = companies.filter((c) => tab === "ALL" || c.verificationStatus === tab);
  return (
    <>
      <PageHeader eyebrow="Quản trị" title="Xác minh doanh nghiệp" description="Đối chiếu pháp nhân trước khi cho phép Candidate Discovery." />
      <AdminDataStatus status={status} onRetry={refreshAdminData} />
      {status && !status.loading && !status.error && <>
      <Tabs className="mb-5" value={tab} onChange={setTab} tabs={[{ key: "PENDING", label: "Chờ duyệt", count: companies.filter((c) => c.verificationStatus === "PENDING").length }, { key: "VERIFIED", label: "Đã xác minh" }, { key: "UNVERIFIED", label: "Chưa nộp" }, { key: "REJECTED", label: "Bị từ chối" }, { key: "ALL", label: "Tất cả" }]} />
      {shown.length === 0 ? <EmptyState title="Không có doanh nghiệp" /> : (
        <div className="grid gap-4 md:grid-cols-2">
          {shown.map((c) => (
            <Card key={c.id} className="p-5">
              <div className="flex items-start justify-between gap-3"><h3 className="font-semibold text-slate-900">{c.name || "(Chưa đặt tên)"}</h3><StatusBadge map={VERIFY_STATUS} value={c.verificationStatus} /></div>
              <dl className="mt-3 space-y-1.5 text-sm text-slate-600">
                <div className="flex gap-2"><dt className="w-24 shrink-0 text-slate-400">MST</dt><dd className={c.taxCode ? "font-mono" : "text-danger-600"}>{c.taxCode || "Chưa cung cấp"}</dd></div>
                <div className="flex gap-2"><dt className="w-24 shrink-0 text-slate-400">Lĩnh vực</dt><dd>{c.industry || "—"} · {c.companySize || "—"}</dd></div>
                <div className="flex gap-2"><dt className="w-24 shrink-0 text-slate-400"><Globe className="size-4" /></dt><dd className={c.website ? "" : "text-danger-600"}>{c.website || "Chưa có website"}</dd></div>
                <div className="flex gap-2"><dt className="w-24 shrink-0 text-slate-400"><MapPin className="size-4" /></dt><dd className={c.address ? "" : "text-danger-600"}>{c.address || "Chưa có địa chỉ"}</dd></div>
                {c.verifiedAt && <div className="flex gap-2"><dt className="w-24 shrink-0 text-slate-400">Xác minh</dt><dd>{formatDate(c.verifiedAt)}</dd></div>}
              </dl>
              {c.verificationStatus === "PENDING" && (
                <div className="mt-4 flex gap-2 border-t border-slate-100 pt-4">
                  <Button size="sm" icon={Check} onClick={() => reviewCompany(c.id, true)}>Xác minh</Button>
                  <Button size="sm" variant="dangerSoft" icon={X} onClick={() => reviewCompany(c.id, false)}>Từ chối</Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
      </>}
    </>
  );
}
