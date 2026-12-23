"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Eye, EyeOff, FileText } from "lucide-react";
import {
  Button, Card, Modal, PageHeader, PortalDrawer, PortalEmptyState,
  PortalPagination, PortalSearchInput, Select, StatusBadge, Table, Tabs, Td, Textarea, Th,
} from "@/components/portal-ui";
import { RiskBadge } from "@/components/job-parts";
import { useStore, setJobStatus, refreshAdminData } from "@/lib/store";
import { JOB_STATUS, LEVELS, WORK_TYPES, formatDate, formatSalary } from "@/lib/format";
import { AdminDataStatus } from "@/components/admin-data-status";

const PAGE_SIZE = 10;

export default function AdminJobs() {
  const jobs = useStore((s) => s.jobs);
  const companies = useStore((s) => s.companies);
  const status = useStore((s) => s.dataStatus.jobs);
  const [tab, setTab] = useState("PENDING_REVIEW");
  const [riskFilter, setRiskFilter] = useState("ALL");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const [detail, setDetail] = useState(null);
  const [confirmState, setConfirmState] = useState(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [busyJobId, setBusyJobId] = useState(null);

  const companyNameOf = (job) =>
    job.companyName || companies.find((c) => c.id === job.companyId)?.name || "—";

  const filtered = useMemo(() => {
    const keyword = q.trim().toLowerCase();
    return jobs.filter((j) => {
      if (tab !== "ALL" && j.status !== tab) return false;
      if (riskFilter !== "ALL" && j.riskLevel !== riskFilter) return false;
      if (!keyword) return true;
      const comp = j.companyName || companies.find((c) => c.id === j.companyId)?.name || "";
      return `${j.title} ${comp} ${j.location}`.toLowerCase().includes(keyword);
    });
  }, [jobs, companies, tab, riskFilter, q]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const shown = filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  const runModeration = async (job, nextStatus, reason = null) => {
    if (busyJobId !== null) return;
    setBusyJobId(job.id);
    const res = await setJobStatus(job.id, nextStatus, reason);
    setBusyJobId(null);
    if (res?.ok) {
      setConfirmState(null);
      setRejectionReason("");
      if (detail?.id === job.id) setDetail(res.job);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Kiểm duyệt nội dung"
        title="Kiểm duyệt tin tuyển dụng"
        description="Duyệt tin chờ đăng hoặc ẩn tin có dấu hiệu vi phạm. Quyết định hiển thị công khai thuộc về Quản trị viên."
      />
      <AdminDataStatus status={status} onRetry={refreshAdminData} />
      {status && !status.loading && !status.error && (
        <>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <Tabs
              value={tab}
              onChange={(v) => { setTab(v); setPage(0); }}
              tabs={[
                { key: "PENDING_REVIEW", label: "Chờ duyệt", count: jobs.filter((j) => j.status === "PENDING_REVIEW").length },
                { key: "PUBLISHED", label: "Đang đăng", count: jobs.filter((j) => j.status === "PUBLISHED").length },
                { key: "HIDDEN", label: "Đã ẩn" },
                { key: "CLOSED", label: "Đã đóng" },
                { key: "ALL", label: "Tất cả", count: jobs.length },
              ]}
            />
            <div className="flex flex-wrap items-center gap-2">
              <Select
                wrapperClassName="w-40"
                aria-label="Lọc theo mức rủi ro"
                value={riskFilter}
                onChange={(e) => { setRiskFilter(e.target.value); setPage(0); }}
              >
                <option value="ALL">Mọi mức rủi ro</option>
                <option value="HIGH">Rủi ro cao</option>
                <option value="MEDIUM">Rủi ro trung bình</option>
                <option value="LOW">Rủi ro thấp</option>
              </Select>
              <PortalSearchInput
                className="w-56 max-w-full"
                ariaLabel="Tìm tin tuyển dụng"
                value={q}
                onChange={(val) => { setQ(val); setPage(0); }}
                placeholder="Tìm tiêu đề, doanh nghiệp…"
              />
            </div>
          </div>

          {shown.length === 0 ? (
            <PortalEmptyState
              title="Không có tin tuyển dụng phù hợp"
              description="Thử đổi tab trạng thái, mức rủi ro hoặc từ khóa tìm kiếm."
            />
          ) : (
            <>
              <Card>
                <Table stickyHeader className="min-w-[820px]">
                  <thead>
                    <tr>
                      <Th>Tin tuyển dụng</Th>
                      <Th>Doanh nghiệp</Th>
                      <Th>Trạng thái</Th>
                      <Th>Rủi ro & tín hiệu</Th>
                      <Th className="text-right">Thao tác</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((j) => (
                      <tr key={j.id} className="hover:bg-slate-50/60">
                        <Td className="max-w-64">
                          <button
                            type="button"
                            onClick={() => setDetail(j)}
                            className="text-left font-medium text-slate-900 hover:text-primary-700"
                          >
                            {j.title}
                          </button>
                          <p className="mt-0.5 text-xs text-slate-500">{j.location || "—"} · {formatSalary(j)}</p>
                        </Td>
                        <Td>{companyNameOf(j)}</Td>
                        <Td><StatusBadge map={JOB_STATUS} value={j.status} /></Td>
                        <Td className="max-w-72">
                          <RiskBadge level={j.riskLevel} />
                          {j.riskSignals?.length > 0 && (
                            <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-xs text-slate-500">
                              {j.riskSignals.slice(0, 2).map((s) => <li key={s}>{s}</li>)}
                              {j.riskSignals.length > 2 && <li>+{j.riskSignals.length - 2} dấu hiệu khác</li>}
                            </ul>
                          )}
                        </Td>
                        <Td className="text-right">
                          <div className="flex justify-end gap-1.5">
                            <Button size="sm" variant="ghost" icon={FileText} onClick={() => setDetail(j)} aria-label={`Xem chi tiết ${j.title}`} />
                            {j.status === "PENDING_REVIEW" && (
                              <Button
                                size="sm"
                                icon={Check}
                                loading={busyJobId === j.id}
                                disabled={busyJobId !== null}
                                onClick={() => runModeration(j, "PUBLISHED")}
                              >
                                Duyệt đăng
                              </Button>
                            )}
                            {["PUBLISHED", "PENDING_REVIEW"].includes(j.status) && (
                              <Button
                                size="sm"
                                variant="dangerSoft"
                                icon={EyeOff}
                                disabled={busyJobId !== null}
                                onClick={() => setConfirmState({ job: j, nextStatus: "HIDDEN" })}
                              >
                                Ẩn
                              </Button>
                            )}
                            {j.status === "HIDDEN" && (
                              <Button
                                size="sm"
                                variant="secondary"
                                icon={Eye}
                                disabled={busyJobId !== null}
                                onClick={() => runModeration(j, "PUBLISHED")}
                              >
                                {busyJobId === j.id ? "Đang mở…" : "Hiện lại"}
                              </Button>
                            )}
                          </div>
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </Card>
              <PortalPagination className="mt-5" page={safePage} totalPages={totalPages} onPageChange={setPage} />
            </>
          )}
        </>
      )}

      <PortalDrawer
        open={!!detail}
        onClose={() => setDetail(null)}
        title={detail?.title || "Chi tiết tin tuyển dụng"}
        description={detail ? `${companyNameOf(detail)} · #${detail.id}` : ""}
        width="max-w-lg"
        headerActions={
          detail && filtered.length > 1 && (() => {
            const idx = filtered.findIndex((x) => x.id === detail.id);
            const prev = idx > 0 ? filtered[idx - 1] : null;
            const next = idx >= 0 && idx < filtered.length - 1 ? filtered[idx + 1] : null;
            return (
              <div className="flex items-center gap-1" aria-label="Chuyển tin kiểm duyệt">
                <button
                  type="button"
                  disabled={!prev}
                  onClick={() => prev && setDetail(prev)}
                  aria-label="Tin trước"
                  title="Tin trước"
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-800 disabled:opacity-40"
                >
                  <ChevronLeft className="size-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={!next}
                  onClick={() => next && setDetail(next)}
                  aria-label="Tin tiếp theo"
                  title="Tin tiếp theo"
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-800 disabled:opacity-40"
                >
                  <ChevronRight className="size-4" aria-hidden="true" />
                </button>
              </div>
            );
          })()
        }
        footer={
          detail && (
            <>
              <Button size="sm" variant="secondary" href={`/jobs?job=${detail.id}`}>Mở trang công khai</Button>
              {detail.status === "PENDING_REVIEW" && (
                <Button size="sm" icon={Check} disabled={busyJobId !== null} onClick={() => runModeration(detail, "PUBLISHED")}>
                  Duyệt đăng
                </Button>
              )}
              {["PUBLISHED", "PENDING_REVIEW"].includes(detail.status) && (
                <Button size="sm" variant="danger" icon={EyeOff} disabled={busyJobId !== null} onClick={() => setConfirmState({ job: detail, nextStatus: "HIDDEN" })}>
                  Ẩn tin
                </Button>
              )}
              {detail.status === "HIDDEN" && (
                <Button size="sm" variant="primary" icon={Eye} disabled={busyJobId !== null} onClick={() => runModeration(detail, "PUBLISHED")}>
                  Hiện lại
                </Button>
              )}
            </>
          )
        }
      >
        {detail && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3">
              <StatusBadge map={JOB_STATUS} value={detail.status} />
              <RiskBadge level={detail.riskLevel} />
            </div>
            {detail.riskSignals?.length > 0 && (
              <div className="rounded-xl border border-danger-200 bg-danger-50/70 p-3">
                <p className="font-semibold text-danger-800">Tín hiệu rủi ro tự động</p>
                <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-danger-700">
                  {detail.riskSignals.map((sig) => <li key={sig}>{sig}</li>)}
                </ul>
              </div>
            )}
            <dl className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-slate-400">Cấp bậc</dt><dd className="font-medium">{LEVELS[detail.level] || detail.level}</dd></div>
              <div className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-slate-400">Hình thức</dt><dd className="font-medium">{WORK_TYPES[detail.workType] || detail.workType}</dd></div>
              <div className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-slate-400">Mức lương</dt><dd className="font-medium">{formatSalary(detail)}</dd></div>
              <div className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-slate-400">Hạn nộp</dt><dd className="font-medium">{detail.expiresAt ? formatDate(detail.expiresAt) : "Không giới hạn"}</dd></div>
            </dl>
            <div>
              <h4 className="font-semibold text-slate-900">Mô tả công việc</h4>
              <p className="mt-1 whitespace-pre-line text-slate-600">{detail.description || "Không có mô tả."}</p>
            </div>
            {detail.requirements?.length > 0 && (
              <div>
                <h4 className="font-semibold text-slate-900">Yêu cầu</h4>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-slate-600">
                  {detail.requirements.map((item, idx) => <li key={idx}>{item}</li>)}
                </ul>
              </div>
            )}
            {detail.sourceUrl && (
              <p className="text-xs text-slate-500">
                Nguồn kiểm chứng:{" "}
                <Link href={detail.sourceUrl} target="_blank" rel="noreferrer" className="text-primary-700 underline">
                  {detail.sourceUrl}
                </Link>
              </p>
            )}
          </div>
        )}
      </PortalDrawer>

      <Modal
        open={!!confirmState}
        onClose={busyJobId !== null ? undefined : () => { setConfirmState(null); setRejectionReason(""); }}
        title="Từ chối / Ẩn tin tuyển dụng"
        description={confirmState ? confirmState.job.title : ""}
        footer={
          <>
            <Button variant="secondary" onClick={() => { setConfirmState(null); setRejectionReason(""); }} disabled={busyJobId !== null}>Hủy</Button>
            <Button
              variant="danger"
              disabled={busyJobId !== null}
              onClick={() => confirmState && runModeration(confirmState.job, confirmState.nextStatus, rejectionReason.trim() || null)}
            >
              {busyJobId !== null ? "Đang xử lý…" : "Xác nhận ẩn tin"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Tin tuyển dụng sẽ bị gỡ khỏi kết quả tìm kiếm công khai và Matching. Nhà tuyển dụng sẽ nhìn thấy lý do từ chối để chỉnh sửa và gửi duyệt lại.
          </p>
          <Textarea
            label="Lý do từ chối / ẩn tin"
            rows={3}
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
            placeholder="Ví dụ: Thiếu thông tin mô tả công việc cụ thể hoặc có nội dung yêu cầu đóng phí."
          />
        </div>
      </Modal>
    </>
  );
}
