"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle, Briefcase, CalendarClock, CheckSquare, Clock3, Copy,
  Download, Eye, FileText, MoreHorizontal, Pencil, Plus, RefreshCw, Send, Users, XCircle,
} from "lucide-react";
import {
  Alert, Badge, Button, Card, Input, Modal, PageHeader, PortalConfirmModal, PortalDropdown,
  PortalEmptyState, PortalErrorState, PortalPagination, PortalRefreshingBadge, PortalSearchInput,
  PortalSkeleton, PortalStatCard, Select, StatusBadge, Table, Tabs, Td, Th,
} from "@/components/portal-ui";
import { RiskBadge } from "@/components/job-parts";
import {
  useStore, loadRecruiterJobsPage, setJobStatus, duplicateJob, reopenJob,
  extendJob, bulkCloseJobs, toast,
} from "@/lib/store";
import { useSession, useMyPlan } from "@/lib/hooks";
import { JOB_STATUS, formatDate, formatSalary } from "@/lib/format";
import { buildJobsCsv } from "@/lib/job-quality";

const PAGE_SIZE = 10;

const GROUPS = [
  { key: "ALL", label: "Tất cả", status: "", expired: null },
  { key: "DRAFT", label: "Bản nháp", status: "DRAFT", expired: null },
  { key: "PENDING_REVIEW", label: "Chờ duyệt", status: "PENDING_REVIEW", expired: null },
  { key: "ACTIVE", label: "Đang hoạt động", status: "PUBLISHED", expired: false },
  { key: "NEEDS_ACTION", label: "Cần xử lý", status: "HIDDEN", expired: null },
  { key: "CLOSED", label: "Đã đóng", status: "CLOSED", expired: null },
  { key: "EXPIRED", label: "Hết hạn", status: "PUBLISHED", expired: true },
];

function daysUntil(dateStr) {
  if (!dateStr) return null;
  const target = new Date(`${dateStr}T23:59:59Z`);
  if (Number.isNaN(target.getTime())) return null;
  return Math.ceil((target.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
}

function defaultExtendDate(days = 30) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function readInitialQuery(key, fallback) {
  if (typeof window === "undefined") return fallback;
  try {
    return new URLSearchParams(window.location.search).get(key) || fallback;
  } catch {
    return fallback;
  }
}

export default function RecruiterJobs() {
  const session = useSession();
  const plan = useMyPlan();
  const mySub = useStore((s) => (session ? s.subscriptions[session.id] : null));
  const storeJobs = useStore((s) => s.jobs);
  const apps = useStore((s) => s.applications);

  const [groupKey, setGroupKey] = useState(() => readInitialQuery("tab", "ALL"));
  const [sortBy, setSortBy] = useState(() => readInitialQuery("sort", "newest"));
  const [searchInput, setSearchInput] = useState(() => readInitialQuery("q", ""));
  const [keyword, setKeyword] = useState(() => readInitialQuery("q", ""));
  const [page, setPage] = useState(() => Math.max(0, Number(readInitialQuery("page", "0")) || 0));

  const [pageData, setPageData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  const [selectedIds, setSelectedIds] = useState([]);
  const [confirmBulkClose, setConfirmBulkClose] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);

  const [busyJobId, setBusyJobId] = useState(null);
  const [confirmClose, setConfirmClose] = useState(null);
  const [deadlineModal, setDeadlineModal] = useState(null); // { mode: "extend" | "reopen", job }
  const [newDeadline, setNewDeadline] = useState(() => defaultExtendDate(30));
  const [deadlineError, setDeadlineError] = useState("");

  // Debounce search input (350ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput !== keyword) {
        setKeyword(searchInput);
        setPage(0);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput, keyword]);

  // Sync filters to URL (replaceState, no page reload)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams();
    if (groupKey && groupKey !== "ALL") params.set("tab", groupKey);
    if (sortBy && sortBy !== "newest") params.set("sort", sortBy);
    if (keyword.trim()) params.set("q", keyword.trim());
    if (page > 0) params.set("page", String(page));
    const qs = params.toString();
    const target = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    window.history.replaceState(null, "", target);
  }, [groupKey, sortBy, keyword, page]);

  const activeGroup = useMemo(
    () => GROUPS.find((g) => g.key === groupKey) || GROUPS[0],
    [groupKey]
  );

  const sessionId = session?.id;
  const accessToken = session?.accessToken;

  // True backend search/filter/sort/pagination (keyed on primitive sessionId/accessToken to prevent x2 calls)
  useEffect(() => {
    if (!sessionId || !accessToken) return;
    let active = true;
    loadRecruiterJobsPage({
      status: activeGroup.status,
      expired: activeGroup.expired,
      keyword,
      sort: sortBy,
      page,
      size: PAGE_SIZE,
    }).then((res) => {
      if (!active) return;
      if (res.ok) {
        setPageData(res);
        setError("");
      } else {
        setError(res.error || "Không thể tải danh sách tin tuyển dụng.");
      }
      setLoading(false);
    });
    return () => { active = false; };
  }, [sessionId, accessToken, activeGroup.status, activeGroup.expired, keyword, sortBy, page, reloadTick]);

  const triggerReload = useCallback(() => {
    setLoading(true);
    setError("");
    setReloadTick((n) => n + 1);
  }, []);

  const appStatsMap = useMemo(() => {
    const map = new Map();
    for (const a of apps) {
      if (a.status === "WITHDRAWN") continue;
      const cur = map.get(a.jobId) || { total: 0, interviewing: 0, offered: 0 };
      cur.total += 1;
      if (a.status === "INTERVIEWING") cur.interviewing += 1;
      if (a.status === "OFFERED") cur.offered += 1;
      map.set(a.jobId, cur);
    }
    return map;
  }, [apps]);

  const summary = useMemo(() => {
    const mine = storeJobs.filter((j) => j.companyId === session.companyId);
    const activePublished = mine.filter((j) => j.status === "PUBLISHED" && (daysUntil(j.expiresAt) === null || daysUntil(j.expiresAt) > 0)).length;
    const pending = mine.filter((j) => j.status === "PENDING_REVIEW").length;
    const expired = mine.filter((j) => j.status === "PUBLISHED" && daysUntil(j.expiresAt) !== null && daysUntil(j.expiresAt) <= 0).length;
    const totalApps = mine.reduce((sum, j) => sum + (appStatsMap.get(j.id)?.total || 0), 0);
    const quotaMax =
      typeof mySub?.maxActiveJobs === "number"
        ? mySub.maxActiveJobs
        : typeof plan?.maxActiveJobs === "number"
        ? plan.maxActiveJobs
        : null;
    return { total: mine.length, activePublished, pending, expired, totalApps, quotaUsed: activePublished + pending, quotaMax };
  }, [storeJobs, session.companyId, appStatsMap, plan, mySub]);

  const rows = pageData?.content || [];

  const changeTab = (nextKey) => {
    setLoading(true);
    setError("");
    setGroupKey(nextKey);
    setPage(0);
    setSelectedIds([]);
  };

  const changeSort = (nextSort) => {
    setLoading(true);
    setError("");
    setSortBy(nextSort);
    setPage(0);
  };

  const changePage = (nextPage) => {
    setLoading(true);
    setError("");
    setPage(nextPage);
    setSelectedIds([]);
  };

  const changeStatus = async (jobId, status) => {
    if (busyJobId !== null) return;
    setBusyJobId(jobId);
    const res = await setJobStatus(jobId, status);
    setBusyJobId(null);
    if (res?.ok) {
      setConfirmClose(null);
      triggerReload();
    }
  };

  const handleDuplicate = async (job) => {
    if (busyJobId !== null) return;
    setBusyJobId(job.id);
    const res = await duplicateJob(job.id);
    setBusyJobId(null);
    if (res?.ok) triggerReload();
  };

  const openDeadlineModal = (mode, job) => {
    const base = job.expiresAt && daysUntil(job.expiresAt) > 0 ? job.expiresAt : defaultExtendDate(30);
    setNewDeadline(base);
    setDeadlineError("");
    setDeadlineModal({ mode, job });
  };

  const submitDeadlineModal = async (event) => {
    event.preventDefault();
    if (!deadlineModal || busyJobId !== null) return;
    const today = new Date().toISOString().slice(0, 10);
    if (!newDeadline || newDeadline <= today) {
      setDeadlineError("Hạn nộp hồ sơ mới phải sau ngày hôm nay.");
      return;
    }
    setDeadlineError("");
    setBusyJobId(deadlineModal.job.id);
    const res =
      deadlineModal.mode === "extend"
        ? await extendJob(deadlineModal.job.id, newDeadline)
        : await reopenJob(deadlineModal.job.id, newDeadline);
    setBusyJobId(null);
    if (res?.ok) {
      setDeadlineModal(null);
      triggerReload();
    } else if (res?.error) {
      setDeadlineError(res.error);
    }
  };

  const toggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectAll = () => {
    const pageIds = rows.map((j) => j.id);
    const allSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));
    if (allSelected) setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    else setSelectedIds((prev) => [...new Set([...prev, ...pageIds])]);
  };

  const handleBulkClose = async () => {
    if (selectedIds.length === 0 || bulkBusy) return;
    setBulkBusy(true);
    const res = await bulkCloseJobs(selectedIds);
    setBulkBusy(false);
    if (res?.ok) {
      setConfirmBulkClose(false);
      setSelectedIds([]);
      triggerReload();
    }
  };

  const handleExportCsv = () => {
    if (!rows.length) {
      toast("Không có tin tuyển dụng nào để xuất CSV.", "warning");
      return;
    }
    const csv = buildJobsCsv(rows, appStatsMap);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `tin-tuyen-dung-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast(`Đã xuất ${rows.length} tin tuyển dụng ra tệp CSV.`);
  };

  return (
    <>
      <PageHeader
        eyebrow="Quản lý tuyển dụng"
        title="Quản lý tin tuyển dụng"
        description="Quản lý vòng đời tin tuyển dụng từ bản nháp, kiểm duyệt đến đóng hoặc gia hạn."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" icon={Download} onClick={handleExportCsv} disabled={!rows.length}>
              Xuất CSV
            </Button>
            <Button size="sm" href="/recruiter/jobs/new" icon={Plus}>Đăng tin mới</Button>
          </div>
        }
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <PortalStatCard icon={Briefcase} label="Tổng tin doanh nghiệp" value={summary.total} hint={`${summary.activePublished} đang hoạt động · ${summary.pending} chờ duyệt`} />
        <PortalStatCard icon={Clock3} label="Hạn mức tin hoạt động" value={`${summary.quotaUsed} / ${summary.quotaMax}`} hint={plan?.name || "Gói miễn phí (3 tin)"} tone={summary.quotaUsed >= summary.quotaMax ? "danger" : "primary"} href="/recruiter/subscription" />
        <PortalStatCard icon={CalendarClock} label="Tin đã hết hạn" value={summary.expired} hint="Không chiếm hạn mức; có thể gia hạn" tone={summary.expired > 0 ? "danger" : "success"} />
        <PortalStatCard icon={Users} label="Tổng hồ sơ ứng tuyển" value={summary.totalApps} hint="Điều hướng sang ATS theo từng tin" href="/recruiter/applications" />
      </div>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Tabs
          value={groupKey}
          onChange={changeTab}
          tabs={GROUPS.map((g) => ({ key: g.key, label: g.label }))}
        />
        <div className="flex flex-wrap items-center gap-2">
          <Select
            wrapperClassName="w-40"
            aria-label="Sắp xếp tin tuyển dụng"
            value={sortBy}
            onChange={(e) => changeSort(e.target.value)}
          >
            <option value="newest">Mới nhất</option>
            <option value="oldest">Cũ nhất</option>
            <option value="expiresSoon">Sắp hết hạn</option>
            <option value="title">Tiêu đề A–Z</option>
          </Select>
          <PortalSearchInput
            className="w-60 max-w-full"
            ariaLabel="Tìm tin tuyển dụng"
            value={searchInput}
            onChange={setSearchInput}
            placeholder="Tìm vị trí, ngành, địa điểm…"
          />
        </div>
      </div>

      {selectedIds.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary-200 bg-primary-50/70 px-4 py-2.5 text-sm">
          <span className="font-medium text-primary-900">
            <CheckSquare className="mr-1.5 inline size-4" aria-hidden="true" />
            Đã chọn <strong>{selectedIds.length}</strong> tin tuyển dụng
          </span>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="dangerSoft" icon={XCircle} onClick={() => setConfirmBulkClose(true)}>
              Đóng tin hàng loạt
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setSelectedIds([])}>Bỏ chọn</Button>
          </div>
        </div>
      )}

      {error && <PortalErrorState title="Không thể tải danh sách tin" description={error} onRetry={triggerReload} />}
      {loading && !pageData && !error && <Card className="p-5"><PortalSkeleton lines={6} /></Card>}

      {(pageData || !loading) && !error && (
        <>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500" role="status">
            <span>
              Hiển thị <strong>{rows.length}</strong> / <strong>{pageData?.totalElements ?? 0}</strong> tin phù hợp bộ lọc
            </span>
            <PortalRefreshingBadge active={loading && Boolean(pageData)} />
          </div>

          {rows.length === 0 ? (
            <PortalEmptyState
              icon={Briefcase}
              title="Không có tin tuyển dụng phù hợp"
              description="Thử chuyển nhóm trạng thái, xóa từ khóa tìm kiếm hoặc đăng tin tuyển dụng mới."
              action={<Button href="/recruiter/jobs/new" icon={Plus}>Đăng tin mới</Button>}
            />
          ) : (
            <>
              <Card className={loading ? "opacity-75 transition-opacity" : undefined}>
                <Table stickyHeader className="min-w-[1000px]">
                  <thead>
                    <tr>
                      <Th className="w-10">
                        <input
                          type="checkbox"
                          aria-label="Chọn tất cả tin trang này"
                          checked={rows.length > 0 && rows.every((j) => selectedIds.includes(j.id))}
                          onChange={toggleSelectAll}
                          className="size-4 rounded border-slate-300 text-primary-600"
                        />
                      </Th>
                      <Th>Vị trí & Ngành nghề</Th>
                      <Th>Trạng thái</Th>
                      <Th>Lương & SL</Th>
                      <Th>Hồ sơ ATS</Th>
                      <Th>Hạn nộp</Th>
                      <Th className="sticky right-0 bg-slate-50 text-right shadow-[-6px_0_10px_-6px_rgba(15,23,42,0.1)]">Thao tác</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((j) => {
                      const stat = appStatsMap.get(j.id) || { total: 0, interviewing: 0, offered: 0 };
                      const leftDays = daysUntil(j.expiresAt);
                      const isExpired = j.status === "PUBLISHED" && leftDays !== null && leftDays <= 0;
                      const isExpiringSoon = j.status === "PUBLISHED" && leftDays !== null && leftDays > 0 && leftDays <= 7;
                      return (
                        <tr key={j.id} className="hover:bg-slate-50/60">
                          <Td>
                            <input
                              type="checkbox"
                              aria-label={`Chọn tin ${j.title}`}
                              checked={selectedIds.includes(j.id)}
                              onChange={() => toggleSelect(j.id)}
                              className="size-4 rounded border-slate-300 text-primary-600"
                            />
                          </Td>
                          <Td className="max-w-72">
                            <Link href={`/recruiter/jobs/detail?id=${j.id}`} className="font-semibold text-slate-900 hover:text-primary-700">
                              {j.title}
                            </Link>
                            <p className="mt-0.5 text-xs text-slate-500">
                              {j.industry ? `${j.industry} · ` : ""}{j.location || "—"}
                            </p>
                            {j.status === "HIDDEN" && (
                              <p className="mt-1.5 flex items-start gap-1 rounded-lg bg-danger-50 px-2 py-1 text-xs text-danger-700">
                                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                                <span>
                                  {j.moderationAction === "REJECTED" ? "Từ chối: " : "Bị ẩn: "}
                                  {j.rejectionReason || "Cần chỉnh sửa nội dung và gửi duyệt lại."}
                                </span>
                              </p>
                            )}
                          </Td>
                          <Td>
                            <div className="flex flex-col items-start gap-1">
                              <StatusBadge map={JOB_STATUS} value={j.status} />
                              <RiskBadge level={j.riskLevel} />
                            </div>
                          </Td>
                          <Td className="whitespace-nowrap">
                            <p className="font-medium text-slate-800">{formatSalary(j)}</p>
                            <p className="text-xs text-slate-500">Tuyển {j.headcount || 1} người</p>
                          </Td>
                          <Td className="whitespace-nowrap">
                            <Link href={`/recruiter/applications?job=${j.id}`} className="inline-flex items-center gap-1 whitespace-nowrap font-semibold text-primary-700 hover:underline">
                              <Users className="size-3.5 shrink-0" aria-hidden="true" />
                              {stat.total} hồ sơ
                            </Link>
                            {(stat.interviewing > 0 || stat.offered > 0) && (
                              <p className="text-[11px] text-slate-500">{stat.interviewing} PV · {stat.offered} Offer</p>
                            )}
                          </Td>
                          <Td className="whitespace-nowrap text-xs">
                            <p className="text-slate-700">{j.expiresAt ? formatDate(j.expiresAt) : "Không giới hạn"}</p>
                            {isExpired && <Badge tone="danger" className="mt-1">Đã hết hạn</Badge>}
                            {isExpiringSoon && <Badge tone="warning" className="mt-1">Còn {leftDays} ngày</Badge>}
                          </Td>
                          <Td className="sticky right-0 whitespace-nowrap bg-white text-right shadow-[-6px_0_10px_-6px_rgba(15,23,42,0.08)]">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              {j.status === "DRAFT" && (
                                <Button size="sm" variant="soft" icon={Send} disabled={busyJobId !== null} onClick={() => changeStatus(j.id, "PENDING_REVIEW")}>
                                  {busyJobId === j.id ? "Đang gửi…" : "Gửi duyệt"}
                                </Button>
                              )}
                              {j.status === "PUBLISHED" && (
                                <Button size="sm" variant="dangerSoft" icon={XCircle} disabled={busyJobId !== null} onClick={() => setConfirmClose(j)}>
                                  Đóng tin
                                </Button>
                              )}
                              {["CLOSED", "HIDDEN"].includes(j.status) && (
                                <Button size="sm" variant="soft" icon={RefreshCw} disabled={busyJobId !== null} onClick={() => openDeadlineModal("reopen", j)}>
                                  {j.status === "HIDDEN" ? "Gửi duyệt lại" : "Mở lại"}
                                </Button>
                              )}
                              <PortalDropdown label="" icon={MoreHorizontal} align="end">
                                {(close) => (
                                  <div className="min-w-44 space-y-0.5 text-left text-xs">
                                    <Link
                                      href={`/recruiter/jobs/detail?id=${j.id}`}
                                      onClick={() => close()}
                                      className="flex items-center gap-2 rounded-lg px-2.5 py-2 font-medium text-slate-700 hover:bg-slate-100"
                                    >
                                      <FileText className="size-3.5 text-slate-500" aria-hidden="true" /> Xem chi tiết
                                    </Link>
                                    <Link
                                      href={`/recruiter/jobs/edit?id=${j.id}`}
                                      onClick={() => close()}
                                      className="flex items-center gap-2 rounded-lg px-2.5 py-2 font-medium text-slate-700 hover:bg-slate-100"
                                    >
                                      <Pencil className="size-3.5 text-slate-500" aria-hidden="true" /> Chỉnh sửa
                                    </Link>
                                    <button
                                      type="button"
                                      disabled={busyJobId !== null}
                                      onClick={() => { close(); handleDuplicate(j); }}
                                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                                    >
                                      <Copy className="size-3.5 text-slate-500" aria-hidden="true" /> Nhân bản tin
                                    </button>
                                    {["PUBLISHED", "DRAFT", "PENDING_REVIEW"].includes(j.status) && (
                                      <button
                                        type="button"
                                        disabled={busyJobId !== null}
                                        onClick={() => { close(); openDeadlineModal("extend", j); }}
                                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                                      >
                                        <CalendarClock className="size-3.5 text-slate-500" aria-hidden="true" /> Gia hạn nộp
                                      </button>
                                    )}
                                    {j.status === "PUBLISHED" && !isExpired && (
                                      <Link
                                        href={`/jobs?job=${j.id}`}
                                        onClick={() => close()}
                                        className="flex items-center gap-2 rounded-lg px-2.5 py-2 font-medium text-slate-700 hover:bg-slate-100"
                                      >
                                        <Eye className="size-3.5 text-slate-500" aria-hidden="true" /> Xem tin công khai
                                      </Link>
                                    )}
                                  </div>
                                )}
                              </PortalDropdown>
                            </div>
                          </Td>
                        </tr>
                      );
                    })}
                  </tbody>
                </Table>
              </Card>
              <PortalPagination
                className="mt-5"
                page={page}
                totalPages={pageData?.totalPages || 0}
                onPageChange={changePage}
              />
            </>
          )}
        </>
      )}

      <Modal
        open={!!deadlineModal}
        onClose={busyJobId !== null ? undefined : () => setDeadlineModal(null)}
        title={
          deadlineModal?.mode === "extend"
            ? "Gia hạn ngày hết hạn tin"
            : deadlineModal?.job?.status === "HIDDEN"
            ? "Gửi duyệt lại tin tuyển dụng"
            : "Mở lại tin tuyển dụng"
        }
        description={deadlineModal?.job?.title || ""}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeadlineModal(null)} disabled={busyJobId !== null}>Hủy</Button>
            <Button onClick={submitDeadlineModal} disabled={busyJobId !== null}>
              {busyJobId !== null ? "Đang xử lý…" : deadlineModal?.mode === "extend" ? "Lưu hạn mới" : "Xác nhận gửi duyệt lại"}
            </Button>
          </>
        }
      >
        <form onSubmit={submitDeadlineModal} className="space-y-4">
          {deadlineError && <Alert tone="danger">{deadlineError}</Alert>}
          <Input
            label="Hạn nộp hồ sơ mới"
            type="date"
            required
            value={newDeadline}
            onChange={(e) => { setNewDeadline(e.target.value); setDeadlineError(""); }}
            hint="Phải là ngày trong tương lai"
          />
        </form>
      </Modal>

      <PortalConfirmModal
        open={!!confirmClose}
        onClose={() => setConfirmClose(null)}
        onConfirm={() => confirmClose && changeStatus(confirmClose.id, "CLOSED")}
        busy={busyJobId !== null}
        tone="danger"
        title="Đóng tin tuyển dụng"
        confirmLabel="Xác nhận đóng tin"
        description={confirmClose ? `Đóng tin "${confirmClose.title}"? Ứng viên sẽ ngừng nộp hồ sơ và hạn mức tin hoạt động sẽ được giải phóng.` : ""}
      />

      <PortalConfirmModal
        open={confirmBulkClose}
        onClose={() => setConfirmBulkClose(false)}
        onConfirm={handleBulkClose}
        busy={bulkBusy}
        tone="danger"
        title={`Đóng ${selectedIds.length} tin tuyển dụng`}
        confirmLabel="Xác nhận đóng hàng loạt"
        description="Hệ thống chỉ đóng các tin đang ở trạng thái Đang đăng (PUBLISHED) thuộc doanh nghiệp bạn. Các tin ở trạng thái khác sẽ được bỏ qua an toàn."
      />
    </>
  );
}
