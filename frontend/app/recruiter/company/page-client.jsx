"use client";

import { useState } from "react";
import { Save, BadgeCheck, ShieldCheck, Clock, XCircle, Send } from "lucide-react";
import { Alert, Button, Card, CardHeader, Input, PageHeader, StatusBadge, Textarea } from "@/components/ui";
import { saveCompany, submitVerification } from "@/lib/store";
import { useMyCompany } from "@/lib/hooks";
import { VERIFY_STATUS, formatDate } from "@/lib/format";

export default function CompanyPage() {
  const company = useMyCompany();
  if (!company) return null;
  return <CompanyForm key={company.id} company={company} />;
}

function CompanyForm({ company }) {
  const [f, setF] = useState(company);
  const [saving, setSaving] = useState(false);
  const save = async (verify = false) => {
    if (saving) return;
    setSaving(true);
    try {
      const saved = await saveCompany(company.id, f);
      if (saved && verify) submitVerification(company.id);
    } finally {
      setSaving(false);
    }
  };
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const st = company.verificationStatus;
  const ready = f.name && f.taxCode && f.address;

  return (
    <>
      <PageHeader eyebrow="Doanh nghiệp" title="Hồ sơ & xác minh doanh nghiệp" description="Thông tin pháp nhân được Quản trị viên đối chiếu trước khi mở Candidate Discovery." />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Thông tin doanh nghiệp" />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Input wrapperClassName="sm:col-span-2" label="Tên pháp nhân" required value={f.name} onChange={set("name")} />
            <Input label="Mã số thuế" required value={f.taxCode} onChange={set("taxCode")} />
            <Input label="Website chính thức" value={f.website} onChange={set("website")} placeholder="https://" />
            <Input label="Lĩnh vực" value={f.industry} onChange={set("industry")} />
            <Input label="Quy mô nhân sự" value={f.companySize} onChange={set("companySize")} />
            <Input wrapperClassName="sm:col-span-2" label="Địa chỉ văn phòng" required value={f.address} onChange={set("address")} />
            <Textarea wrapperClassName="sm:col-span-2" label="Giới thiệu công ty" value={f.description} onChange={set("description")} />
          </div>
          <div className="flex justify-end border-t border-slate-100 px-5 py-3"><Button icon={Save} disabled={saving} onClick={() => save()}>Lưu thông tin</Button></div>
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex items-center justify-between"><h3 className="text-sm font-semibold text-slate-900">Trạng thái xác minh</h3><StatusBadge map={VERIFY_STATUS} value={st} /></div>
            <div className="mt-4 text-sm text-slate-600">
              {st === "VERIFIED" && <p className="flex items-start gap-2"><BadgeCheck className="mt-0.5 size-5 shrink-0 text-emerald-500" />Đã xác minh ngày {formatDate(company.verifiedAt)}. Bạn có thể dùng Candidate Discovery và gửi lời mời.</p>}
              {st === "PENDING" && <p className="flex items-start gap-2"><Clock className="mt-0.5 size-5 shrink-0 text-amber-500" />Hồ sơ đang chờ Quản trị viên duyệt.</p>}
              {st === "REJECTED" && <p className="flex items-start gap-2"><XCircle className="mt-0.5 size-5 shrink-0 text-danger-500" />Hồ sơ bị từ chối. Hãy bổ sung thông tin chính xác và nộp lại.</p>}
              {st === "UNVERIFIED" && <p className="flex items-start gap-2"><ShieldCheck className="mt-0.5 size-5 shrink-0 text-slate-400" />Điền đủ tên pháp nhân, mã số thuế, địa chỉ rồi nộp hồ sơ xác minh.</p>}
            </div>
            {["UNVERIFIED", "REJECTED"].includes(st) && (
              <>
                <Button className="mt-4 w-full" icon={Send} disabled={!ready || saving} onClick={() => save(true)}>Nộp hồ sơ xác minh</Button>
                {!ready && <p className="mt-2 text-xs text-slate-500">Cần điền tên, mã số thuế và địa chỉ.</p>}
              </>
            )}
          </Card>
          <Alert tone="info" title="Vì sao cần xác minh?">Giúp bảo vệ sinh viên khỏi tin tuyển dụng giả và ngăn thu thập CV hàng loạt.</Alert>
        </div>
      </div>
    </>
  );
}
