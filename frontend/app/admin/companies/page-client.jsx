"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Download, Eye, FileText, Globe, MapPin, X } from "lucide-react";
import {
  Button, Card, PageHeader, PortalConfirmModal, PortalDrawer,
  PortalEmptyState, PortalPagination, PortalSearchInput, StatusBadge, Tabs, Textarea,
} from "@/components/portal-ui";
import { useStore, reviewCompany, refreshAdminData } from "@/lib/store";
import { useSession } from "@/lib/hooks";
import { downloadCompanyAsset, loadAdminCompanyAssets } from "@/lib/company-assets";
import { VERIFY_STATUS, formatDate } from "@/lib/format";
import { AdminDataStatus } from "@/components/admin-data-status";

const PAGE_SIZE = 8;

export default function AdminCompanies() {
  const companies = useStore((s) => s.companies);
  const session = useSession();
  const status = useStore((s) => s.dataStatus.companies);
  const [tab, setTab] = useState("PENDING");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const [detail, setDetail] = useState(null);
  const [confirmState, setConfirmState] = useState(null);
  const [busyCompanyId, setBusyCompanyId] = useState(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [reviewError, setReviewError] = useState("");
  const [assets, setAssets] = useState([]);
  const [assetsCompanyId, setAssetsCompanyId] = useState(null);
  const [assetError, setAssetError] = useState("");

  useEffect(() => {
    if (!detail?.id) return undefined;
    let active = true;
    loadAdminCompanyAssets(session, detail.id)
      .then((items) => { if (active) { setAssets(Array.isArray(items) ? items : []); setAssetsCompanyId(detail.id); setAssetError(""); } })
      .catch((error) => { if (active) { setAssetsCompanyId(detail.id); setAssetError(error.message || "Không tải được tài liệu doanh nghiệp."); } });
    return () => { active = false; };
  }, [detail?.id, session]);
  const companyAssets = assetsCompanyId === detail?.id ? assets : [];

  const filtered = useMemo(() => {
    const keyword = q.trim().toLowerCase();
    return companies.filter((c) => {
      if (tab !== "ALL" && c.verificationStatus !== tab) return false;
      if (!keyword) return true;
      return `${c.name} ${c.taxCode} ${c.industry} ${c.address}`.toLowerCase().includes(keyword);
    });
  }, [companies, tab, q]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const shown = filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  const executeConfirm = async () => {
    if (!confirmState || busyCompanyId !== null) return;
    const { company, approve } = confirmState;
    if (!approve && !rejectionReason.trim()) {
      setReviewError("Vui lòng nhập lý do từ chối để doanh nghiệp biết nội dung cần bổ sung.");
      return;
    }
    setReviewError("");
    setBusyCompanyId(company.id);
    const res = await reviewCompany(company.id, approve, rejectionReason);
    setBusyCompanyId(null);
    if (res?.ok) {
      setConfirmState(null);
      setRejectionReason("");
      if (detail?.id === company.id) setDetail(res.company);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Kiểm duyệt pháp nhân"
        title="Xác minh doanh nghiệp"
        description="Đối chiếu thông tin pháp nhân trước khi cấp quyền sử dụng Candidate Discovery và hiển thị huy hiệu xác minh."
      />
      <AdminDataStatus status={status} onRetry={refreshAdminData} />
      {status && !status.loading && !status.error && (
        <>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <Tabs
              value={tab}
              onChange={(v) => { setTab(v); setPage(0); }}
              tabs={[
                { key: "PENDING", label: "Chờ duyệt", count: companies.filter((c) => c.verificationStatus === "PENDING").length },
                { key: "VERIFIED", label: "Đã xác minh", count: companies.filter((c) => c.verificationStatus === "VERIFIED").length },
                { key: "UNVERIFIED", label: "Chưa nộp" },
                { key: "REJECTED", label: "Bị từ chối" },
                { key: "ALL", label: "Tất cả", count: companies.length },
              ]}
            />
            <PortalSearchInput
              className="w-64 max-w-full"
              ariaLabel="Tìm doanh nghiệp"
              value={q}
              onChange={(val) => { setQ(val); setPage(0); }}
              placeholder="Tìm tên, MST, lĩnh vực…"
            />
          </div>

          {shown.length === 0 ? (
            <PortalEmptyState
              title="Không có doanh nghiệp phù hợp"
              description="Thử chuyển trạng thái kiểm duyệt hoặc xóa từ khóa tìm kiếm."
            />
          ) : (
            <>
              <div className="grid gap-4 md:grid-cols-2">
                {shown.map((c) => (
                  <Card key={c.id} className="p-5">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-semibold text-slate-900">{c.name || "(Chưa đặt tên)"}</h3>
                      <StatusBadge map={VERIFY_STATUS} value={c.verificationStatus} />
                    </div>
                    <dl className="mt-3 space-y-1.5 text-sm text-slate-600">
                      <div className="flex gap-2">
                        <dt className="w-24 shrink-0 text-slate-400">MST</dt>
                        <dd className={c.taxCode ? "font-mono" : "text-danger-600"}>{c.taxCode || "Chưa cung cấp"}</dd>
                      </div>
                      <div className="flex gap-2">
                        <dt className="w-24 shrink-0 text-slate-400">Lĩnh vực</dt>
                        <dd>{c.industry || "—"} · {c.companySize || "—"}</dd>
                      </div>
                      <div className="flex gap-2">
                        <dt className="w-24 shrink-0 text-slate-400"><Globe className="size-4" aria-hidden="true" /></dt>
                        <dd className={c.website ? "truncate" : "text-danger-600"}>{c.website || "Chưa có website"}</dd>
                      </div>
                      <div className="flex gap-2">
                        <dt className="w-24 shrink-0 text-slate-400"><MapPin className="size-4" aria-hidden="true" /></dt>
                        <dd className={c.address ? "" : "text-danger-600"}>{c.address || "Chưa có địa chỉ"}</dd>
                      </div>
                      {c.verifiedAt && (
                        <div className="flex gap-2">
                          <dt className="w-24 shrink-0 text-slate-400">Xác minh</dt>
                          <dd>{formatDate(c.verifiedAt)}</dd>
                        </div>
                      )}
                    </dl>
                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                      <Button size="sm" variant="secondary" icon={Eye} onClick={() => setDetail(c)}>
                        Chi tiết
                      </Button>
                      {c.verificationStatus === "PENDING" && (
                        <>
                          <Button
                            size="sm"
                            icon={Check}
                            disabled={busyCompanyId !== null}
                          onClick={() => { setReviewError(""); setConfirmState({ company: c, approve: true }); }}
                          >
                            Xác minh
                          </Button>
                          <Button
                            size="sm"
                            variant="dangerSoft"
                            icon={X}
                            disabled={busyCompanyId !== null}
                            onClick={() => { setReviewError(""); setRejectionReason(""); setConfirmState({ company: c, approve: false }); }}
                          >
                            Từ chối
                          </Button>
                        </>
                      )}
                    </div>
                  </Card>
                ))}
              </div>
              <PortalPagination className="mt-5" page={safePage} totalPages={totalPages} onPageChange={setPage} />
            </>
          )}
        </>
      )}

      <PortalDrawer
        open={!!detail}
        onClose={() => setDetail(null)}
        title={detail?.name || "Hồ sơ doanh nghiệp"}
        description={detail ? `Mã doanh nghiệp #${detail.id}` : ""}
        headerActions={
          detail && filtered.length > 1 && (() => {
            const idx = filtered.findIndex((x) => x.id === detail.id);
            const prev = idx > 0 ? filtered[idx - 1] : null;
            const next = idx >= 0 && idx < filtered.length - 1 ? filtered[idx + 1] : null;
            return (
              <div className="flex items-center gap-1" aria-label="Chuyển doanh nghiệp kiểm duyệt">
                <button
                  type="button"
                  disabled={!prev}
                  onClick={() => prev && setDetail(prev)}
                  aria-label="Doanh nghiệp trước"
                  title="Doanh nghiệp trước"
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-800 disabled:opacity-40"
                >
                  <ChevronLeft className="size-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={!next}
                  onClick={() => next && setDetail(next)}
                  aria-label="Doanh nghiệp tiếp theo"
                  title="Doanh nghiệp tiếp theo"
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-800 disabled:opacity-40"
                >
                  <ChevronRight className="size-4" aria-hidden="true" />
                </button>
              </div>
            );
          })()
        }
        footer={
          detail?.verificationStatus === "PENDING" ? (
            <>
              <Button
                size="sm"
                variant="dangerSoft"
                icon={X}
                disabled={busyCompanyId !== null}
                onClick={() => { setReviewError(""); setRejectionReason(""); setConfirmState({ company: detail, approve: false }); }}
              >
                Từ chối hồ sơ
              </Button>
              <Button
                size="sm"
                icon={Check}
                disabled={busyCompanyId !== null}
                onClick={() => { setReviewError(""); setConfirmState({ company: detail, approve: true }); }}
              >
                Xác minh pháp nhân
              </Button>
            </>
          ) : (
            <Button size="sm" variant="secondary" onClick={() => setDetail(null)}>Đóng</Button>
          )
        }
      >
        {detail && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3">
              <span className="text-slate-500">Trạng thái</span>
              <StatusBadge map={VERIFY_STATUS} value={detail.verificationStatus} />
            </div>
            <dl className="space-y-2.5">
              <div><dt className="text-xs text-slate-400">Mã số thuế</dt><dd className="font-mono font-medium text-slate-900">{detail.taxCode || "Chưa cung cấp"}</dd></div>
              <div><dt className="text-xs text-slate-400">Website</dt><dd className="text-slate-800">{detail.website || "Chưa cung cấp"}</dd></div>
              <div><dt className="text-xs text-slate-400">Lĩnh vực & Quy mô</dt><dd className="text-slate-800">{detail.industry || "—"} · {detail.companySize || "—"}</dd></div>
              <div><dt className="text-xs text-slate-400">Địa chỉ văn phòng</dt><dd className="text-slate-800">{detail.address || "Chưa cung cấp"}</dd></div>
              <div><dt className="text-xs text-slate-400">Giới thiệu doanh nghiệp</dt><dd className="mt-1 whitespace-pre-line rounded-xl bg-slate-50 p-3 leading-relaxed text-slate-700">{detail.description || "Chưa có mô tả."}</dd></div>
              <div><dt className="text-xs text-slate-400">Văn hóa & phúc lợi</dt><dd className="mt-1 whitespace-pre-line text-slate-700">{[detail.cultureDescription, detail.benefitsDescription].filter(Boolean).join("\n\n") || "Chưa cung cấp."}</dd></div>
              <div><dt className="text-xs text-slate-400">Người đại diện</dt><dd className="text-slate-800">{[detail.representativeName, detail.representativeTitle].filter(Boolean).join(" · ") || "Chưa cung cấp"}</dd></div>
            </dl>
            <section className="border-t border-slate-100 pt-4">
              <h3 className="font-semibold text-slate-900">Tài liệu xác minh</h3>
              {assetsCompanyId !== detail.id && <p role="status" className="mt-2 text-xs text-slate-500">Đang tải tài liệu…</p>}
              {assetError && <p role="alert" className="mt-2 text-xs text-danger-600">{assetError}</p>}
              {assetsCompanyId === detail.id && !assetError && companyAssets.filter((asset) => asset.kind === "VERIFICATION_DOCUMENT").length === 0 && <p className="mt-2 text-xs text-slate-500">Doanh nghiệp chưa tải tài liệu xác minh.</p>}
              <ul className="mt-2 space-y-2">{companyAssets.filter((asset) => asset.kind === "VERIFICATION_DOCUMENT").map((asset) => <li key={asset.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 p-2.5"><span className="flex min-w-0 items-center gap-2 truncate text-xs text-slate-700"><FileText size={15} className="shrink-0 text-slate-400" />{asset.fileName}</span><button type="button" className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100" aria-label={`Tải ${asset.fileName}`} onClick={() => downloadCompanyAsset(session, asset.contentUrl, asset.fileName)}><Download size={15} /></button></li>)}</ul>
            </section>
          </div>
        )}
      </PortalDrawer>

      <PortalConfirmModal
        open={!!confirmState}
        onClose={() => setConfirmState(null)}
        onConfirm={executeConfirm}
        busy={busyCompanyId !== null}
        tone={confirmState?.approve ? "primary" : "danger"}
        title={confirmState?.approve ? "Xác minh doanh nghiệp" : "Từ chối hồ sơ xác minh"}
        confirmLabel={confirmState?.approve ? "Xác nhận duyệt" : "Xác nhận từ chối"}
        description={
          confirmState
            ? confirmState.approve
              ? `Xác nhận pháp nhân cho "${confirmState.company.name || "(Chưa đặt tên)"}"? Doanh nghiệp sẽ được cấp huy hiệu xác minh và mở quyền Candidate Discovery.`
              : `Từ chối hồ sơ xác minh của "${confirmState.company.name || "(Chưa đặt tên)"}"? Doanh nghiệp cần bổ sung thông tin và nộp lại.`
            : ""
        }
      >
        {confirmState && !confirmState.approve && <Textarea label="Lý do từ chối" required rows={4} maxLength={1000} value={rejectionReason} error={reviewError} onChange={(event) => { setRejectionReason(event.target.value); if (reviewError) setReviewError(""); }} placeholder="Nêu rõ thông tin hoặc tài liệu doanh nghiệp cần bổ sung…" />}
      </PortalConfirmModal>
    </>
  );
}
