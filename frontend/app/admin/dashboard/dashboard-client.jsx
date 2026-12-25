"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle, ArrowRight, BadgeCheck, Briefcase, Building2, ClipboardList,
  Cpu, Flag, RefreshCw, ShieldAlert, Users, Wallet,
} from "lucide-react";
import {
  Alert, Badge, Button, Card, CardHeader, PageHeader, PortalBarChart,
  PortalEmptyState, PortalErrorState, PortalSkeleton, PortalStatCard, StatusBadge,
} from "@/components/portal-ui";
import { useStore, refreshAdminData } from "@/lib/store";
import { useSession } from "@/lib/hooks";
import { loadAdminDashboardSummary, loadAdminJobSummary } from "@/lib/ats-workflow";
import {
  formatAiCostLabel,
  formatUnavailableMetrics,
  normalizeCompanyVerificationStats,
} from "@/lib/admin-metrics";
import { JOB_STATUS, REASON_CODE, VERIFY_STATUS, formatDateTime } from "@/lib/format";

export default function AdminDashboard() {
  const session = useSession();
  const jobs = useStore((s) => s.jobs);
  const companies = useStore((s) => s.companies);
  const reports = useStore((s) => s.reports);
  const users = useStore((s) => s.users);
  const aiStats = useStore((s) => s.aiStats);
  const accessLogs = useStore((s) => s.accessLogs);
  const plans = useStore((s) => s.plans);
  const dataStatus = useStore((s) => s.dataStatus);
  const [jobSummary, setJobSummary] = useState(null);
  const [dashSummary, setDashSummary] = useState(null);
  const sessionRef = useMemo(() => ({ current: session }), [session]);

  useEffect(() => {
    if (!sessionRef.current?.id) return undefined;
    let active = true;
    const currentSession = sessionRef.current;
    Promise.allSettled([loadAdminDashboardSummary(currentSession), loadAdminJobSummary(currentSession)]).then(
      ([dashRes, jobRes]) => {
        if (!active) return;
        if (dashRes.status === "fulfilled" && dashRes.value) {
          setDashSummary(dashRes.value);
          if (dashRes.value.jobs) setJobSummary(dashRes.value.jobs);
        }
        if (jobRes.status === "fulfilled" && jobRes.value) {
          setJobSummary(jobRes.value);
        }
      }
    );
    return () => { active = false; };
  }, [session?.id, sessionRef]);

  const keys = ["users", "companies", "jobs", "reports", "plans", "accessLogs"];
  const anyLoading = keys.some((k) => !dataStatus[k] || dataStatus[k].loading);
  const errors = keys.filter((k) => dataStatus[k]?.error).map((k) => dataStatus[k].error);

  const stats = useMemo(() => {
    const pendingCompanies = companies.filter((c) => c.verificationStatus === "PENDING");
    const pendingJobs = jobs.filter((j) => j.status === "PENDING_REVIEW");
    const publishedJobs = jobs.filter((j) => j.status === "PUBLISHED");
    const openReports = reports.filter((r) => r.status !== "RESOLVED");
    const flaggedLogs = accessLogs.filter((l) => l.flagged);
    const activePlans = plans.filter((p) => p.isActive).length;

    const jobDistribution = [
      { d: "Đang đăng", v: jobSummary?.activePublishedJobs ?? publishedJobs.length },
      { d: "Chờ duyệt", v: jobSummary?.pendingReviewJobs ?? pendingJobs.length },
      { d: "Hết hạn", v: jobSummary?.expiredJobs ?? 0 },
      { d: "Đã ẩn", v: jobSummary?.hiddenJobs ?? jobs.filter((j) => j.status === "HIDDEN").length },
      { d: "Đã đóng", v: jobSummary?.closedJobs ?? jobs.filter((j) => j.status === "CLOSED").length },
      { d: "Nháp", v: jobSummary?.draftJobs ?? jobs.filter((j) => j.status === "DRAFT").length },
    ];

    const bannedUsersCount = users.filter((u) => u.status === "BANNED").length;
    const userDistribution = [
      { d: "Ứng viên", v: users.filter((u) => u.role === "CANDIDATE").length },
      { d: "Nhà TD", v: users.filter((u) => u.role === "RECRUITER").length },
      { d: "Quản trị", v: users.filter((u) => u.role === "ADMIN").length },
    ];

    const companyStats = normalizeCompanyVerificationStats(null, dashSummary?.companies);
    const companyDistribution = [
      { d: "Chờ duyệt", v: companyStats.pending },
      { d: "Bổ sung", v: companyStats.needsAdditionalDocuments },
      { d: "Xác minh", v: companyStats.verified },
      { d: "Từ chối", v: companyStats.rejected },
      { d: "Chưa nộp", v: companyStats.unverified },
    ];

    return {
      pendingCompanies,
      pendingJobs,
      publishedJobs,
      openReports,
      flaggedLogs,
      activePlans,
      jobDistribution,
      userDistribution,
      companyDistribution,
      companyStats,
      bannedUsersCount,
    };
  }, [jobs, companies, reports, users, accessLogs, plans, jobSummary, dashSummary]);

  const totalPendingWork =
    (dashSummary?.companies?.pending ?? stats.pendingCompanies.length) +
    (jobSummary?.pendingReviewJobs ?? stats.pendingJobs.length) +
    (dashSummary?.openReports ?? stats.openReports.length);

  const unavailableLabels = formatUnavailableMetrics(dashSummary?.unavailableMetrics);

  return (
    <>
      <PageHeader
        eyebrow="Trung tâm điều hành"
        title="Tổng quan quản trị hệ thống"
        description="Giám sát trạng thái người dùng, kiểm duyệt pháp nhân, tin tuyển dụng, báo cáo vi phạm và tài nguyên AI."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" icon={RefreshCw} onClick={refreshAdminData} disabled={anyLoading}>
              Làm mới
            </Button>
            <Button size="sm" href="/admin/payments" icon={Wallet}>
              Đối soát giao dịch
            </Button>
          </div>
        }
      />

      {errors.length > 0 && (
        <div className="mb-5">
          <PortalErrorState
            title="Một số dịch vụ chưa phản hồi đầy đủ"
            description={errors[0]}
            onRetry={refreshAdminData}
          />
        </div>
      )}

      {anyLoading && users.length === 0 && jobs.length === 0 ? (
        <Card className="p-6">
          <PortalSkeleton lines={6} />
        </Card>
      ) : (
        <>
          {stats.flaggedLogs.length > 0 && (
            <Alert
              tone="danger"
              className="mb-5"
              title={`Cảnh báo an toàn dữ liệu: ${stats.flaggedLogs.length} lượt truy cập bất thường`}
              action={
                <Button size="sm" variant="secondary" href="/admin/access-logs">
                  Xem nhật ký
                </Button>
              }
            >
              <AlertTriangle className="mr-1 inline size-4" aria-hidden="true" />
              Hệ thống phát hiện hành vi truy cập hồ sơ ứng viên bất thường cần rà soát.
            </Alert>
          )}

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <PortalStatCard
              icon={Users}
              label="Tổng tài khoản"
              value={users.length}
              hint={`${users.filter((u) => u.status === "BANNED").length} tài khoản đang khóa`}
              href="/admin/users"
            />
            <PortalStatCard
              icon={Briefcase}
              label="Tin đang xuất bản"
              value={jobSummary?.activePublishedJobs ?? stats.publishedJobs.length}
              hint={`Tổng ${jobSummary?.totalJobs ?? jobs.length} tin · ${jobSummary?.pendingReviewJobs ?? stats.pendingJobs.length} chờ duyệt · ${jobSummary?.expiredJobs ?? 0} hết hạn`}
              tone="primary"
              href="/admin/jobs"
            />
            <PortalStatCard
              icon={Building2}
              label="Doanh nghiệp chờ xác minh"
              value={dashSummary?.companies?.pending ?? stats.pendingCompanies.length}
              hint={`${dashSummary?.companies?.verified ?? companies.filter((c) => c.verificationStatus === "VERIFIED").length} đã xác minh · Tổng ${dashSummary?.companies?.total ?? companies.length}`}
              tone={(dashSummary?.companies?.pending ?? stats.pendingCompanies.length) > 0 ? "danger" : "success"}
              href="/admin/companies"
            />
            <PortalStatCard
              icon={Flag}
              label="Báo cáo chưa xử lý"
              value={dashSummary?.openReports ?? stats.openReports.length}
              hint="Phản ánh cần kiểm duyệt"
              tone={(dashSummary?.openReports ?? stats.openReports.length) > 0 ? "danger" : "success"}
              href="/admin/reports"
            />
          </div>

          {dashSummary?.status === "PARTIAL" && unavailableLabels.length > 0 && (
            <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 text-xs text-slate-600">
              <strong className="font-semibold text-slate-700">Thông báo đồng bộ số liệu:</strong>{" "}
              Một số chỉ số tổng hợp đang tạm thời chưa khả dụng và được hiển thị bằng dấu “—” để tránh sai lệch số liệu.
            </div>
          )}

          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <PortalStatCard
              icon={ClipboardList}
              label="Hồ sơ ứng tuyển"
              value={dashSummary?.applications ?? "—"}
              hint="Tổng hồ sơ toàn hệ thống"
              href="/admin/jobs"
            />
            <PortalStatCard
              icon={Cpu}
              label="Lượt gọi AI (30 ngày)"
              value={aiStats?.calls ?? "—"}
              hint={formatAiCostLabel(aiStats?.estimatedCostUsd, aiStats?.costUnavailable)}
              href="/admin/ai-usage"
            />
            <PortalStatCard
              icon={ClipboardList}
              label="Hàng đợi kiểm duyệt"
              value={totalPendingWork}
              hint="Pháp nhân + Tin + Báo cáo"
              tone={totalPendingWork > 0 ? "danger" : "success"}
              href={
                (dashSummary?.companies?.pending ?? stats.pendingCompanies.length) > 0 &&
                (jobSummary?.pendingReviewJobs ?? stats.pendingJobs.length) === 0
                  ? "/admin/companies?status=PENDING"
                  : (jobSummary?.pendingReviewJobs ?? stats.pendingJobs.length) > 0
                  ? "/admin/jobs?status=PENDING_REVIEW"
                  : "/admin/reports"
              }
            />
            <PortalStatCard
              icon={BadgeCheck}
              label="Gói dịch vụ đang mở bán"
              value={`${stats.activePlans} / ${plans.length}`}
              hint="Gói dịch vụ đang kích hoạt"
              href="/admin/plans"
            />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <Card>
              <CardHeader
                title="Phân bố tin tuyển dụng"
                description="Số lượng tin theo từng trạng thái vòng đời"
                action={
                  <Link href="/admin/jobs" className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-semibold text-primary-700 hover:underline">
                    Quản lý tin <ArrowRight className="size-3.5" />
                  </Link>
                }
              />
              <div className="p-5">
                {(jobSummary?.totalJobs ?? jobs.length) > 0 ? (
                  <PortalBarChart data={stats.jobDistribution} height={180} unit="" />
                ) : (
                  <PortalEmptyState title="Chưa có dữ liệu tin" description="Tin tuyển dụng sẽ hiển thị thống kê tại đây." />
                )}
              </div>
            </Card>

            <Card>
              <CardHeader
                title="Doanh nghiệp theo trạng thái"
                description={`Tổng ${stats.companyStats.total} doanh nghiệp (chỉ tính trạng thái hiện tại)`}
                action={
                  <Link href="/admin/companies" className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-semibold text-primary-700 hover:underline">
                    Xác minh <ArrowRight className="size-3.5" />
                  </Link>
                }
              />
              <div className="p-5">
                {stats.companyStats.total > 0 ? (
                  <PortalBarChart data={stats.companyDistribution} height={180} unit="" />
                ) : (
                  <PortalEmptyState title="Chưa có dữ liệu doanh nghiệp" description="Hồ sơ doanh nghiệp sẽ hiển thị tại đây." />
                )}
              </div>
            </Card>

            <Card>
              <CardHeader
                title="Cơ cấu người dùng theo vai trò"
                description={`Tách riêng trạng thái khóa (${dashSummary?.users?.banned ?? stats.bannedUsersCount} tài khoản đang bị khóa)`}
                action={
                  <Link href="/admin/users" className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-semibold text-primary-700 hover:underline">
                    Quản lý tài khoản <ArrowRight className="size-3.5" />
                  </Link>
                }
              />
              <div className="p-5">
                {users.length > 0 ? (
                  <PortalBarChart data={stats.userDistribution} height={180} unit="" />
                ) : (
                  <PortalEmptyState title="Chưa có dữ liệu người dùng" description="Tài khoản đăng ký sẽ hiển thị tại đây." />
                )}
              </div>
            </Card>
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-3">
            <Card>
              <CardHeader
                title="Doanh nghiệp chờ xác minh"
                action={
                  <Link href="/admin/companies" className="text-xs font-semibold text-primary-700 hover:underline">
                    Xem tất cả
                  </Link>
                }
              />
              {stats.pendingCompanies.length === 0 ? (
                <div className="p-5">
                  <PortalEmptyState title="Không có hồ sơ chờ" description="Tất cả doanh nghiệp đã được xử lý." />
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {stats.pendingCompanies.slice(0, 5).map((c) => (
                    <li key={c.id} className="flex items-center justify-between gap-3 px-5 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">{c.name || "(Chưa đặt tên)"}</p>
                        <p className="truncate text-xs text-slate-500">MST: {c.taxCode || "Chưa cung cấp"}</p>
                      </div>
                      <StatusBadge map={VERIFY_STATUS} value={c.verificationStatus} />
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card>
              <CardHeader
                title="Tin tuyển dụng chờ duyệt"
                action={
                  <Link href="/admin/jobs" className="text-xs font-semibold text-primary-700 hover:underline">
                    Xem tất cả
                  </Link>
                }
              />
              {stats.pendingJobs.length === 0 ? (
                <div className="p-5">
                  <PortalEmptyState title="Không có tin chờ duyệt" description="Hàng đợi kiểm duyệt tin đang trống." />
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {stats.pendingJobs.slice(0, 5).map((j) => (
                    <li key={j.id} className="flex items-center justify-between gap-3 px-5 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">{j.title}</p>
                        <p className="truncate text-xs text-slate-500">
                          {j.companyName || companies.find((c) => c.id === j.companyId)?.name || "Doanh nghiệp"}
                        </p>
                      </div>
                      <StatusBadge map={JOB_STATUS} value={j.status} />
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card>
              <CardHeader
                title="Báo cáo vi phạm mới"
                action={
                  <Link href="/admin/reports" className="text-xs font-semibold text-primary-700 hover:underline">
                    Xem tất cả
                  </Link>
                }
              />
              {stats.openReports.length === 0 ? (
                <div className="p-5">
                  <PortalEmptyState title="Không có báo cáo mở" description="Các phản ánh từ ứng viên đã được xử lý." />
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {stats.openReports.slice(0, 5).map((r) => (
                    <li key={r.id} className="flex items-start justify-between gap-3 px-5 py-3">
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 text-sm font-medium text-slate-900">
                          <ShieldAlert className="size-4 shrink-0 text-danger-500" aria-hidden="true" />
                          <span className="truncate">{REASON_CODE[r.reasonCode] || r.reasonCode}</span>
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          Tin #{r.jobId} · {formatDateTime(r.createdAt)}
                        </p>
                      </div>
                      <Badge tone="danger">{r.status === "OPEN" ? "Mới" : "Đang xử lý"}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </>
      )}
    </>
  );
}
