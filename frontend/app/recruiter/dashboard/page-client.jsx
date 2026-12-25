"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle, ArrowRight, Briefcase, CalendarClock, CheckCircle2, Clock3,
  Download, FileText, Plus, SearchCheck, Send, Users,
} from "lucide-react";
import {
  Badge, Button, Card, CardHeader, PageHeader, PortalBarChart, PortalEmptyState,
  PortalErrorState, PortalRefreshingBadge, PortalSearchInput, PortalSkeleton, PortalStatCard, ProgressBar, Select,
  StatusBadge, Table, Td, Th,
} from "@/components/portal-ui";
import { apiRequest } from "@/lib/apiClient";
import { useStore, recruiterQuota } from "@/lib/store";
import { useSession, useMyCompany, useMyPlan } from "@/lib/hooks";
import { JOB_STATUS, formatDateTime } from "@/lib/format";

function localDate(offsetDays = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}

function monthBounds(offset = 0) {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const end = offset === 0
    ? new Date(now.getFullYear(), now.getMonth() + 1, 0)
    : new Date(now.getFullYear(), now.getMonth() + offset + 1, 0);
  return { from: start.toISOString().slice(0, 10), to: end.toISOString().slice(0, 10) };
}

export default function RecruiterDashboard() {
  const session = useSession();
  const sessionId = session?.id;
  const accessToken = session?.accessToken;
  const company = useMyCompany();
  const plan = useMyPlan();
  const jobs = useStore((s) => s.jobs);
  const mySub = useStore((s) => (sessionId ? s.subscriptions[sessionId] : null));
  const myJobs = useMemo(
    () => jobs.filter((job) => job.companyId === session.companyId),
    [jobs, session.companyId],
  );
  const q = recruiterQuota(session.id);

  const initialParams = typeof window === "undefined" ? null : new URLSearchParams(window.location.search);
  const [from, setFrom] = useState(() => initialParams?.get("from") || localDate(-29));
  const [to, setTo] = useState(() => initialParams?.get("to") || localDate());
  const [jobId, setJobId] = useState(() => initialParams?.get("jobId") || "");
  const [period, setPeriod] = useState(() => initialParams?.get("period") || "30D");
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const requestId = useRef(0);
  const [jobSearch, setJobSearch] = useState("");
  const [jobStatusFilter, setJobStatusFilter] = useState("ALL");
  const [jobSort, setJobSort] = useState("applications");

  const loadDashboard = async () => {
    if (!session) return;
    const currentRequest = ++requestId.current;
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      if (jobId) params.set("jobId", jobId);
      const data = await apiRequest(`/api/recruiter/dashboard${params.size ? `?${params}` : ""}`, {
        session,
      });
      if (currentRequest === requestId.current) setDashboard(data);
    } catch (failure) {
      if (currentRequest === requestId.current) setError(failure.message || "Không thể tải dữ liệu bảng điều khiển.");
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  };

  useEffect(() => {
    if (!sessionId || !accessToken) return undefined;
    const controller = new AbortController();
    const currentRequest = ++requestId.current;
    const params = new URLSearchParams();
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    if (jobId) params.set("jobId", jobId);
    apiRequest(`/api/recruiter/dashboard${params.size ? `?${params}` : ""}`, {
      session: { id: sessionId, accessToken },
      signal: controller.signal,
    })
      .then((data) => { if (!controller.signal.aborted && currentRequest === requestId.current) setDashboard(data); })
      .catch((failure) => { if (!controller.signal.aborted && currentRequest === requestId.current) setError(failure.message || "Không thể tải dữ liệu bảng điều khiển."); })
      .finally(() => { if (!controller.signal.aborted && currentRequest === requestId.current) setLoading(false); });
    return () => controller.abort();
  }, [sessionId, accessToken, jobId, from, to]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    if (jobId) params.set("jobId", jobId);
    if (period) params.set("period", period);
    window.history.replaceState(null, "", `${window.location.pathname}?${params}`);
  }, [from, to, jobId, period]);

  const jobSummary = dashboard?.jobs;
  const applicationSummary = dashboard?.applications;
  const visibleJobs = useMemo(() => {
    const items = [...(dashboard?.jobEffectiveness || [])]
      .filter((job) => jobStatusFilter === "ALL" || job.status === jobStatusFilter)
      .filter((job) => job.title.toLowerCase().includes(jobSearch.toLowerCase()));
    if (jobSort === "applications") return items.sort((a, b) => b.applications - a.applications);
    if (jobSort === "offered") return items.sort((a, b) => b.offered - a.offered);
    return items.sort((a, b) => b.offerRate - a.offerRate);
  }, [dashboard, jobSearch, jobStatusFilter, jobSort]);

  const actionAlerts = useMemo(() => {
    const items = [...(dashboard?.alerts || [])];
    if (company && company.verificationStatus !== "VERIFIED") {
      items.unshift({
        type: "COMPANY_PROFILE",
        priority: "Cần xử lý ngay",
        title: "Hồ sơ doanh nghiệp cần hoàn tất",
        description: "Doanh nghiệp chưa hoàn tất xác minh pháp nhân.",
        href: "/recruiter/company",
        actionLabel: "Hoàn tất hồ sơ",
      });
    }
    if (q.max > 0 && q.used / q.max >= 0.8) {
      items.push({
        type: "DISCOVERY_QUOTA",
        priority: "Quan trọng",
        title: "Hạn mức Candidate Discovery sắp hết",
        description: `Đã sử dụng ${q.used}/${q.max} lượt xem hồ sơ.`,
        href: "/recruiter/subscription",
        actionLabel: "Quản lý gói",
      });
    }
    return items;
  }, [dashboard, company, q.max, q.used]);

  const applyPreset = (preset) => {
    setPeriod(preset);
    if (preset === "TODAY") {
      setFrom(localDate()); setTo(localDate());
    } else if (preset === "7D") {
      setFrom(localDate(-6)); setTo(localDate());
    } else if (preset === "30D") {
      setFrom(localDate(-29)); setTo(localDate());
    } else if (preset === "THIS_MONTH") {
      const bounds = monthBounds(0); setFrom(bounds.from); setTo(bounds.to);
    } else if (preset === "LAST_MONTH") {
      const bounds = monthBounds(-1); setFrom(bounds.from); setTo(bounds.to);
    }
  };

  const csvCell = (value) => {
    let text = value == null ? "" : String(value);
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  };

  const exportCsv = () => {
    if (!dashboard) return;
    const rows = [
      ["EMPLOYER_DASHBOARD_REPORT"],
      ["Khoảng thời gian", from, to],
      ["Doanh nghiệp", company?.name || ""],
      ["Tin được chọn", jobId || "Tất cả"],
      [],
      ["KPI", "Giá trị"],
      ["Tổng hồ sơ", applicationSummary?.total ?? 0],
      ["Hồ sơ mới", applicationSummary?.newApplications ?? 0],
      ["Đang sàng lọc", applicationSummary?.screening ?? 0],
      ["Đang phỏng vấn", applicationSummary?.interviewing ?? 0],
      ["Đã gửi Offer", applicationSummary?.offered ?? 0],
      [],
      ["Giai đoạn", "Số lượng"],
      ...(dashboard.funnel || []).map((item) => [item.stage, item.count]),
      [],
      ["Tin tuyển dụng", "Trạng thái", "Hồ sơ", "Sàng lọc", "Phỏng vấn", "Đã gửi Offer"],
      ...(dashboard.jobEffectiveness || []).map((item) =>
        [item.title, item.status, item.applications, item.screening, item.interviewing, item.offered]),
    ];
    const csv = "\uFEFF" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `bao-cao-tuyen-dung-${from}-${to}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <PageHeader
        eyebrow="Nhà tuyển dụng"
        title={`Tổng quan tuyển dụng · ${company?.name || "Doanh nghiệp của bạn"}`}
        description="Theo dõi hiệu quả tuyển dụng, hồ sơ và các việc cần xử lý."
        actions={<>
          <Button variant="secondary" icon={Download} onClick={exportCsv} disabled={!dashboard}>Xuất CSV</Button>
          <Button href="/recruiter/jobs/new" icon={Plus}>Đăng tin mới</Button>
        </>}
      />

      <Card className="mb-5 p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex w-full flex-wrap gap-2" aria-label="Bộ lọc khoảng thời gian">
            {[
              ["TODAY", "Hôm nay"], ["7D", "7 ngày"], ["30D", "30 ngày"],
              ["THIS_MONTH", "Tháng này"], ["LAST_MONTH", "Tháng trước"], ["CUSTOM", "Tùy chọn"],
            ].map(([key, label]) => (
              <button key={key} type="button" onClick={() => key === "CUSTOM" ? setPeriod("CUSTOM") : applyPreset(key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium ${period === key ? "bg-primary-50 text-primary-700 ring-1 ring-primary-200" : "bg-slate-100 text-slate-600"}`}>
                {label}
              </button>
            ))}
          </div>
          <label className="grid gap-1 text-xs font-medium text-slate-600">
            Từ ngày
            <input type="date" value={from} onChange={(event) => setFrom(event.target.value)}
              className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800" />
          </label>
          <label className="grid gap-1 text-xs font-medium text-slate-600">
            Đến ngày
            <input type="date" value={to} onChange={(event) => setTo(event.target.value)}
              className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800" />
          </label>
          <Select wrapperClassName="w-72 max-w-full" aria-label="Lọc theo tin tuyển dụng" value={jobId}
            onChange={(event) => setJobId(event.target.value)}>
            <option value="">Tất cả tin tuyển dụng</option>
            {myJobs.map((job) => <option key={job.id} value={job.id}>{job.title}</option>)}
          </Select>
          <Button variant="secondary" size="sm" onClick={loadDashboard} loading={loading}>
            Áp dụng
          </Button>
          <PortalRefreshingBadge active={loading && Boolean(dashboard)} />
        </div>
      </Card>

      {error && <PortalErrorState description={error} onRetry={loadDashboard} />}
      {loading && !dashboard && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((idx) => (
              <Card key={idx} className="p-4"><PortalSkeleton lines={2} /></Card>
            ))}
          </div>
          <Card className="p-5"><PortalSkeleton lines={5} /></Card>
        </div>
      )}
      {dashboard && <>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <PortalStatCard
            icon={Briefcase}
            label="Tin đang hoạt động"
            value={jobSummary.active}
            hint={`Tổng ${jobSummary.total} tin · ${jobSummary.draft ?? 0} bản nháp`}
            href="/recruiter/jobs"
            refreshing={loading}
          />
          <PortalStatCard
            icon={Clock3}
            label="Tin cần xử lý"
            value={(jobSummary.pendingReview ?? 0) + (jobSummary.expired ?? 0)}
            hint={`${jobSummary.pendingReview ?? 0} chờ duyệt · ${jobSummary.expired ?? 0} hết hạn`}
            href="/recruiter/jobs"
            refreshing={loading}
          />
          <PortalStatCard
            icon={FileText}
            label="Hồ sơ ứng tuyển"
            value={applicationSummary.total}
            hint={dashboard.comparison?.applications?.trend === "NEW" ? "Mới phát sinh trong kỳ" : `${dashboard.comparison?.applications?.growthRate ?? 0}% so với kỳ trước`}
            tone="danger"
            href="/recruiter/applications"
            refreshing={loading}
          />
          <PortalStatCard
            icon={Users}
            label="Đang phỏng vấn"
            value={applicationSummary.interviewing}
            hint={`${applicationSummary.offered ?? 0} đề nghị · ${applicationSummary.hired ?? 0} đã tuyển`}
            tone="success"
            href="/recruiter/interviews"
            refreshing={loading}
          />
        </div>

        {actionAlerts.length > 0 && (
          <section className="mt-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">Việc cần xử lý</h2>
              <Badge tone="warning">{actionAlerts.length} mục</Badge>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
            {actionAlerts.map((alert) => (
              <div key={alert.type} className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4">
                <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-600" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-slate-900">{alert.title}</p>
                    {alert.priority && <Badge tone={alert.priority === "Cần xử lý ngay" ? "danger" : "warning"}>{alert.priority}</Badge>}
                  </div>
                  <p className="mt-1 text-sm text-slate-600">{alert.description}</p>
                  {alert.href && <Button href={alert.href} size="sm" variant="secondary" className="mt-3">{alert.actionLabel || "Xem chi tiết"}</Button>}
                </div>
              </div>
            ))}
            </div>
          </section>
        )}

        <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(280px,.75fr)]">
          <Card>
            <CardHeader title="Xu hướng ứng tuyển" description="Số hồ sơ nhận được theo ngày trong khoảng lọc" />
            <div className="p-5">
              {dashboard.applicationTrend?.length ? (
                <PortalBarChart
                  data={dashboard.applicationTrend.map((point) => ({
                    d: point.date.slice(5),
                    v: point.applications,
                    previous: point.previousApplications ?? 0,
                  }))}
                  height={190}
                  unit=""
                />
              ) : <PortalEmptyState title="Chưa có hồ sơ" description="Không có đơn ứng tuyển trong khoảng thời gian này." />}
            </div>
          </Card>

          <Card className="min-w-0 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">Hạn mức dịch vụ</h3>
              <Badge tone="primary">{mySub?.planName || plan?.name || "Gói dịch vụ"}</Badge>
            </div>
            {(() => {
              const activeJobsCount = jobSummary?.active ?? myJobs.filter((j) => j.status === "PUBLISHED").length;
              const maxJobs = mySub?.maxActiveJobs ?? plan?.maxActiveJobs ?? null;
              const maxViews = mySub?.maxCandidateDiscoveryViews ?? (q.max > 0 ? q.max : null);
              return (
                <div className="mt-4 space-y-4">
                  <div>
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-medium text-slate-600">Tin tuyển dụng đang hoạt động</span>
                      <span className="font-bold text-slate-900">
                        {maxJobs != null ? `${activeJobsCount} / ${maxJobs}` : `${activeJobsCount} (Chưa có hạn mức)`}
                      </span>
                    </div>
                    {maxJobs != null && maxJobs > 0 && (
                      <ProgressBar
                        className="mt-1.5"
                        value={activeJobsCount}
                        max={maxJobs}
                        tone={activeJobsCount >= maxJobs ? "danger" : "primary"}
                        label="Tin đang hoạt động"
                      />
                    )}
                  </div>
                  <div className="border-t border-slate-100 pt-3">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-medium text-slate-600">Lượt xem hồ sơ ứng viên</span>
                      <span className="font-semibold text-slate-700">
                        {maxViews == null ? "Chưa đồng bộ" : maxViews === 0 ? "Không gồm trong gói" : `${q.used} / ${maxViews}`}
                      </span>
                    </div>
                    {maxViews != null && maxViews > 0 && (
                      <ProgressBar
                        className="mt-1.5"
                        value={q.used}
                        max={maxViews}
                        tone={q.used >= maxViews ? "danger" : "primary"}
                        label="Lượt xem hồ sơ"
                      />
                    )}
                  </div>
                </div>
              );
            })()}
            <Link href="/recruiter/subscription" className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary-700 hover:underline">
              Quản lý gói <ArrowRight className="size-3.5" />
            </Link>
          </Card>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-2 xl:grid-cols-3">
          <Card className="min-w-0">
            <CardHeader title="Tiến trình hồ sơ hiện tại" description="Phân bổ hồ sơ ứng tuyển theo giai đoạn xử lý" />
            <div className="space-y-3 p-5">
              {dashboard.funnel.map((point, index) => {
                const max = dashboard.funnel[0]?.count || 1;
                const width = point.count === 0 ? 8 : Math.max(12, Math.round(point.count * 100 / max));
                return (
                  <div key={point.stage}>
                    <div className="mb-1 flex items-center justify-between text-sm">
                      <span className="font-medium text-slate-700">{index + 1}. {point.stage}</span>
                      <strong className="text-slate-900">{point.count}</strong>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-primary-500 transition-all" style={{ width: `${width}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card>
            <CardHeader title="Thao tác nhanh" description="Đi tới các công việc thường dùng" />
            <div className="grid grid-cols-2 gap-3 p-5">
              <Button href="/recruiter/jobs/new" icon={Plus}>Đăng tin</Button>
              <Button href="/recruiter/applications" variant="secondary" icon={Users}>Hồ sơ ứng tuyển</Button>
              <Button href="/recruiter/discovery" variant="secondary" icon={SearchCheck}>Tìm ứng viên</Button>
              <Button href="/recruiter/invitations" variant="secondary" icon={Send}>Lời mời đã gửi</Button>
            </div>
          </Card>
          {dashboard.insights?.length > 0 && (
            <Card>
              <CardHeader title="Gợi ý tuyển dụng" description="RULE_BASED · không phải kết quả AI" />
              <div className="divide-y divide-slate-100">
                {dashboard.insights.slice(0, 4).map((insight, index) => (
                  <div key={`${insight.title}-${index}`} className="p-5">
                    <div className="flex items-center gap-2"><Badge tone="neutral">{insight.source}</Badge><h3 className="text-sm font-semibold text-slate-900">{insight.title}</h3></div>
                    <p className="mt-2 text-sm text-slate-600">{insight.explanation}</p>
                    <p className="mt-1 text-xs text-slate-500">Bằng chứng: {insight.evidence}</p>
                    {insight.href && <Button href={insight.href} size="sm" variant="secondary" className="mt-3">{insight.actionLabel}</Button>}
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>

        <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(300px,.8fr)]">
          <Card>
            <CardHeader title="Hiệu quả từng tin" description="Hồ sơ, phỏng vấn và trạng thái đã gửi Offer" />
            <div className="flex flex-wrap items-center gap-3 px-5 pt-4">
              <PortalSearchInput
                className="min-w-52 flex-1 sm:max-w-64"
                ariaLabel="Tìm theo tên tin"
                value={jobSearch}
                onChange={setJobSearch}
                placeholder="Tìm tên tin…"
              />
              <Select wrapperClassName="w-44" aria-label="Lọc trạng thái tin" value={jobStatusFilter} onChange={(event) => setJobStatusFilter(event.target.value)}>
                <option value="ALL">Tất cả trạng thái</option><option value="PUBLISHED">Đang đăng</option>
                <option value="PENDING_REVIEW">Chờ duyệt</option><option value="CLOSED">Đã đóng</option><option value="HIDDEN">Bị ẩn</option>
              </Select>
              <Select wrapperClassName="w-44" aria-label="Sắp xếp tin" value={jobSort} onChange={(event) => setJobSort(event.target.value)}>
                <option value="applications">Nhiều hồ sơ nhất</option><option value="offered">Nhiều Offer nhất</option><option value="offerRate">Tỷ lệ Offer</option>
              </Select>
            </div>
            {visibleJobs.length ? (
              <Table stickyHeader className="mt-3 min-w-[760px]">
                <thead><tr><Th>Tin tuyển dụng</Th><Th>Hồ sơ</Th><Th>Sàng lọc</Th><Th>PV</Th><Th>Đã gửi Offer</Th><Th>Tỷ lệ Offer</Th></tr></thead>
                <tbody>
                  {visibleJobs.map((job) => (
                    <tr key={job.jobId} className="transition-colors hover:bg-slate-50/70">
                      <Td>
                        <Link href={`/recruiter/applications?job=${job.jobId}`} className="font-medium text-slate-900 hover:text-primary-700">{job.title}</Link>
                        <div className="mt-1"><StatusBadge map={JOB_STATUS} value={job.status} /></div>
                      </Td>
                      <Td className="tabular-nums">{job.applications}</Td>
                      <Td className="tabular-nums">{job.screening}</Td>
                      <Td className="tabular-nums">{job.interviewing}</Td>
                      <Td className="tabular-nums">{job.offered ?? 0}</Td>
                      <Td className="tabular-nums"><strong>{job.offerRate ?? 0}%</strong></Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            ) : <PortalEmptyState title="Chưa có dữ liệu hiệu quả" description="Chưa có tin hoặc hồ sơ phù hợp với bộ lọc." />}
          </Card>

          <Card>
            <CardHeader title="Ứng viên đang phỏng vấn" description="Đang ở vòng phỏng vấn · Chưa có lịch phỏng vấn thời gian thực trong hệ thống" />
            {dashboard.interviewCandidates?.length ? (
              <ul className="divide-y divide-slate-100">
                {dashboard.interviewCandidates.map((item) => (
                  <li key={item.applicationId} className="flex gap-3 px-5 py-3.5">
                    <CalendarClock className="mt-0.5 size-5 shrink-0 text-primary-500" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900">Ứng viên #{item.candidateId}</p>
                      <p className="truncate text-xs text-slate-500">{item.jobTitle}</p>
                      <p className="mt-1 text-xs text-amber-700">{item.scheduleStatus}</p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="p-5"><PortalEmptyState title="Chưa có ứng viên phỏng vấn" description="Các hồ sơ ở trạng thái phỏng vấn sẽ xuất hiện tại đây." /></div>
            )}
          </Card>
        </div>

        <Card className="mt-6">
          <CardHeader title="Hoạt động tuyển dụng gần đây" />
          {dashboard.recentActivities?.length ? (
            <ul className="divide-y divide-slate-100">
              {dashboard.recentActivities.map((activity, index) => {
                const localize = (text) => String(text || "")
                  .replace(/\bWITHDRAWN\b/gi, "Đã rút đơn")
                  .replace(/\bDRAFT\b/g, "Bản nháp")
                  .replace(/\bPUBLISHED\b/g, "Đang hiển thị")
                  .replace(/\bPENDING_REVIEW\b/g, "Chờ duyệt")
                  .replace(/\bCLOSED\b/g, "Đã đóng")
                  .replace(/\bHIDDEN\b/g, "Đã ẩn");
                return (
                <li key={`${activity.type}-${activity.occurredAt}-${index}`} className="flex items-start gap-3 px-5 py-3.5">
                  {activity.type === "APPLICATION"
                    ? <CheckCircle2 className="mt-0.5 size-5 text-primary-500" />
                    : <Briefcase className="mt-0.5 size-5 text-slate-400" />}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-900">{localize(activity.title)}</p>
                    <p className="truncate text-xs text-slate-500">{localize(activity.description)}</p>
                  </div>
                  <time className="whitespace-nowrap text-xs text-slate-400">{formatDateTime(activity.occurredAt)}</time>
                </li>
                );
              })}
            </ul>
          ) : <PortalEmptyState title="Chưa có hoạt động" description="Hoạt động mới sẽ được ghi nhận tại đây." />}
        </Card>
      </>}
    </>
  );
}
