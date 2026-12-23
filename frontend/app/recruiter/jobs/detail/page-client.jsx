"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle, ArrowLeft, CalendarClock, CheckCircle2, Copy, Eye,
  History, MapPin, Pencil, RefreshCw, Send, ShieldAlert, ShieldCheck,
  Users, XCircle,
} from "lucide-react";
import {
  Alert, Badge, Button, Card, CardHeader, Input, Modal, PageHeader,
  PortalConfirmModal, PortalEmptyState, PortalErrorState, PortalSkeleton,
  PortalStatCard, PortalTimeline, StatusBadge,
} from "@/components/portal-ui";
import { RiskBadge } from "@/components/job-parts";
import {
  loadRecruiterJobDetail, setJobStatus, duplicateJob, reopenJob, extendJob,
} from "@/lib/store";
import { useSession } from "@/lib/hooks";
import {
  EDUCATION, JOB_STATUS, LEVELS, WORK_TYPES, formatDate, formatDateTime, formatSalary,
} from "@/lib/format";

const AUDIT_LABELS = {
  JOB_CREATED: "Tạo bản nháp tin tuyển dụng",
  JOB_UPDATED: "Cập nhật nội dung tin tuyển dụng",
  JOB_DUPLICATED: "Sao chép thành bản nháp mới",
  JOB_SUBMITTED: "Gửi kiểm duyệt",
  JOB_APPROVED: "Quản trị viên phê duyệt đăng",
  JOB_REJECTED: "Quản trị viên từ chối kiểm duyệt",
  JOB_HIDDEN: "Quản trị viên ẩn tin đang đăng",
  JOB_CLOSED: "Đóng tin tuyển dụng",
  JOB_EXTENDED: "Gia hạn ngày hết hạn",
  JOB_REOPENED: "Mở lại / gửi duyệt lại",
};

function defaultFutureDate(days = 30) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export default function RecruiterJobDetailClient() {
  const router = useRouter();
  const session = useSession();
  const [jobId] = useState(() => {
    if (typeof window === "undefined") return 0;
    try {
      return Number(new URLSearchParams(window.location.search).get("id")) || 0;
    } catch {
      return 0;
    }
  });

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadTick, setReloadTick] = useState(0);
  const [busy, setBusy] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [deadlineModal, setDeadlineModal] = useState(null); // "extend" | "reopen"
  const [newDeadline, setNewDeadline] = useState(() => defaultFutureDate(30));
  const [deadlineError, setDeadlineError] = useState("");

  useEffect(() => {
    if (!session || !jobId) return;
    let active = true;
    loadRecruiterJobDetail(jobId).then((res) => {
      if (!active) return;
      if (res.ok) {
        setData(res);
        setError("");
      } else {
        setError(res.error || "Không thể tải chi tiết tin tuyển dụng.");
      }
      setLoading(false);
    });
    return () => { active = false; };
  }, [session, jobId, reloadTick]);

  const reload = () => {
    setLoading(true);
    setError("");
    setReloadTick((n) => n + 1);
  };

  if (!jobId) {
    return (
      <>
        <PageHeader eyebrow="Quản lý tin" title="Chi tiết tin tuyển dụng" />
        <PortalEmptyState
          title="Thiếu mã tin tuyển dụng"
          description="Hãy chọn một tin từ danh sách tin tuyển dụng để xem chi tiết."
          action={<Button href="/recruiter/jobs">Quay lại danh sách</Button>}
        />
      </>
    );
  }

  const job = data?.job;
  const stats = data?.applicationStats;
  const auditLogs = data?.auditLogs || [];
  const isExpired = !!data?.expired;

  const handleSubmitDraft = async () => {
    if (!job || busy) return;
    setBusy(true);
    const res = await setJobStatus(job.id, "PENDING_REVIEW");
    setBusy(false);
    if (res?.ok) reload();
  };

  const handleDuplicate = async () => {
    if (!job || busy) return;
    setBusy(true);
    const res = await duplicateJob(job.id);
    setBusy(false);
    if (res?.ok && res.job?.id) router.push(`/recruiter/jobs/edit?id=${res.job.id}`);
  };

  const handleClose = async () => {
    if (!job || busy) return;
    setBusy(true);
    const res = await setJobStatus(job.id, "CLOSED");
    setBusy(false);
    if (res?.ok) {
      setConfirmClose(false);
      reload();
    }
  };

  const handleDeadlineSubmit = async (event) => {
    event.preventDefault();
    if (!job || busy) return;
    const today = new Date().toISOString().slice(0, 10);
    if (!newDeadline || newDeadline <= today) {
      setDeadlineError("Hạn ứng tuyển mới phải sau ngày hôm nay.");
      return;
    }
    setDeadlineError("");
    setBusy(true);
    const res =
      deadlineModal === "extend"
        ? await extendJob(job.id, newDeadline)
        : await reopenJob(job.id, newDeadline);
    setBusy(false);
    if (res?.ok) {
      setDeadlineModal(null);
      reload();
    } else if (res?.error) {
      setDeadlineError(res.error);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Job Detail Workspace"
        title={job?.title || `Tin tuyển dụng #${jobId}`}
        description={
          job
            ? `Tạo ngày ${formatDate(job.postedAt)}${job.publishedAt ? ` · Đăng ngày ${formatDate(job.publishedAt)}` : ""} · Hạn nộp ${job.expiresAt ? formatDate(job.expiresAt) : "Không giới hạn"} · v${job.version}`
            : "Tổng quan trạng thái kiểm duyệt, hồ sơ ứng tuyển, phân tích rủi ro và nhật ký hoạt động."
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="ghost" icon={ArrowLeft} href="/recruiter/jobs">Danh sách tin</Button>
            {job && (
              <>
                <Button size="sm" variant="secondary" icon={Users} href={`/recruiter/applications?job=${job.id}`}>
                  Ứng viên ({stats?.total ?? 0})
                </Button>
                <Button size="sm" variant="secondary" icon={Copy} disabled={busy} onClick={handleDuplicate}>
                  Sao chép
                </Button>
                <Button size="sm" icon={Pencil} href={`/recruiter/jobs/edit?id=${job.id}`}>
                  Chỉnh sửa
                </Button>
              </>
            )}
          </div>
        }
      />

      {error && <PortalErrorState title="Không thể tải chi tiết tin" description={error} onRetry={reload} />}
      {loading && !job && !error && (
        <Card className="p-6"><PortalSkeleton lines={6} /></Card>
      )}

      {job && (
        <>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge map={JOB_STATUS} value={job.status} />
              {isExpired && <Badge tone="danger">Đã hết hạn nộp hồ sơ</Badge>}
              {job.moderationAction === "REJECTED" && <Badge tone="danger">Bị từ chối kiểm duyệt</Badge>}
              {job.moderationAction === "HIDDEN" && <Badge tone="warning">Đang bị ẩn</Badge>}
              <RiskBadge level={job.riskLevel} />
            </div>
            <div className="flex flex-wrap gap-2">
              {job.status === "DRAFT" && (
                <Button size="sm" icon={Send} disabled={busy} onClick={handleSubmitDraft}>Gửi kiểm duyệt</Button>
              )}
              {["PUBLISHED", "DRAFT", "PENDING_REVIEW"].includes(job.status) && (
                <Button size="sm" variant="secondary" icon={CalendarClock} disabled={busy} onClick={() => { setDeadlineError(""); setDeadlineModal("extend"); }}>
                  Gia hạn
                </Button>
              )}
              {job.status === "PUBLISHED" && (
                <>
                  <Button size="sm" variant="ghost" icon={Eye} href={`/jobs?job=${job.id}`}>Xem công khai</Button>
                  <Button size="sm" variant="dangerSoft" icon={XCircle} disabled={busy} onClick={() => setConfirmClose(true)}>Đóng tin</Button>
                </>
              )}
              {["CLOSED", "HIDDEN"].includes(job.status) && (
                <Button size="sm" icon={RefreshCw} disabled={busy} onClick={() => { setDeadlineError(""); setDeadlineModal("reopen"); }}>
                  {job.status === "HIDDEN" ? "Gửi duyệt lại" : "Mở lại tin"}
                </Button>
              )}
            </div>
          </div>

          {isExpired && (
            <Alert tone="warning" className="mb-5" title="Tin tuyển dụng đã hết hạn">
              Tin đã ngừng hiển thị công khai và ngừng nhận hồ sơ mới. Hãy bấm <strong>Gia hạn</strong> để tiếp tục tuyển dụng (có kiểm tra hạn mức gói).
            </Alert>
          )}

          {job.status === "HIDDEN" && (
            <Alert
              tone="danger"
              className="mb-5"
              title={job.moderationAction === "REJECTED" ? "Tin bị từ chối kiểm duyệt" : "Tin đang bị ẩn bởi Quản trị viên"}
              action={<Button size="sm" href={`/recruiter/jobs/edit?id=${job.id}`}>Chỉnh sửa & gửi duyệt lại</Button>}
            >
              <p className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>
                  <strong>Lý do:</strong> {job.rejectionReason || "Nội dung cần điều chỉnh theo quy định kiểm duyệt."}
                  {job.moderatedAt ? ` (Xử lý lúc ${formatDateTime(job.moderatedAt)})` : ""}
                </span>
              </p>
            </Alert>
          )}

          <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <PortalStatCard icon={Users} label="Cần tuyển" value={job.headcount || 1} />
            <PortalStatCard icon={Users} label="Tổng hồ sơ" value={stats?.total ?? 0} href={`/recruiter/applications?job=${job.id}`} />
            <PortalStatCard icon={Users} label="Hồ sơ mới" value={stats?.pending ?? 0} tone="primary" />
            <PortalStatCard icon={Users} label="Đang sàng lọc" value={stats?.reviewed ?? 0} />
            <PortalStatCard icon={Users} label="Phỏng vấn" value={stats?.interviewing ?? 0} />
            <PortalStatCard icon={CheckCircle2} label="Đã gửi Offer" value={stats?.offered ?? 0} hint="Chưa tính là Đã tuyển (HIRED)" tone="success" />
          </div>

          <div className="grid gap-6 xl:grid-cols-3">
            <div className="space-y-6 xl:col-span-2">
              <Card>
                <CardHeader title="Nội dung tin tuyển dụng" description={`${job.industry || "Chưa phân ngành"} · ${LEVELS[job.level]} · ${WORK_TYPES[job.workType]}`} />
                <div className="space-y-5 p-5 text-sm">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-400">Mức lương</p><p className="mt-0.5 font-semibold text-primary-700">{formatSalary(job)}</p></div>
                    <div className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-400">Địa điểm</p><p className="mt-0.5 flex items-center gap-1 font-medium text-slate-800"><MapPin className="size-3.5 text-slate-400" /> {job.location}</p></div>
                    <div className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-400">Học vấn & Kinh nghiệm</p><p className="mt-0.5 font-medium text-slate-800">{EDUCATION[job.minEducation] || job.minEducation} · {job.minExperienceMonths || 0} tháng</p></div>
                  </div>

                  {job.salaryTiers?.length > 0 && (
                    <div>
                      <h4 className="mb-2 font-semibold text-slate-900">Khung lương nhiều bậc</h4>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {job.salaryTiers.map((t, i) => (
                          <div key={i} className="rounded-xl border border-slate-200 p-3 text-xs">
                            <p className="font-semibold text-slate-900">{LEVELS[t.level] || t.level} · {EDUCATION[t.education] || t.education}</p>
                            <p className="mt-0.5 font-medium text-primary-700">
                              {job.salaryNegotiable ? "Thỏa thuận" : `${(t.salaryMin / 1_000_000).toFixed(1).replace(/\.0$/, "")} – ${(t.salaryMax / 1_000_000).toFixed(1).replace(/\.0$/, "")} triệu`}
                            </p>
                            {t.requirementNote && <p className="mt-1 text-slate-500">{t.requirementNote}</p>}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {job.skills?.length > 0 && (
                    <div>
                      <h4 className="mb-2 font-semibold text-slate-900">Kỹ năng yêu cầu</h4>
                      <div className="flex flex-wrap gap-1.5">
                        {job.skills.map((s) => (
                          <Badge key={s.skillId} tone={s.isRequired ? "primary" : "neutral"}>
                            {s.skillName || `#${s.skillId}`} · trọng số {s.weight}/5
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <h4 className="font-semibold text-slate-900">Mô tả công việc</h4>
                    <p className="mt-1 whitespace-pre-line leading-relaxed text-slate-600">{job.description}</p>
                  </div>

                  {job.requirements?.length > 0 && (
                    <div>
                      <h4 className="font-semibold text-slate-900">Yêu cầu ứng viên</h4>
                      <ul className="mt-1 list-disc space-y-1 pl-5 text-slate-600">
                        {job.requirements.map((line, i) => <li key={i}>{line}</li>)}
                      </ul>
                    </div>
                  )}

                  {job.benefits?.length > 0 && (
                    <div>
                      <h4 className="font-semibold text-slate-900">Quyền lợi</h4>
                      <ul className="mt-1 list-disc space-y-1 pl-5 text-slate-600">
                        {job.benefits.map((line, i) => <li key={i}>{line}</li>)}
                      </ul>
                    </div>
                  )}
                </div>
              </Card>
            </div>

            <div className="space-y-6">
              <Card>
                <CardHeader title="Phân tích rủi ro (Rule-based backend)" action={<RiskBadge level={job.riskLevel} />} />
                <div className="space-y-3 p-5 text-sm">
                  {job.riskSignals?.length > 0 ? (
                    <ul className="space-y-2">
                      {job.riskSignals.map((sig) => (
                        <li key={sig} className="flex items-start gap-2 text-slate-700">
                          <ShieldAlert className="mt-0.5 size-4 shrink-0 text-danger-500" aria-hidden="true" />
                          <span>{sig}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="flex items-start gap-2 text-slate-600">
                      <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-500" aria-hidden="true" />
                      Không phát hiện dấu hiệu rủi ro từ bộ quy tắc tự động.
                    </p>
                  )}
                  <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-500">
                    Nguồn phân tích: <strong>JobRiskEvaluator (Backend Rule Engine)</strong>. Không phải mô hình AI dự đoán gian lận.
                  </p>
                </div>
              </Card>

              <Card>
                <CardHeader title="Lịch sử hoạt động & kiểm duyệt" action={<History className="size-4 text-slate-400" />} />
                <div className="p-5">
                  <PortalTimeline
                    emptyText="Chưa có bản ghi lịch sử hoạt động mới kể từ khi bật nhật ký kiểm toán."
                    items={auditLogs.map((entry) => ({
                      id: entry.id,
                      title: AUDIT_LABELS[entry.action] || entry.action,
                      subtitle: entry.fromStatus || entry.toStatus ? `${entry.fromStatus || "Mới"} → ${entry.toStatus || "—"}` : null,
                      note: entry.reason,
                      meta: `${entry.actorRole} #${entry.actorUserId} · ${formatDateTime(entry.createdAt)}`,
                    }))}
                  />
                </div>
              </Card>
            </div>
          </div>
        </>
      )}

      <Modal
        open={!!deadlineModal}
        onClose={busy ? undefined : () => setDeadlineModal(null)}
        title={deadlineModal === "extend" ? "Gia hạn ngày hết hạn" : "Mở lại / Gửi duyệt lại tin"}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeadlineModal(null)} disabled={busy}>Hủy</Button>
            <Button onClick={handleDeadlineSubmit} disabled={busy}>{busy ? "Đang xử lý…" : "Xác nhận"}</Button>
          </>
        }
      >
        <form onSubmit={handleDeadlineSubmit} className="space-y-4">
          {deadlineError && <Alert tone="danger">{deadlineError}</Alert>}
          <Input
            label="Hạn ứng tuyển mới"
            type="date"
            required
            value={newDeadline}
            onChange={(e) => { setNewDeadline(e.target.value); setDeadlineError(""); }}
          />
        </form>
      </Modal>

      <PortalConfirmModal
        open={confirmClose}
        onClose={() => setConfirmClose(false)}
        onConfirm={handleClose}
        busy={busy}
        tone="danger"
        title="Đóng tin tuyển dụng"
        confirmLabel="Xác nhận đóng tin"
        description={job ? `Đóng tin "${job.title}"? Ứng viên sẽ ngừng nộp hồ sơ và hạn mức tin hoạt động sẽ được giải phóng.` : ""}
      />
    </>
  );
}
