"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, BadgeCheck, Building2, Check, Clock, Download, Eye, History, ImagePlus, Save, Send, ShieldAlert, ShieldCheck, Upload, UserRound, XCircle } from "lucide-react";
import {
  Alert, Badge, Button, Card, CardHeader, Input, PageHeader, PortalConfirmModal,
  PortalDrawer, PortalTimeline, ProgressBar, StatusBadge, Textarea,
} from "@/components/portal-ui";
import { useMyCompany, useSession } from "@/lib/hooks";
import {
  downloadCompanyAsset,
  loadMyCompanyAssets,
  loadMyCompanyCompleteness,
  loadMyCompanyTrustSignals,
  loadMyCompanyVerificationHistory,
  uploadMyCompanyAsset,
} from "@/lib/company-assets";
import { resubmitCompanyVerification, saveCompany, submitVerification, useStore } from "@/lib/store";
import { VERIFICATION_ACTION, VERIFY_STATUS, formatDate, formatDateTime } from "@/lib/format";

const EMPTY_COMPANY = {
  id: null, name: "", taxCode: "", website: "", logoUrl: "", coverImageUrl: "", industry: "", companySize: "",
  address: "", description: "", cultureDescription: "", benefitsDescription: "", representativeName: "",
  representativeTitle: "", recruitmentContactName: "", recruitmentContactEmail: "", recruitmentContactPhone: "",
  verificationStatus: "UNVERIFIED", verifiedAt: null, verificationRejectionReason: "",
};

export default function CompanyPage() {
  const company = useMyCompany();
  const session = useSession();
  const activeCompany = company || EMPTY_COMPANY;
  return <CompanyForm key={activeCompany.id || "new"} company={activeCompany} isNew={!company} session={session} />;
}

function CompanyForm({ company, isNew, session }) {
  const [f, setF] = useState({ ...EMPTY_COMPANY, ...company });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [uploadingKind, setUploadingKind] = useState("");
  const [confirmVerify, setConfirmVerify] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [assets, setAssets] = useState([]);
  const [assetError, setAssetError] = useState("");
  const [assetLoading, setAssetLoading] = useState(Boolean(company.id));
  const [previewUrls, setPreviewUrls] = useState({});
  const [completeness, setCompleteness] = useState(null);
  const [trustSignals, setTrustSignals] = useState(null);
  const [history, setHistory] = useState([]);
  const companyState = useStore((s) => s.companies.find((item) => item.id === company.id)) || company;
  const st = companyState.verificationStatus || "UNVERIFIED";

  const refreshPhase2Data = useCallback(() => {
    if (!company.id) return;
    loadMyCompanyCompleteness(session).then(setCompleteness).catch(() => {});
    loadMyCompanyTrustSignals(session).then(setTrustSignals).catch(() => {});
    loadMyCompanyVerificationHistory(session, 0, 20)
      .then((res) => setHistory(Array.isArray(res?.content) ? res.content : []))
      .catch(() => {});
  }, [company.id, session]);

  useEffect(() => {
    if (!company.id) return undefined;
    let active = true;
    loadMyCompanyAssets(session)
      .then((items) => { if (active) setAssets(Array.isArray(items) ? items : []); })
      .catch((error) => { if (active) setAssetError(error.message || "Không tải được tệp doanh nghiệp."); })
      .finally(() => { if (active) setAssetLoading(false); });
    loadMyCompanyCompleteness(session).then((d) => { if (active) setCompleteness(d); }).catch(() => {});
    loadMyCompanyTrustSignals(session).then((d) => { if (active) setTrustSignals(d); }).catch(() => {});
    loadMyCompanyVerificationHistory(session, 0, 20)
      .then((res) => { if (active) setHistory(Array.isArray(res?.content) ? res.content : []); })
      .catch(() => {});
    return () => { active = false; };
  }, [company.id, session]);

  useEffect(() => {
    if (!session?.accessToken || !assets.length) return undefined;
    let active = true;
    const objectUrls = [];
    Promise.all(assets.filter((asset) => asset.kind !== "VERIFICATION_DOCUMENT").map(async (asset) => {
      try {
        const response = await fetch(asset.contentUrl, {
          headers: { Authorization: `Bearer ${session.accessToken}` },
          cache: "no-store",
        });
        if (!response.ok) return null;
        const url = URL.createObjectURL(await response.blob());
        objectUrls.push(url);
        return [asset.contentUrl, url];
      } catch { return null; }
    })).then((entries) => {
      if (active) setPreviewUrls(Object.fromEntries(entries.filter(Boolean)));
    });
    return () => { active = false; objectUrls.forEach((url) => URL.revokeObjectURL(url)); };
  }, [assets, session?.accessToken]);

  const documents = useMemo(() => assets.filter((asset) => asset.kind === "VERIFICATION_DOCUMENT"), [assets]);
  const gallery = useMemo(() => assets.filter((asset) => asset.kind === "GALLERY"), [assets]);
  const completionItems = [
    ["Tên pháp nhân", f.name], ["Mã số thuế", f.taxCode], ["Địa chỉ", f.address], ["Lĩnh vực", f.industry],
    ["Quy mô", f.companySize], ["Website", f.website], ["Giới thiệu", f.description], ["Văn hóa", f.cultureDescription],
    ["Phúc lợi", f.benefitsDescription], ["Logo", f.logoUrl], ["Ảnh bìa", f.coverImageUrl],
    ["Người đại diện", f.representativeName], ["Liên hệ tuyển dụng", f.recruitmentContactEmail || f.recruitmentContactPhone],
    ["Tài liệu xác minh", documents.length],
  ];
  const completion = Math.round(completionItems.filter(([, value]) => String(value || "").trim()).length / completionItems.length * 100);
  const readyForVerification = Boolean(f.name?.trim() && f.taxCode?.trim() && f.address?.trim() && documents.length);

  const validate = () => {
    const next = {};
    if (!f.name?.trim()) next.name = "Vui lòng nhập tên pháp nhân doanh nghiệp.";
    if (f.website?.trim() && !/^https?:\/\/.+/i.test(f.website.trim())) next.website = "Website cần bắt đầu bằng http:// hoặc https://";
    if (f.recruitmentContactEmail?.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.recruitmentContactEmail.trim())) {
      next.recruitmentContactEmail = "Email liên hệ tuyển dụng không hợp lệ.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const save = async (verify = false) => {
    if (saving || !validate()) return;
    if (verify && !documents.length) {
      setAssetError("Cần tải lên ít nhất một tài liệu PDF trước khi nộp xác minh.");
      return;
    }
    setSaving(true);
    try {
      const saved = await saveCompany(company.id, Object.fromEntries(
        Object.entries(f).map(([key, value]) => [key, typeof value === "string" ? value.trim() : value]),
      ));
      if (saved && verify) {
        const res =
          st === "NEEDS_ADDITIONAL_DOCUMENTS" || st === "REJECTED"
            ? await resubmitCompanyVerification()
            : await submitVerification(company.id);
        if (res?.ok || res === true) {
          setConfirmVerify(false);
          refreshPhase2Data();
        }
      } else if (saved) {
        refreshPhase2Data();
      }
    } finally {
      setSaving(false);
    }
  };

  const set = (key) => (event) => {
    setF((previous) => ({ ...previous, [key]: event.target.value }));
    if (errors[key]) setErrors((previous) => ({ ...previous, [key]: "" }));
  };

  const upload = async (kind, file) => {
    if (!file) return;
    if (!company.id) {
      setAssetError("Hãy tạo và lưu hồ sơ doanh nghiệp trước khi tải tệp lên.");
      return;
    }
    setAssetError("");
    setUploadingKind(kind);
    try {
      const asset = await uploadMyCompanyAsset(session, kind, file);
      setAssets((previous) => [asset, ...previous.filter((item) => item.id !== asset.id)]);
      if (kind === "LOGO") setF((previous) => ({ ...previous, logoUrl: asset.contentUrl }));
      if (kind === "COVER") setF((previous) => ({ ...previous, coverImageUrl: asset.contentUrl }));
    } catch (error) {
      setAssetError(error.message || "Không tải được tệp. Vui lòng thử lại.");
    } finally {
      setUploadingKind("");
    }
  };

  const imageFor = (url) => previewUrls[url] || url || "";

  return <>
    <PageHeader
      eyebrow="Hồ sơ nhà tuyển dụng"
      title="Hồ sơ doanh nghiệp"
      description="Quản lý thông tin pháp nhân, thương hiệu tuyển dụng và tài liệu xác minh tại một nơi."
      actions={
        <div className="flex flex-wrap gap-2">
          {companyState?.id && (
            <Button variant="secondary" size="sm" href={`/companies/${companyState.id}`}>
              Trang công khai
            </Button>
          )}
          <Button variant="secondary" size="sm" icon={Eye} onClick={() => setPreviewOpen(true)}>
            Xem trước hồ sơ
          </Button>
        </div>
      }
    />

    <div className="mb-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <Card className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-slate-900">Mức độ hoàn thiện hồ sơ</p>
            <p className="mt-1 text-xs text-slate-500">Hoàn thiện hồ sơ giúp ứng viên hiểu rõ doanh nghiệp hơn (khác với trạng thái xác minh pháp nhân).</p>
          </div>
          <strong className="tabular-nums text-xl text-primary-700">
            {typeof completeness?.completionPercent === "number" ? completeness.completionPercent : completion}%
          </strong>
        </div>
        <ProgressBar
          className="mt-4"
          value={typeof completeness?.completionPercent === "number" ? completeness.completionPercent : completion}
          max={100}
          label="Mức độ hoàn thiện hồ sơ doanh nghiệp"
        />
        <div className="mt-3 flex flex-wrap gap-1.5">
          {Array.isArray(completeness?.requiredMissingFields) && completeness.requiredMissingFields.length > 0
            ? completeness.requiredMissingFields.map((label) => (
                <Badge key={`req-${label}`} tone="danger">Bắt buộc: {label}</Badge>
              ))
            : null}
          {(Array.isArray(completeness?.missingFields)
            ? completeness.missingFields.slice(0, 4)
            : completionItems.filter(([, value]) => !String(value || "").trim()).slice(0, 4).map(([label]) => label)
          ).map((label) => (
            <Badge key={label} tone="warning">Thiếu {label.toLowerCase()}</Badge>
          ))}
        </div>
      </Card>
      <Card className="flex items-center justify-between gap-3 p-4 sm:p-5">
        <div>
          <p className="text-xs text-slate-500">Trạng thái pháp nhân</p>
          <div className="mt-2"><StatusBadge map={VERIFY_STATUS} value={st} /></div>
          {trustSignals?.hasCriticalSignal && (
            <p className="mt-1.5 text-[11px] font-medium text-danger-600">Có tín hiệu cần lưu ý</p>
          )}
        </div>
        <ShieldCheck className="size-8 text-primary-600" aria-hidden="true" />
      </Card>
    </div>

    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="space-y-5">
        <Card>
          <CardHeader title="Nhận diện doanh nghiệp" description="Logo và ảnh bìa được giới hạn loại tệp và dung lượng ở backend." />
          <div className="grid gap-5 p-5 md:grid-cols-[10rem_minmax(0,1fr)]">
            <div className="flex flex-col items-center gap-3">
              <div className="grid size-28 place-items-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
                {f.logoUrl ? <div role="img" aria-label="Logo doanh nghiệp" className="size-full bg-contain bg-center bg-no-repeat" style={{ backgroundImage: `url("${imageFor(f.logoUrl)}")` }} /> : <Building2 className="size-9 text-slate-300" aria-hidden="true" />}
              </div>
              <label className="cursor-pointer text-xs font-semibold text-primary-700 hover:underline">
                {uploadingKind === "LOGO" ? "Đang tải…" : "Tải logo"}
                <input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" disabled={!company.id || !!uploadingKind} onChange={(event) => { upload("LOGO", event.target.files?.[0]); event.target.value = ""; }} />
              </label>
              <span className="text-center text-[11px] text-slate-400">PNG, JPG, WebP · tối đa 5 MB</span>
            </div>
            <div>
              <div className="mb-2 flex items-center justify-between"><p className="text-xs font-medium text-slate-500">Ảnh bìa hồ sơ</p><label className="cursor-pointer text-xs font-semibold text-primary-700 hover:underline">{uploadingKind === "COVER" ? "Đang tải…" : "Tải ảnh bìa"}<input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" disabled={!company.id || !!uploadingKind} onChange={(event) => { upload("COVER", event.target.files?.[0]); event.target.value = ""; }} /></label></div>
              <div role="img" aria-label="Ảnh bìa doanh nghiệp" className="grid h-36 place-items-center overflow-hidden rounded-xl border border-slate-200 bg-gradient-to-br from-primary-50 via-slate-50 to-cyan-50 bg-cover bg-center" style={f.coverImageUrl ? { backgroundImage: `url("${imageFor(f.coverImageUrl)}")` } : undefined}>
                {!f.coverImageUrl && <ImagePlus className="size-8 text-primary-300" aria-hidden="true" />}
              </div>
              <div className="mt-3 flex items-center justify-between"><span className="text-xs text-slate-500">Thư viện hình ảnh</span><label className="cursor-pointer text-xs font-semibold text-primary-700 hover:underline">Thêm ảnh<input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" disabled={!company.id || !!uploadingKind} onChange={(event) => { upload("GALLERY", event.target.files?.[0]); event.target.value = ""; }} /></label></div>
              {gallery.length > 0 && <div className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-6">{gallery.map((asset) => <div key={asset.id} role="img" aria-label={asset.fileName} className="aspect-square rounded-lg border border-slate-200 bg-cover bg-center" style={{ backgroundImage: `url("${imageFor(asset.contentUrl)}")` }} />)}</div>}
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader title="Thông tin pháp nhân" description="Tên, mã số thuế và địa chỉ được đối chiếu khi gửi xác minh." />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Input wrapperClassName="sm:col-span-2" label="Tên pháp nhân" required value={f.name} error={errors.name} onChange={set("name")} placeholder="Công ty TNHH Công nghệ…" />
            <Input label="Mã số thuế" required value={f.taxCode} onChange={set("taxCode")} placeholder="0312345678" />
            <Input label="Website chính thức" value={f.website} error={errors.website} onChange={set("website")} placeholder="https://company.vn" />
            <Input label="Ngành nghề" value={f.industry} onChange={set("industry")} placeholder="Công nghệ thông tin" />
            <Input label="Quy mô nhân sự" value={f.companySize} onChange={set("companySize")} placeholder="50 - 200 nhân sự" />
            <Input wrapperClassName="sm:col-span-2" label="Địa chỉ trụ sở" required value={f.address} onChange={set("address")} placeholder="Quận 1, TP. Hồ Chí Minh" />
          </div>
        </Card>

        <Card>
          <CardHeader title="Thương hiệu tuyển dụng" description="Chia sẻ môi trường làm việc và giá trị doanh nghiệp với ứng viên." />
          <div className="grid gap-4 p-5">
            <Textarea label="Giới thiệu doanh nghiệp" rows={4} value={f.description} onChange={set("description")} placeholder="Sản phẩm, khách hàng và định hướng phát triển…" />
            <Textarea label="Văn hóa doanh nghiệp" rows={4} value={f.cultureDescription} onChange={set("cultureDescription")} placeholder="Cách làm việc, giá trị và môi trường đội ngũ…" />
            <Textarea label="Phúc lợi" rows={3} value={f.benefitsDescription} onChange={set("benefitsDescription")} placeholder="Bảo hiểm, đào tạo, nghỉ phép và các quyền lợi…" />
          </div>
        </Card>

        <Card>
          <CardHeader title="Người đại diện & liên hệ tuyển dụng" description="Thông tin liên hệ dùng cho công việc tuyển dụng, không phải tài liệu xác minh." />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Input label="Người đại diện" value={f.representativeName} onChange={set("representativeName")} />
            <Input label="Chức danh người đại diện" value={f.representativeTitle} onChange={set("representativeTitle")} />
            <Input label="Đầu mối tuyển dụng" value={f.recruitmentContactName} onChange={set("recruitmentContactName")} />
            <Input label="Email tuyển dụng" type="email" value={f.recruitmentContactEmail} error={errors.recruitmentContactEmail} onChange={set("recruitmentContactEmail")} />
            <Input label="Điện thoại tuyển dụng" type="tel" value={f.recruitmentContactPhone} onChange={set("recruitmentContactPhone")} />
          </div>
        </Card>

        <Card>
          <CardHeader title="Thành viên tuyển dụng" description="Quyền truy cập theo thành viên chưa khả dụng vì hệ thống hiện chỉ lưu một chủ sở hữu cho mỗi doanh nghiệp." />
          <div className="flex items-start gap-3 p-5 text-sm text-slate-600"><UserRound className="mt-0.5 size-5 shrink-0 text-slate-400" /><p>Mô hình dữ liệu hiện tại chưa có bảng thành viên hoặc vai trò nội bộ. Để tránh hiển thị chức năng giả, phần quản lý thành viên chưa được bật.</p></div>
        </Card>

        <div className="flex justify-end"><Button icon={Save} disabled={saving} onClick={() => save(false)}>{saving ? "Đang lưu…" : isNew ? "Tạo hồ sơ doanh nghiệp" : "Lưu hồ sơ doanh nghiệp"}</Button></div>
      </div>

      <aside className="space-y-4 xl:sticky xl:top-24">
        <Card className="p-5">
          <div className="flex items-center justify-between"><h2 className="text-sm font-semibold text-slate-900">Trạng thái xác minh</h2><StatusBadge map={VERIFY_STATUS} value={st} /></div>
          <div className="mt-4 text-sm text-slate-600">
            {st === "VERIFIED" && <p className="flex items-start gap-2"><BadgeCheck className="mt-0.5 size-5 shrink-0 text-emerald-500" aria-hidden="true" />Đã xác minh ngày {formatDate(companyState.verifiedAt)}. Bạn có thể sử dụng tính năng Khám phá ứng viên.</p>}
            {st === "PENDING" && <p className="flex items-start gap-2"><Clock className="mt-0.5 size-5 shrink-0 text-amber-500" aria-hidden="true" />Hồ sơ đang chờ Quản trị viên đối chiếu.</p>}
            {st === "NEEDS_ADDITIONAL_DOCUMENTS" && (
              <div className="space-y-2">
                <p className="flex items-start gap-2"><AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-500" aria-hidden="true" />Quản trị viên yêu cầu bổ sung tài liệu xác minh.</p>
                {companyState.verificationRejectionReason && (
                  <Alert tone="warning" title="Yêu cầu bổ sung">{companyState.verificationRejectionReason}</Alert>
                )}
              </div>
            )}
            {st === "REJECTED" && <div className="space-y-2"><p className="flex items-start gap-2"><XCircle className="mt-0.5 size-5 shrink-0 text-danger-500" aria-hidden="true" />Hồ sơ cần được bổ sung trước khi nộp lại.</p><Alert tone="danger" title="Lý do từ chối">{companyState.verificationRejectionReason || "Quản trị viên chưa nhập lý do. Vui lòng liên hệ bộ phận hỗ trợ."}</Alert></div>}
            {st === "UNVERIFIED" && <p className="flex items-start gap-2"><ShieldCheck className="mt-0.5 size-5 shrink-0 text-slate-400" aria-hidden="true" />Hoàn thiện thông tin pháp nhân và tải tài liệu PDF để bắt đầu xác minh.</p>}
          </div>
          {assetError && <Alert className="mt-4" tone="danger" title="Tệp doanh nghiệp">{assetError}</Alert>}
          {isNew && <Alert className="mt-4" tone="info">Hãy lưu hồ sơ doanh nghiệp trước khi tải hình ảnh hoặc tài liệu.</Alert>}
          {assetLoading && <p role="status" className="mt-3 text-xs text-slate-500">Đang tải danh sách tệp…</p>}
          <div
            className="mt-4 border-t border-slate-100 pt-4"
            onDragOver={(event) => {
              if (!company.id || uploadingKind) return;
              event.preventDefault();
            }}
            onDrop={(event) => {
              event.preventDefault();
              if (!company.id || uploadingKind) return;
              const dropped = event.dataTransfer?.files?.[0];
              if (dropped) upload("VERIFICATION_DOCUMENT", dropped);
            }}
          >
            <div className="mb-2 flex items-center justify-between"><h3 className="text-xs font-semibold text-slate-700">Tài liệu xác minh (PDF)</h3><label className={`inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-primary-700 ${!company.id || uploadingKind ? "pointer-events-none opacity-50" : ""}`}><Upload size={14} />{uploadingKind === "VERIFICATION_DOCUMENT" ? "Đang tải…" : "Tải lên"}<input className="sr-only" type="file" accept="application/pdf,.pdf" disabled={!company.id || !!uploadingKind} onChange={(event) => { upload("VERIFICATION_DOCUMENT", event.target.files?.[0]); event.target.value = ""; }} /></label></div>
            <p className="mb-3 text-[11px] text-slate-500">Kéo thả hoặc chọn tệp PDF (tối đa 10 MB). Chỉ chủ doanh nghiệp và Admin truy cập được; không hiển thị công khai.</p>
            {documents.length === 0 ? <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-3.5 text-center text-xs text-slate-500">Chưa có tài liệu xác minh — kéo thả tệp PDF vào đây hoặc bấm Tải lên.</p> : <ul className="space-y-2">{documents.map((asset) => <li key={asset.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 p-2.5 transition-colors hover:bg-slate-50"><span className="min-w-0 truncate text-xs font-medium text-slate-700">{asset.fileName}<small className="block text-slate-400">{asset.fileSize < 1024 * 1024 ? `${Math.max(1, Math.round(asset.fileSize / 1024))} KB` : `${(asset.fileSize / 1024 / 1024).toFixed(1)} MB`}</small></span><button type="button" className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-primary-600" aria-label={`Tải ${asset.fileName}`} onClick={() => downloadCompanyAsset(session, asset.contentUrl, asset.fileName)}><Download size={15} /></button></li>)}</ul>}
          </div>
          {(["UNVERIFIED", "REJECTED", "NEEDS_ADDITIONAL_DOCUMENTS"].includes(st)) && (
            <Button className="mt-4 w-full" icon={Send} loading={saving} disabled={!readyForVerification || uploadingKind !== ""} onClick={() => { if (validate()) setConfirmVerify(true); }}>
              {st === "UNVERIFIED" ? "Nộp hồ sơ xác minh" : "Gửi lại hồ sơ xác minh"}
            </Button>
          )}
          {!readyForVerification && ["UNVERIFIED", "REJECTED", "NEEDS_ADDITIONAL_DOCUMENTS"].includes(st) && <p className="mt-2 text-xs text-slate-500">Cần tên pháp nhân, mã số thuế, địa chỉ và ít nhất một tệp PDF.</p>}
        </Card>

        {trustSignals && (
          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                <ShieldAlert className="size-4 text-primary-600" aria-hidden="true" />
                Tín hiệu tin cậy doanh nghiệp
              </h2>
              <Badge tone={trustSignals.hasCriticalSignal ? "danger" : "success"}>
                {trustSignals.hasCriticalSignal ? "Cần chú ý" : "Ổn định"}
              </Badge>
            </div>
            <dl className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg bg-slate-50 p-2.5">
                <dt className="text-slate-500">Từ chối / Thu hồi</dt>
                <dd className="mt-0.5 font-semibold tabular-nums text-slate-900">
                  {trustSignals.rejectedVerificationCount} / {trustSignals.revokedVerificationCount}
                </dd>
              </div>
              <div className="rounded-lg bg-slate-50 p-2.5">
                <dt className="text-slate-500">Tin ẩn / Báo cáo mở</dt>
                <dd className="mt-0.5 font-semibold tabular-nums text-slate-900">
                  {trustSignals.hiddenOrRejectedJobs} / {trustSignals.openJobReports}
                </dd>
              </div>
            </dl>
            {trustSignals.reasons?.length > 0 && (
              <ul className="mt-3 space-y-1 text-xs text-slate-600">
                {trustSignals.reasons.map((r, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span className="mt-1 size-1.5 shrink-0 rounded-full bg-amber-500" aria-hidden="true" />
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}

        {company.id && (
          <Card className="p-5">
            <h2 className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              <History className="size-4 text-primary-600" aria-hidden="true" />
              Lịch sử xác minh
            </h2>
            <PortalTimeline
              emptyText="Chưa có lịch sử xác minh."
              items={history.map((entry) => ({
                id: entry.id,
                title: VERIFICATION_ACTION[entry.action]?.label || entry.action,
                subtitle: `${VERIFY_STATUS[entry.fromStatus]?.label || entry.fromStatus || "—"} → ${VERIFY_STATUS[entry.toStatus]?.label || entry.toStatus}`,
                note: entry.reason || undefined,
                meta: `${entry.actorRole || "SYSTEM"} · ${formatDateTime(entry.createdAt)}`,
              }))}
            />
          </Card>
        )}
        <Alert tone="info" title="Xác minh doanh nghiệp">Hồ sơ đầy đủ giúp tăng độ tin cậy và mở khóa các tính năng tuyển dụng dành cho doanh nghiệp đã xác minh.</Alert>
      </aside>
    </div>

    <PortalDrawer open={previewOpen} onClose={() => setPreviewOpen(false)} title={f.name || "Xem trước hồ sơ doanh nghiệp"} description="Bản xem trước thông tin đã nhập" width="max-w-2xl">
      <div className="space-y-5">
        <div role="img" aria-label="Ảnh bìa xem trước" className="grid h-44 place-items-center rounded-2xl bg-gradient-to-br from-primary-100 to-cyan-50 bg-cover bg-center" style={f.coverImageUrl ? { backgroundImage: `url("${imageFor(f.coverImageUrl)}")` } : undefined}>{!f.coverImageUrl && <Building2 className="size-10 text-primary-300" />}</div>
        <div className="flex items-center gap-4"><div className="grid size-16 place-items-center overflow-hidden rounded-xl border border-slate-200 bg-white">{f.logoUrl ? <div role="img" aria-label="Logo doanh nghiệp xem trước" className="size-full bg-contain bg-center bg-no-repeat" style={{ backgroundImage: `url("${imageFor(f.logoUrl)}")` }} /> : <Building2 className="size-7 text-slate-300" />}</div><div><h2 className="text-lg font-bold text-slate-900">{f.name || "Tên doanh nghiệp"}</h2><p className="text-sm text-slate-500">{[f.industry, f.companySize, f.address].filter(Boolean).join(" · ") || "Ngành nghề · Quy mô · Địa chỉ"}</p></div></div>
        <div className="space-y-4"><PreviewSection title="Giới thiệu" value={f.description} /><PreviewSection title="Văn hóa" value={f.cultureDescription} /><PreviewSection title="Phúc lợi" value={f.benefitsDescription} /></div>
        <div className="rounded-xl border border-slate-200 p-4"><h3 className="text-sm font-semibold text-slate-900">Liên hệ tuyển dụng</h3><p className="mt-1 text-sm text-slate-600">{f.recruitmentContactName || "Đầu mối tuyển dụng"} · {f.recruitmentContactEmail || f.recruitmentContactPhone || "Chưa cập nhật liên hệ"}</p></div>
      </div>
    </PortalDrawer>

    <PortalConfirmModal open={confirmVerify} onClose={() => setConfirmVerify(false)} onConfirm={() => save(true)} busy={saving} tone="primary" title="Nộp hồ sơ xác minh doanh nghiệp" confirmLabel="Lưu & nộp xác minh" description="Thông tin pháp nhân và các tài liệu PDF sẽ được chuyển tới Quản trị viên. Hãy kiểm tra nội dung trước khi gửi." />
  </>;
}

function PreviewSection({ title, value }) {
  return <section><h3 className="text-sm font-semibold text-slate-900">{title}</h3><p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-slate-600">{value || "Chưa cập nhật."}</p></section>;
}
