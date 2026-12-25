"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BadgeCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Eye,
  FilePlus2,
  FileText,
  Globe,
  History,
  MapPin,
  ShieldOff,
  X,
  XCircle,
} from "lucide-react";
import {
  Button,
  Card,
  Modal,
  PageHeader,
  PortalDrawer,
  PortalEmptyState,
  PortalErrorState,
  PortalPagination,
  PortalRefreshingBadge,
  PortalSearchInput,
  PortalSkeleton,
  PortalStatCard,
  PortalTimeline,
  StatusBadge,
  Table,
  Tabs,
  Td,
  Textarea,
  Th,
} from "@/components/portal-ui";
import { mapCompanyFromBackend } from "@/lib/apiClient";
import { useAdminPage } from "@/lib/useAdminPage";
import {
  sanitizeAdminKeyword,
  clampAdminPageSize,
  ADMIN_JOB_SERVICE_MAX_PAGE_SIZE,
  normalizeCompanyVerificationStats,
} from "@/lib/admin-metrics";
import {
  useStore,
  reviewCompany,
  requestCompanyDocuments,
  revokeCompanyVerification,
  refreshAdminData,
} from "@/lib/store";
import { useSession } from "@/lib/hooks";
import {
  downloadCompanyAsset,
  loadAdminCompanyAssets,
  loadAdminCompanyVerificationHistory,
  loadAdminVerificationStats,
} from "@/lib/company-assets";
import { VERIFICATION_ACTION, VERIFY_STATUS, formatDate, formatDateTime } from "@/lib/format";
import { AdminDataStatus } from "@/components/admin-data-status";

const PAGE_SIZE = 8;

const ACTION_META = {
  approve: {
    title: "Xác minh doanh nghiệp",
    confirmLabel: "Xác nhận phê duyệt",
    tone: "primary",
    needsReason: false,
    reasonLabel: "",
  },
  request_docs: {
    title: "Yêu cầu bổ sung tài liệu",
    confirmLabel: "Gửi yêu cầu bổ sung",
    tone: "primary",
    needsReason: true,
    reasonLabel: "Nội dung cần bổ sung (hiển thị cho doanh nghiệp)",
  },
  reject: {
    title: "Từ chối hồ sơ xác minh",
    confirmLabel: "Xác nhận từ chối",
    tone: "danger",
    needsReason: true,
    reasonLabel: "Lý do từ chối (hiển thị cho doanh nghiệp)",
  },
  revoke: {
    title: "Thu hồi trạng thái xác minh",
    confirmLabel: "Xác nhận thu hồi",
    tone: "danger",
    needsReason: true,
    reasonLabel: "Lý do thu hồi xác minh",
  },
};

export default function AdminCompanies() {
  const session = useSession();
  const sessionId = session?.id;
  const accessToken = session?.accessToken;
  const [tab, setTab] = useState("PENDING");
  const [q, setQ] = useState("");
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(15);
  const [detail, setDetail] = useState(null);
  const [confirmState, setConfirmState] = useState(null); // { company, action: "approve"|"reject"|"request_docs"|"revoke" }
  const [busyCompanyId, setBusyCompanyId] = useState(null);
  const [reason, setReason] = useState("");
  const [internalNote, setInternalNote] = useState("");
  const [reviewError, setReviewError] = useState("");
  const [stats, setStats] = useState(null);
  const [assets, setAssets] = useState([]);
  const [assetsCompanyId, setAssetsCompanyId] = useState(null);
  const [assetError, setAssetError] = useState("");
  const [history, setHistory] = useState([]);
  const [historyCompanyId, setHistoryCompanyId] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => {
      const next = sanitizeAdminKeyword(q);
      if (next !== keyword) {
        setKeyword(next);
        setPage(0);
      }
    }, 280);
    return () => clearTimeout(t);
  }, [q, keyword]);

  const { rows: companies, totalElements, totalPages, loading, error, reload } = useAdminPage(
    "/api/admin/companies",
    {
      status: tab !== "ALL" ? tab : undefined,
      keyword: keyword || undefined,
      page,
      size: clampAdminPageSize(pageSize, ADMIN_JOB_SERVICE_MAX_PAGE_SIZE),
    },
    { mapItem: mapCompanyFromBackend }
  );

  const refreshStats = useCallback(() => {
    if (!sessionId || !accessToken) return;
    loadAdminVerificationStats({ id: sessionId, accessToken }).then(setStats).catch(() => {});
  }, [sessionId, accessToken]);

  useEffect(() => {
    if (!sessionId || !accessToken) return undefined;
    let active = true;
    loadAdminVerificationStats({ id: sessionId, accessToken })
      .then((d) => { if (active) setStats(d); })
      .catch(() => {});
    return () => { active = false; };
  }, [sessionId, accessToken]);

  useEffect(() => {
    if (!detail?.id) return undefined;
    let active = true;
    loadAdminCompanyAssets(session, detail.id)
      .then((items) => {
        if (active) {
          setAssets(Array.isArray(items) ? items : []);
          setAssetsCompanyId(detail.id);
          setAssetError("");
        }
      })
      .catch((error) => {
        if (active) {
          setAssetsCompanyId(detail.id);
          setAssetError(error.message || "Không tải được tài liệu doanh nghiệp.");
        }
      });
    loadAdminCompanyVerificationHistory(session, detail.id, 0, 20)
      .then((res) => {
        if (active) {
          setHistory(Array.isArray(res?.content) ? res.content : []);
          setHistoryCompanyId(detail.id);
        }
      })
      .catch(() => {
        if (active) {
          setHistory([]);
          setHistoryCompanyId(detail.id);
        }
      });
    return () => { active = false; };
  }, [detail?.id, session]);

  const companyAssets = assetsCompanyId === detail?.id ? assets : [];
  const companyHistory = historyCompanyId === detail?.id ? history : [];

  const shown = companies;
  const normalizedStats = useMemo(
    () => (stats ? normalizeCompanyVerificationStats(stats) : null),
    [stats]
  );

  const openActionModal = (company, action) => {
    setReviewError("");
    setReason("");
    setInternalNote("");
    setConfirmState({ company, action });
  };

  const executeConfirm = async () => {
    if (!confirmState || busyCompanyId !== null) return;
    const { company, action } = confirmState;
    const meta = ACTION_META[action];
    if (meta.needsReason && !reason.trim()) {
      setReviewError("Vui lòng nhập lý do rõ ràng trước khi xác nhận.");
      return;
    }
    setReviewError("");
    setBusyCompanyId(company.id);
    let res;
    if (action === "approve") {
      res = await reviewCompany(company.id, true);
    } else if (action === "reject") {
      res = await reviewCompany(company.id, false, reason);
    } else if (action === "request_docs") {
      res = await requestCompanyDocuments(company.id, reason, internalNote);
    } else if (action === "revoke") {
      res = await revokeCompanyVerification(company.id, reason, internalNote);
    }
    setBusyCompanyId(null);
    if (res?.ok) {
      setConfirmState(null);
      setReason("");
      setInternalNote("");
      refreshStats();
      reload();
      if (detail?.id === company.id) {
        setDetail(res.company);
        loadAdminCompanyVerificationHistory(session, company.id, 0, 20)
          .then((h) => setHistory(Array.isArray(h?.content) ? h.content : []))
          .catch(() => {});
      }
    }
  };

  const activeMeta = confirmState ? ACTION_META[confirmState.action] : null;

  return (
    <>
      <PageHeader
        eyebrow="Kiểm duyệt pháp nhân"
        title="Xác minh doanh nghiệp"
        description="Đối chiếu thông tin pháp nhân, tài liệu riêng tư và lịch sử xác minh trước khi cấp hoặc thu hồi huy hiệu xác minh."
      />
      {error && <PortalErrorState message={error} onRetry={reload} />}

      {normalizedStats && (
        <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <PortalStatCard
            icon={Clock}
            tone="warning"
            label="Đang chờ duyệt"
            value={normalizedStats.pending}
            onClick={() => { setTab("PENDING"); setPage(0); }}
          />
          <PortalStatCard
            icon={AlertTriangle}
            tone="warning"
            label="Cần bổ sung tài liệu"
            value={normalizedStats.needsAdditionalDocuments}
            onClick={() => { setTab("NEEDS_ADDITIONAL_DOCUMENTS"); setPage(0); }}
          />
          <PortalStatCard
            icon={BadgeCheck}
            tone="success"
            label="Đã xác minh"
            value={normalizedStats.verified}
            onClick={() => { setTab("VERIFIED"); setPage(0); }}
          />
          <PortalStatCard
            icon={XCircle}
            tone="danger"
            label="Bị từ chối"
            value={normalizedStats.rejected}
            hint={
              normalizedStats.historicalRevokedEvents !== null
                ? `Lịch sử thu hồi xác minh: ${normalizedStats.historicalRevokedEvents} lượt (không cộng vào tổng trạng thái hiện tại)`
                : undefined
            }
            onClick={() => { setTab("REJECTED"); setPage(0); }}
          />
        </div>
      )}

      {normalizedStats && (
        <div
          role="note"
          data-testid="admin-companies-scope-note"
          className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/90 bg-slate-50/80 px-3.5 py-2 text-xs text-slate-600"
        >
          <span>
            4 thẻ trên thống kê <strong>hàng đợi xác minh</strong> ({normalizedStats.pending + normalizedStats.needsAdditionalDocuments + normalizedStats.verified + normalizedStats.rejected} doanh nghiệp đã nộp hồ sơ). Doanh nghiệp mới tạo ở trạng thái <strong>Chưa nộp</strong> vẫn được tính trong Tổng doanh nghiệp trên Tổng quan.
          </span>
          <button
            type="button"
            onClick={() => { setTab("UNVERIFIED"); setPage(0); }}
            className="shrink-0 font-semibold text-indigo-700 hover:underline cursor-pointer"
          >
            Xem doanh nghiệp chưa nộp →
          </button>
        </div>
      )}

      {!error && (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <Tabs
              value={tab}
              onChange={(v) => { setTab(v); setPage(0); }}
              tabs={[
                { key: "PENDING", label: "Chờ duyệt", count: normalizedStats?.pending },
                { key: "NEEDS_ADDITIONAL_DOCUMENTS", label: "Cần bổ sung", count: normalizedStats?.needsAdditionalDocuments },
                { key: "VERIFIED", label: "Đã xác minh", count: normalizedStats?.verified },
                { key: "UNVERIFIED", label: "Chưa nộp", count: normalizedStats?.unverified },
                { key: "REJECTED", label: "Bị từ chối", count: normalizedStats?.rejected },
                { key: "ALL", label: "Tất cả", count: normalizedStats?.total },
              ]}
            />
            <PortalSearchInput
              className="w-64 max-w-full"
              ariaLabel="Tìm doanh nghiệp"
              value={q}
              onChange={setQ}
              placeholder="Tìm tên doanh nghiệp hoặc MST…"
            />
          </div>

          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500" role="status">
            <span>
              Hiển thị <strong>{shown.length}</strong> / <strong>{totalElements}</strong> doanh nghiệp (Trang {page + 1}/{Math.max(1, totalPages)})
            </span>
            <div className="flex items-center gap-2">
              <PortalRefreshingBadge active={loading && companies.length > 0} />
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                <span>Số dòng:</span>
                <select
                  aria-label="Số dòng mỗi trang"
                  value={pageSize}
                  onChange={(e) => { setPageSize(Number(e.target.value)); setPage(0); }}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700"
                >
                  {[10, 15, 20, 50].map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </label>
            </div>
          </div>

          {loading && companies.length === 0 ? (
            <Card className="p-5"><PortalSkeleton lines={6} /></Card>
          ) : shown.length === 0 ? (
            <PortalEmptyState
              title="Không có doanh nghiệp phù hợp"
              description="Thử chuyển trạng thái kiểm duyệt hoặc xóa từ khóa tìm kiếm."
            />
          ) : (
            <>
              {/* Desktop Table View */}
              <div className="hidden lg:block">
                <Card>
                  <Table stickyHeader className="min-w-[860px]">
                    <thead>
                      <tr>
                        <Th>Doanh nghiệp & MST</Th>
                        <Th>Lĩnh vực & Địa chỉ</Th>
                        <Th>Trạng thái</Th>
                        <Th className="text-right">Thao tác</Th>
                      </tr>
                    </thead>
                    <tbody>
                      {shown.map((c) => (
                        <tr key={c.id} className="hover:bg-slate-50/60">
                          <Td className="max-w-72">
                            <button
                              type="button"
                              onClick={() => setDetail(c)}
                              className="text-left font-semibold text-slate-900 hover:text-primary-700"
                            >
                              {c.name || "(Chưa đặt tên)"}
                            </button>
                            <p className="mt-0.5 font-mono text-xs text-slate-500">
                              MST: {c.taxCode || "Chưa cung cấp"}
                            </p>
                          </Td>
                          <Td className="max-w-72 text-xs text-slate-600">
                            <p className="truncate">{c.industry || "—"} · {c.companySize || "—"}</p>
                            <p className="mt-0.5 truncate text-slate-500">{c.address || "Chưa cung cấp"}</p>
                          </Td>
                          <Td className="whitespace-nowrap">
                            <StatusBadge map={VERIFY_STATUS} value={c.verificationStatus} />
                          </Td>
                          <Td className="whitespace-nowrap text-right">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <Button size="sm" variant="secondary" icon={Eye} onClick={() => setDetail(c)}>
                                Xem hồ sơ
                              </Button>
                              {c.verificationStatus === "PENDING" && (
                                <>
                                  <Button size="sm" icon={Check} disabled={busyCompanyId !== null} onClick={() => openActionModal(c, "approve")}>
                                    Phê duyệt
                                  </Button>
                                  <Button size="sm" variant="soft" icon={FilePlus2} disabled={busyCompanyId !== null} onClick={() => openActionModal(c, "request_docs")}>
                                    Bổ sung
                                  </Button>
                                  <Button size="sm" variant="dangerSoft" icon={X} disabled={busyCompanyId !== null} onClick={() => openActionModal(c, "reject")}>
                                    Từ chối
                                  </Button>
                                </>
                              )}
                              {c.verificationStatus === "VERIFIED" && (
                                <Button size="sm" variant="dangerSoft" icon={ShieldOff} disabled={busyCompanyId !== null} onClick={() => openActionModal(c, "revoke")}>
                                  Thu hồi
                                </Button>
                              )}
                            </div>
                          </Td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </Card>
              </div>

              {/* Mobile / Tablet Card View */}
              <div className="grid gap-4 md:grid-cols-2 lg:hidden">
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
                        <dt className="w-24 shrink-0 text-slate-400">Website</dt>
                        <dd className="flex items-center gap-1 truncate">
                          <Globe className="size-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                          {c.website || "Chưa có"}
                        </dd>
                      </div>
                      <div className="flex gap-2">
                        <dt className="w-24 shrink-0 text-slate-400">Địa chỉ</dt>
                        <dd className="flex items-center gap-1">
                          <MapPin className="size-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                          {c.address || "Chưa cung cấp"}
                        </dd>
                      </div>
                      {c.verifiedAt && (
                        <div className="flex gap-2">
                          <dt className="w-24 shrink-0 text-slate-400">Duyệt ngày</dt>
                          <dd>{formatDate(c.verifiedAt)}</dd>
                        </div>
                      )}
                    </dl>
                    <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                      <Button size="sm" variant="secondary" icon={Eye} onClick={() => setDetail(c)}>
                        Xem hồ sơ
                      </Button>
                      {c.verificationStatus === "PENDING" && (
                        <>
                          <Button size="sm" icon={Check} disabled={busyCompanyId !== null} onClick={() => openActionModal(c, "approve")}>
                            Phê duyệt
                          </Button>
                          <Button size="sm" variant="soft" icon={FilePlus2} disabled={busyCompanyId !== null} onClick={() => openActionModal(c, "request_docs")}>
                            Bổ sung
                          </Button>
                          <Button size="sm" variant="dangerSoft" icon={X} disabled={busyCompanyId !== null} onClick={() => openActionModal(c, "reject")}>
                            Từ chối
                          </Button>
                        </>
                      )}
                      {c.verificationStatus === "VERIFIED" && (
                        <Button size="sm" variant="dangerSoft" icon={ShieldOff} disabled={busyCompanyId !== null} onClick={() => openActionModal(c, "revoke")}>
                          Thu hồi
                        </Button>
                      )}
                    </div>
                  </Card>
                ))}
              </div>
              <PortalPagination className="mt-5" page={page} totalPages={totalPages} onPageChange={setPage} />
            </>
          )}
        </>
      )}

      <PortalDrawer
        open={!!detail}
        onClose={() => setDetail(null)}
        title={detail?.name || "Hồ sơ doanh nghiệp"}
        description={detail ? `Mã doanh nghiệp #${detail.id}` : ""}
        width="max-w-xl"
        headerActions={
          detail && shown.length > 1 && (() => {
            const idx = shown.findIndex((x) => x.id === detail.id);
            const prev = idx > 0 ? shown[idx - 1] : null;
            const next = idx >= 0 && idx < shown.length - 1 ? shown[idx + 1] : null;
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
              <Button size="sm" variant="dangerSoft" icon={X} disabled={busyCompanyId !== null} onClick={() => openActionModal(detail, "reject")}>
                Từ chối
              </Button>
              <Button size="sm" variant="secondary" icon={FilePlus2} disabled={busyCompanyId !== null} onClick={() => openActionModal(detail, "request_docs")}>
                Yêu cầu bổ sung
              </Button>
              <Button size="sm" icon={Check} disabled={busyCompanyId !== null} onClick={() => openActionModal(detail, "approve")}>
                Xác minh pháp nhân
              </Button>
            </>
          ) : detail?.verificationStatus === "VERIFIED" ? (
            <>
              <Button size="sm" variant="dangerSoft" icon={ShieldOff} disabled={busyCompanyId !== null} onClick={() => openActionModal(detail, "revoke")}>
                Thu hồi xác minh
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setDetail(null)}>Đóng</Button>
            </>
          ) : (
            <Button size="sm" variant="secondary" onClick={() => setDetail(null)}>Đóng</Button>
          )
        }
      >
        {detail && (
          <div className="space-y-5 text-sm">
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
              <h3 className="font-semibold text-slate-900">Tài liệu xác minh riêng tư</h3>
              {assetsCompanyId !== detail.id && <p role="status" className="mt-2 text-xs text-slate-500">Đang tải tài liệu…</p>}
              {assetError && <p role="alert" className="mt-2 text-xs text-danger-600">{assetError}</p>}
              {assetsCompanyId === detail.id && !assetError && companyAssets.filter((asset) => asset.kind === "VERIFICATION_DOCUMENT").length === 0 && (
                <p className="mt-2 text-xs text-slate-500">Doanh nghiệp chưa tải tài liệu xác minh.</p>
              )}
              <ul className="mt-2 space-y-2">
                {companyAssets
                  .filter((asset) => asset.kind === "VERIFICATION_DOCUMENT")
                  .map((asset) => (
                    <li key={asset.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 p-2.5">
                      <span className="flex min-w-0 items-center gap-2 truncate text-xs text-slate-700">
                        <FileText size={15} className="shrink-0 text-slate-400" aria-hidden="true" />
                        {asset.fileName}
                      </span>
                      <button
                        type="button"
                        className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-primary-600"
                        aria-label={`Tải ${asset.fileName}`}
                        onClick={() => downloadCompanyAsset(session, asset.contentUrl, asset.fileName)}
                      >
                        <Download size={15} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
              </ul>
            </section>

            <section className="border-t border-slate-100 pt-4">
              <h3 className="mb-3 flex items-center gap-1.5 font-semibold text-slate-900">
                <History className="size-4 text-primary-600" aria-hidden="true" />
                Lịch sử xác minh
              </h3>
              <PortalTimeline
                emptyText="Chưa có lịch sử xác minh cho doanh nghiệp này."
                items={companyHistory.map((entry) => ({
                  id: entry.id,
                  title: VERIFICATION_ACTION[entry.action]?.label || entry.action,
                  subtitle: `${VERIFY_STATUS[entry.fromStatus]?.label || entry.fromStatus || "—"} → ${VERIFY_STATUS[entry.toStatus]?.label || entry.toStatus}`,
                  note: [entry.reason, entry.note ? `Ghi chú nội bộ: ${entry.note}` : ""].filter(Boolean).join("\n") || undefined,
                  meta: `${entry.actorRole || "SYSTEM"} #${entry.actorUserId ?? "—"} · ${formatDateTime(entry.createdAt)}`,
                }))}
              />
            </section>
          </div>
        )}
      </PortalDrawer>

      <Modal
        open={!!confirmState}
        onClose={busyCompanyId !== null ? undefined : () => setConfirmState(null)}
        title={activeMeta?.title || "Xác nhận thao tác"}
        description={confirmState?.company?.name || "(Chưa đặt tên)"}
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmState(null)} disabled={busyCompanyId !== null}>
              Hủy
            </Button>
            <Button
              variant={activeMeta?.tone === "danger" ? "danger" : "primary"}
              onClick={executeConfirm}
              loading={busyCompanyId !== null}
            >
              {activeMeta?.confirmLabel || "Xác nhận"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {confirmState?.action === "approve" && (
            <p className="text-sm leading-relaxed text-slate-600">
              Xác nhận pháp nhân cho <strong>{confirmState.company.name || "(Chưa đặt tên)"}</strong>? Doanh nghiệp sẽ được cấp huy hiệu xác minh và mở quyền Candidate Discovery.
            </p>
          )}
          {activeMeta?.needsReason && (
            <>
              <Textarea
                label={activeMeta.reasonLabel}
                required
                rows={3}
                maxLength={1000}
                value={reason}
                error={reviewError}
                onChange={(event) => {
                  setReason(event.target.value);
                  if (reviewError) setReviewError("");
                }}
                placeholder="Nêu rõ lý do hoặc tài liệu cần bổ sung…"
              />
              {(confirmState?.action === "request_docs" || confirmState?.action === "revoke") && (
                <Textarea
                  label="Ghi chú nội bộ (chỉ Admin thấy, không bắt buộc)"
                  rows={2}
                  maxLength={500}
                  value={internalNote}
                  onChange={(event) => setInternalNote(event.target.value)}
                  placeholder="Ghi chú kiểm duyệt nội bộ…"
                />
              )}
            </>
          )}
        </div>
      </Modal>
    </>
  );
}
