"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Eye,
  FileCheck2,
  RefreshCw,
  Search,
  Send,
  UserCheck,
  XCircle,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  Modal,
  PageHeader,
  PortalEmptyState,
  PortalErrorState,
  PortalSkeleton,
  PortalStatCard,
  Select,
  Textarea,
} from "@/components/portal-ui";
import {
  confirmApplicationHire,
  loadRecruiterOffers,
  loadRecruiterOffersSummary,
  recordOfferResponse,
  sendApplicationOffer,
  withdrawApplicationOffer,
} from "@/lib/ats-workflow";
import {
  cx,
  formatDate,
  formatDateTime,
  OFFER_RESPONSE_SOURCE,
  OFFER_STATUS,
  WORK_TYPES,
} from "@/lib/format";
import { resolveOfferPreviewFields } from "@/lib/admin-metrics";
import { useSession } from "@/lib/hooks";
import { toast, useStore } from "@/lib/store";

const STATUS_TABS = [
  { key: "", label: "Tất cả" },
  { key: "DRAFT", label: "Bản nháp" },
  { key: "SENT", label: "Đã gửi" },
  { key: "ACCEPTED", label: "Đã đồng ý" },
  { key: "DECLINED", label: "Từ chối" },
  { key: "WITHDRAWN", label: "Đã thu hồi" },
  { key: "EXPIRED", label: "Hết hạn" },
];

function fmtMoney(amount, currency = "VND") {
  if (amount == null) return "—";
  return `${Number(amount).toLocaleString("vi-VN")} ${currency || "VND"}`;
}

export default function RecruiterOffersClient() {
  const session = useSession("RECRUITER");
  const jobs = useStore((s) => s.jobs);

  const [statusFilter, setStatusFilter] = useState("");
  const [jobFilter, setJobFilter] = useState("");
  const [keyword, setKeyword] = useState("");
  const [sortBy, setSortBy] = useState("createdAt");
  const [page, setPage] = useState(0);

  const [summary, setSummary] = useState(null);
  const [offers, setOffers] = useState([]);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Action modals
  const [previewTarget, setPreviewTarget] = useState(null);
  const [sendTarget, setSendTarget] = useState(null);
  const [withdrawTarget, setWithdrawTarget] = useState(null);
  const [withdrawReason, setWithdrawReason] = useState("");

  const [responseTarget, setResponseTarget] = useState(null);
  const [responseForm, setResponseForm] = useState({
    response: "ACCEPTED",
    source: "EMAIL",
    evidenceReference: "",
    confirmationNote: "",
  });

  const [hireTarget, setHireTarget] = useState(null);
  const [hireForm, setHireForm] = useState({
    employmentStartDate: "",
    confirmationSource: "EMAIL",
    evidenceReference: "",
    confirmationNote: "",
  });

  const companyId = session?.companyId;
  const companyJobs = useMemo(
    () => jobs.filter((j) => !companyId || String(j.companyId) === String(companyId)),
    [jobs, companyId]
  );

  const buildOfferParams = useCallback(() => {
    const listParams = {
      page,
      size: 20,
      sortBy,
      direction: "DESC",
    };
    if (statusFilter) listParams.status = statusFilter;
    if (jobFilter) listParams.jobId = jobFilter;
    if (keyword.trim()) listParams.keyword = keyword.trim();
    const summaryParams = jobFilter ? { jobId: jobFilter } : {};
    return { listParams, summaryParams };
  }, [page, sortBy, statusFilter, jobFilter, keyword]);

  const fetchData = useCallback(
    async ({ silent = false } = {}) => {
      if (!session) return;
      if (silent) setRefreshing(true);
      else setLoading(true);
      setError("");
      try {
        const { listParams, summaryParams } = buildOfferParams();
        const [listData, summaryData] = await Promise.all([
          loadRecruiterOffers(session, listParams),
          loadRecruiterOffersSummary(session, summaryParams),
        ]);
        setOffers(Array.isArray(listData?.content) ? listData.content : []);
        setTotalPages(Number(listData?.totalPages ?? 0));
        setTotalElements(Number(listData?.totalElements ?? 0));
        setSummary(summaryData || null);
      } catch (err) {
        setError(err?.message || "Không thể tải danh sách Offer.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [session, buildOfferParams]
  );

  const sessionId = session?.id;
  const accessToken = session?.accessToken;

  useEffect(() => {
    if (!sessionId || !accessToken) return undefined;
    let active = true;
    const authSession = { id: sessionId, accessToken };
    const { listParams, summaryParams } = buildOfferParams();
    Promise.all([
      loadRecruiterOffers(authSession, listParams),
      loadRecruiterOffersSummary(authSession, summaryParams),
    ])
      .then(([listData, summaryData]) => {
        if (!active) return;
        setOffers(Array.isArray(listData?.content) ? listData.content : []);
        setTotalPages(Number(listData?.totalPages ?? 0));
        setTotalElements(Number(listData?.totalElements ?? 0));
        setSummary(summaryData || null);
        setError("");
      })
      .catch((err) => {
        if (active) setError(err?.message || "Không thể tải danh sách Offer.");
      })
      .finally(() => {
        if (active) {
          setLoading(false);
          setRefreshing(false);
        }
      });
    return () => { active = false; };
  }, [sessionId, accessToken, buildOfferParams]);

  const counts = summary?.countsByStatus || {};
  const closedCount =
    Number(counts.DECLINED || 0) + Number(counts.EXPIRED || 0) + Number(counts.WITHDRAWN || 0);

  const handleSendOffer = async () => {
    if (!sendTarget) return;
    setSubmitting(true);
    try {
      await sendApplicationOffer(session, sendTarget.applicationId, sendTarget.id);
      toast("Đã gửi Offer cho ứng viên.", "success");
      setSendTarget(null);
      fetchData({ silent: true });
    } catch (err) {
      toast(err?.message || "Không thể gửi Offer.", "danger");
    } finally {
      setSubmitting(false);
    }
  };

  const handleWithdrawOffer = async (e) => {
    e.preventDefault();
    if (!withdrawTarget) return;
    if (!withdrawReason.trim()) {
      toast("Vui lòng nhập lý do thu hồi Offer.", "warning");
      return;
    }
    setSubmitting(true);
    try {
      await withdrawApplicationOffer(session, withdrawTarget.applicationId, withdrawTarget.id, withdrawReason);
      toast("Đã thu hồi Offer.", "success");
      setWithdrawTarget(null);
      setWithdrawReason("");
      fetchData({ silent: true });
    } catch (err) {
      toast(err?.message || "Không thể thu hồi Offer.", "danger");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecordResponse = async (e) => {
    e.preventDefault();
    if (!responseTarget) return;
    if (!responseForm.confirmationNote.trim()) {
      toast("Vui lòng nhập ghi chú xác nhận phản hồi.", "warning");
      return;
    }
    setSubmitting(true);
    try {
      await recordOfferResponse(session, responseTarget.applicationId, responseTarget.id, {
        response: responseForm.response,
        source: responseForm.source,
        evidenceReference: responseForm.evidenceReference.trim() || null,
        confirmationNote: responseForm.confirmationNote.trim(),
      });
      toast("Đã ghi nhận phản hồi Offer.", "success");
      setResponseTarget(null);
      fetchData({ silent: true });
    } catch (err) {
      toast(err?.message || "Không thể ghi nhận phản hồi.", "danger");
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmHire = async (e) => {
    e.preventDefault();
    if (!hireTarget) return;
    if (!hireForm.employmentStartDate || !hireForm.confirmationNote.trim()) {
      toast("Vui lòng nhập ngày nhận việc và ghi chú xác nhận.", "warning");
      return;
    }
    setSubmitting(true);
    try {
      await confirmApplicationHire(session, hireTarget.applicationId, hireTarget.id, {
        employmentStartDate: hireForm.employmentStartDate,
        confirmationSource: hireForm.confirmationSource,
        evidenceReference: hireForm.evidenceReference.trim() || null,
        confirmationNote: hireForm.confirmationNote.trim(),
      });
      toast("Đã xác nhận tuyển dụng thành công (HIRED).", "success");
      setHireTarget(null);
      fetchData({ silent: true });
    } catch (err) {
      toast(err?.message || "Không thể xác nhận tuyển dụng.", "danger");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Quản lý Offer"
        subtitle="Theo dõi toàn bộ thư mời nhận việc, ghi nhận phản hồi ứng viên, thu hồi Offer và xác nhận tuyển dụng chính thức."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => fetchData({ silent: true })} disabled={refreshing}>
              <RefreshCw className={cx("size-4", refreshing && "animate-spin")} aria-hidden="true" />
              Làm mới
            </Button>
            <Link href="/recruiter/applications">
              <Button size="sm">Mở ATS để tạo Offer</Button>
            </Link>
          </div>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <PortalStatCard
          label="Tổng số Offer"
          value={summary?.total ?? totalElements}
          icon={FileCheck2}
          tone="primary"
          onClick={() => { setStatusFilter(""); setPage(0); }}
        />
        <PortalStatCard
          label="Đã gửi · chờ phản hồi"
          value={Number(counts.SENT || 0)}
          icon={Clock}
          tone="warning"
          onClick={() => { setStatusFilter("SENT"); setPage(0); }}
        />
        <PortalStatCard
          label="Ứng viên đồng ý"
          value={Number(counts.ACCEPTED || 0)}
          icon={CheckCircle2}
          tone="success"
          onClick={() => { setStatusFilter("ACCEPTED"); setPage(0); }}
        />
        <PortalStatCard
          label="Từ chối / Thu hồi / Hết hạn"
          value={closedCount}
          icon={XCircle}
          tone="neutral"
          onClick={() => { setStatusFilter("WITHDRAWN"); setPage(0); }}
        />
      </div>

      <Card className="mb-5 p-4">
        <div className="mb-3 flex flex-wrap gap-1.5">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.key;
            const tabCount = tab.key ? Number(counts[tab.key] || 0) : Number(summary?.total ?? totalElements);
            return (
              <button
                key={tab.key || "ALL"}
                type="button"
                onClick={() => {
                  setStatusFilter(tab.key);
                  setPage(0);
                }}
                className={cx(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "border-primary-600 bg-primary-600 text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
                )}
              >
                <span>{tab.label}</span>
                <span
                  className={cx(
                    "rounded-full px-1.5 py-0.5 text-[10px] tabular-nums",
                    active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                  )}
                >
                  {tabCount}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <Input
              type="search"
              placeholder="Tìm theo tên vị trí tuyển dụng..."
              value={keyword}
              onChange={(e) => {
                setKeyword(e.target.value);
                setPage(0);
              }}
              className="pl-9"
            />
          </div>

          <Select
            aria-label="Lọc theo tin tuyển dụng"
            value={jobFilter}
            onChange={(e) => {
              setJobFilter(e.target.value);
              setPage(0);
            }}
            className="w-auto min-w-[190px] max-w-[260px]"
          >
            <option value="">Tất cả tin tuyển dụng</option>
            {companyJobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.title}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Sắp xếp"
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value);
              setPage(0);
            }}
            className="w-auto min-w-[170px]"
          >
            <option value="createdAt">Mới tạo nhất</option>
            <option value="sentAt">Mới gửi nhất</option>
            <option value="expiresAt">Sắp hết hạn</option>
            <option value="responseAt">Phản hồi gần nhất</option>
          </Select>
        </div>
      </Card>

      {loading ? (
        <Card className="p-6"><PortalSkeleton lines={5} /></Card>
      ) : error ? (
        <PortalErrorState title="Không tải được danh sách Offer" description={error} onRetry={() => fetchData()} />
      ) : offers.length === 0 ? (
        <PortalEmptyState
          icon={FileCheck2}
          title="Chưa có Offer nào phù hợp"
          description="Bạn có thể soạn và gửi Offer trực tiếp từ chi tiết hồ sơ ứng viên đang ở giai đoạn Phỏng vấn trong ATS."
          action={
            <Link href="/recruiter/applications">
              <Button>Đi tới quản lý hồ sơ ATS</Button>
            </Link>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Vị trí & Hồ sơ</th>
                  <th className="px-4 py-3">Đề nghị lương</th>
                  <th className="px-4 py-3">Ngày nhận việc / Hạn phản hồi</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {offers.map((offer) => {
                  const st = OFFER_STATUS[offer.status] || { label: offer.status, tone: "neutral" };
                  return (
                    <tr key={offer.id} className="transition-colors hover:bg-slate-50/60">
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-slate-900">{offer.jobTitle || `Tin #${offer.jobId}`}</div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          Offer #{offer.id} · Hồ sơ #{offer.applicationId} · Ứng viên #{offer.candidateId}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold tabular-nums text-slate-900">
                          {fmtMoney(offer.salaryAmount, offer.currency)}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          {WORK_TYPES[offer.employmentType] || offer.employmentType || "—"}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        <div>Nhận việc: <span className="font-medium text-slate-800">{formatDate(offer.employmentStartDate)}</span></div>
                        <div className="mt-0.5 text-slate-500">Hết hạn: {formatDateTime(offer.expiresAt)}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-col items-start gap-1">
                          <Badge tone={st.tone}>{st.label}</Badge>
                          {offer.hireConfirmedAt && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                              <UserCheck className="size-3" aria-hidden="true" />
                              Đã tuyển ({formatDate(offer.hireConfirmedAt)})
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          <Button size="sm" variant="ghost" onClick={() => setPreviewTarget(offer)}>
                            <Eye className="size-3.5" aria-hidden="true" />
                            Xem trước
                          </Button>
                          {offer.status === "DRAFT" && (
                            <Button size="sm" onClick={() => setSendTarget(offer)}>
                              <Send className="size-3.5" aria-hidden="true" />
                              Gửi Offer
                            </Button>
                          )}
                          {offer.status === "SENT" && (
                            <>
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => {
                                  setResponseTarget(offer);
                                  setResponseForm({
                                    response: "ACCEPTED",
                                    source: "EMAIL",
                                    evidenceReference: "",
                                    confirmationNote: "",
                                  });
                                }}
                              >
                                Ghi nhận phản hồi
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  setWithdrawTarget(offer);
                                  setWithdrawReason("");
                                }}
                              >
                                Thu hồi
                              </Button>
                            </>
                          )}
                          {offer.status === "ACCEPTED" && !offer.hireConfirmedAt && (
                            <Button
                              size="sm"
                              onClick={() => {
                                setHireTarget(offer);
                                setHireForm({
                                  employmentStartDate: offer.employmentStartDate || "",
                                  confirmationSource: "EMAIL",
                                  evidenceReference: "",
                                  confirmationNote: "",
                                });
                              }}
                            >
                              <UserCheck className="size-3.5" aria-hidden="true" />
                              Xác nhận tuyển
                            </Button>
                          )}
                          <Link href={`/recruiter/applications?app=${offer.applicationId}`}>
                            <Button size="sm" variant="ghost">
                              ATS
                            </Button>
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-600">
              <span>
                Trang {page + 1} / {totalPages} · Tổng {totalElements} Offer
              </span>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" disabled={page <= 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
                  Trước
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page + 1 >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Sau
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* Offer Preview Modal */}
      <Modal
        open={Boolean(previewTarget)}
        onClose={() => setPreviewTarget(null)}
        title="Xem trước Thư mời nhận việc (Offer)"
        description={previewTarget ? `Offer #${previewTarget.id} · Hồ sơ #${previewTarget.applicationId}` : ""}
      >
        {previewTarget && (() => {
          const pv = resolveOfferPreviewFields(previewTarget);
          return (
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 text-sm leading-relaxed text-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-primary-700">Thư mời nhận việc</p>
                  <h3 className="text-base font-bold text-slate-900">{pv.title}</h3>
                </div>
                <Badge tone={(OFFER_STATUS[previewTarget.status] || { tone: "neutral" }).tone}>
                  {(OFFER_STATUS[previewTarget.status] || { label: previewTarget.status }).label}
                </Badge>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-500">Mức lương đề nghị</span>
                  <p className="mt-0.5 font-semibold tabular-nums text-slate-900">{fmtMoney(pv.salaryAmount, pv.currency)}</p>
                </div>
                <div>
                  <span className="text-slate-500">Hình thức làm việc</span>
                  <p className="mt-0.5 font-medium text-slate-900">{WORK_TYPES[pv.employmentType] || pv.employmentType || "—"}</p>
                </div>
                <div>
                  <span className="text-slate-500">Ngày dự kiến nhận việc</span>
                  <p className="mt-0.5 font-medium text-slate-900">{pv.employmentStartDate ? formatDate(pv.employmentStartDate) : "—"}</p>
                </div>
                <div>
                  <span className="text-slate-500">Hạn phản hồi</span>
                  <p className="mt-0.5 font-medium text-slate-900">{pv.expiresAt ? formatDateTime(pv.expiresAt) : "—"}</p>
                </div>
              </div>
              {pv.benefits && (
                <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700">
                  <p className="font-semibold text-slate-800">Phúc lợi & điều khoản</p>
                  <p className="mt-1 whitespace-pre-line">{pv.benefits}</p>
                </div>
              )}
              {pv.offerLetter && (
                <div className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-700">
                  <p className="font-semibold text-slate-800">Nội dung thư mời</p>
                  <p className="mt-1 max-h-48 overflow-y-auto whitespace-pre-line leading-relaxed">{pv.offerLetter}</p>
                </div>
              )}
              {previewTarget.status === "WITHDRAWN" && (
                <p className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600">
                  Offer này đã được thu hồi. Trạng thái hồ sơ ứng tuyển giữ nguyên theo quy tắc nghiệp vụ.
                </p>
              )}
            </div>
            <div className="flex justify-end">
              <Button variant="secondary" onClick={() => setPreviewTarget(null)}>Đóng</Button>
            </div>
          </div>
          );
        })()}
      </Modal>

      {/* Send Offer Confirm Modal */}
      <Modal
        open={Boolean(sendTarget)}
        onClose={() => !submitting && setSendTarget(null)}
        title="Xác nhận gửi Offer"
        description={sendTarget ? `${sendTarget.jobTitle} · Hồ sơ #${sendTarget.applicationId}` : ""}
      >
        <div className="space-y-4 text-sm text-slate-600">
          <p>
            Thư mời nhận việc với mức lương{" "}
            <strong className="text-slate-900">{sendTarget ? fmtMoney(sendTarget.salaryAmount, sendTarget.currency) : ""}</strong>{" "}
            sẽ được gửi tới ứng viên và chuyển trạng thái hồ sơ sang <strong>Đã gửi Offer</strong>.
          </p>
          <p className="rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-800">
            Lưu ý môi trường phát triển: Email Offer được gửi qua máy chủ SMTP cục bộ (Mailpit), không gửi email thương mại thật.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setSendTarget(null)} disabled={submitting}>
              Hủy
            </Button>
            <Button onClick={handleSendOffer} disabled={submitting}>
              {submitting ? "Đang gửi…" : "Xác nhận gửi Offer"}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Withdraw Offer Modal */}
      <Modal
        open={Boolean(withdrawTarget)}
        onClose={() => !submitting && setWithdrawTarget(null)}
        title="Thu hồi thư mời nhận việc?"
        description={withdrawTarget ? `Offer #${withdrawTarget.id} · ${withdrawTarget.jobTitle}` : ""}
      >
        <form onSubmit={handleWithdrawOffer} className="space-y-4">
          <p className="rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2.5 text-xs text-amber-900">
            Hồ sơ sẽ quay lại vòng phỏng vấn (<strong>INTERVIEWING</strong> theo hệ thống V13). Bạn có thể tạo thư mời mới và lịch sử Offer cũ vẫn được lưu đầy đủ.
          </p>
          <Field label="Lý do thu hồi Offer" required>
            <Textarea
              rows={3}
              placeholder="Ví dụ: Điều chỉnh kế hoạch tuyển dụng hoặc thay đổi yêu cầu vị trí..."
              value={withdrawReason}
              onChange={(e) => setWithdrawReason(e.target.value)}
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setWithdrawTarget(null)} disabled={submitting}>
              Đóng
            </Button>
            <Button type="submit" variant="danger" disabled={submitting}>
              {submitting ? "Đang thu hồi…" : "Xác nhận thu hồi"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Record Response Modal */}
      <Modal
        open={Boolean(responseTarget)}
        onClose={() => !submitting && setResponseTarget(null)}
        title="Ghi nhận phản hồi Offer từ ứng viên"
        description={responseTarget ? `Offer #${responseTarget.id} · ${responseTarget.jobTitle}` : ""}
      >
        <form onSubmit={handleRecordResponse} className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Kết quả phản hồi" required>
              <Select
                value={responseForm.response}
                onChange={(e) => setResponseForm((f) => ({ ...f, response: e.target.value }))}
              >
                <option value="ACCEPTED">Ứng viên đồng ý (ACCEPTED)</option>
                <option value="DECLINED">Ứng viên từ chối (DECLINED)</option>
              </Select>
            </Field>
            <Field label="Nguồn xác nhận" required>
              <Select
                value={responseForm.source}
                onChange={(e) => setResponseForm((f) => ({ ...f, source: e.target.value }))}
              >
                {Object.entries(OFFER_RESPONSE_SOURCE).map(([k, label]) => (
                  <option key={k} value={k}>{label}</option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Mã đối chiếu / bằng chứng (tùy chọn)">
            <Input
              placeholder="Ví dụ: email-thread-123"
              value={responseForm.evidenceReference}
              onChange={(e) => setResponseForm((f) => ({ ...f, evidenceReference: e.target.value }))}
            />
          </Field>
          <Field label="Ghi chú xác nhận" required>
            <Textarea
              rows={3}
              placeholder="Đã đối chiếu email xác nhận của ứng viên..."
              value={responseForm.confirmationNote}
              onChange={(e) => setResponseForm((f) => ({ ...f, confirmationNote: e.target.value }))}
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setResponseTarget(null)} disabled={submitting}>
              Hủy
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Đang lưu…" : "Lưu phản hồi"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Confirm Hire Modal */}
      <Modal
        open={Boolean(hireTarget)}
        onClose={() => !submitting && setHireTarget(null)}
        title="Xác nhận tuyển dụng chính thức (HIRED)"
        description={hireTarget ? `Offer #${hireTarget.id} · ${hireTarget.jobTitle}` : ""}
      >
        <form onSubmit={handleConfirmHire} className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Ngày chính thức nhận việc" required>
              <Input
                type="date"
                value={hireForm.employmentStartDate}
                onChange={(e) => setHireForm((f) => ({ ...f, employmentStartDate: e.target.value }))}
              />
            </Field>
            <Field label="Nguồn xác nhận" required>
              <Select
                value={hireForm.confirmationSource}
                onChange={(e) => setHireForm((f) => ({ ...f, confirmationSource: e.target.value }))}
              >
                {Object.entries(OFFER_RESPONSE_SOURCE).map(([k, label]) => (
                  <option key={k} value={k}>{label}</option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Mã đối chiếu (tùy chọn)">
            <Input
              placeholder="Ví dụ: hop-dong-thu-viec-01"
              value={hireForm.evidenceReference}
              onChange={(e) => setHireForm((f) => ({ ...f, evidenceReference: e.target.value }))}
            />
          </Field>
          <Field label="Ghi chú xác nhận nhận việc" required>
            <Textarea
              rows={3}
              placeholder="Đã xác nhận ứng viên hoàn tất thủ tục nhận việc..."
              value={hireForm.confirmationNote}
              onChange={(e) => setHireForm((f) => ({ ...f, confirmationNote: e.target.value }))}
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setHireTarget(null)} disabled={submitting}>
              Hủy
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Đang xác nhận…" : "Xác nhận HIRED"}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
