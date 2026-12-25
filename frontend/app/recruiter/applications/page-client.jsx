"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bookmark, CalendarCheck, CalendarClock, CheckSquare, Columns3, Eye, Gift, GripVertical,
  List, Users, X,
} from "lucide-react";
import {
  Avatar, Badge, Button, Card, Modal, PageHeader, PortalConfirmModal,
  PortalEmptyState, PortalPagination, PortalSearchInput, PortalStatCard,
  Select, StatusBadge, Table, Td, Textarea, Th,
} from "@/components/portal-ui";
import motion from "@/components/portal-motion.module.css";
import {
  useStore, updateApplicationStatus, updateApplicationAts,
  loadApplicationDetail, bulkUpdateApplications, downloadApplicationCv, toast,
} from "@/lib/store";
import { useSession } from "@/lib/hooks";
import { APP_STATUS, RECRUITMENT_STAGE, formatDate } from "@/lib/format";
import { AtsCandidateDrawer } from "@/components/ats-candidate-drawer";
import {
  canDragAtsCard,
  computeAtsKpis,
  matchesAtsStageFilter,
  resolveKanbanColumnKey,
  resolveRecruitmentStage,
} from "@/lib/ats-workflow";

const PAGE_SIZE = 10;

const NEXT = {
  PENDING: [["REVIEWED", "Sàng lọc (Đã xem)", Eye, "soft"]],
  REVIEWED: [["INTERVIEWING", "Mời phỏng vấn", CalendarCheck, "soft"], ["REJECTED", "Từ chối", X, "dangerSoft"]],
  INTERVIEWING: [["OFFERED", "Gửi đề nghị", Gift, "primary"], ["REJECTED", "Từ chối", X, "dangerSoft"]],
};

const KANBAN_COLUMNS = [
  { key: "NEW", label: "Mới ứng tuyển", status: "PENDING", shortlisted: null, tone: "border-t-slate-400" },
  { key: "SCREENING", label: "Sàng lọc", status: "REVIEWED", shortlisted: false, tone: "border-t-sky-500" },
  { key: "SHORTLISTED", label: "Danh sách tiềm năng", status: "REVIEWED", shortlisted: true, tone: "border-t-amber-500" },
  { key: "INTERVIEWING", label: "Phỏng vấn", status: "INTERVIEWING", shortlisted: null, tone: "border-t-indigo-500" },
  { key: "OFFERED", label: "Đề nghị tuyển dụng", status: "OFFERED", shortlisted: null, tone: "border-t-violet-500" },
  { key: "HIRED", label: "Đã tuyển", status: null, shortlisted: null, readOnly: true, tone: "border-t-emerald-500" },
  { key: "REJECTED", label: "Từ chối", status: "REJECTED", shortlisted: null, tone: "border-t-rose-500" },
  { key: "WITHDRAWN", label: "Ứng viên rút đơn", status: null, shortlisted: null, readOnly: true, tone: "border-t-slate-300" },
];

function columnKeyOf(app) {
  return resolveKanbanColumnKey(app);
}

function canTransitionStatus(fromStatus, toStatus) {
  if (fromStatus === toStatus) return true;
  if (fromStatus === "PENDING") return toStatus === "REVIEWED";
  if (fromStatus === "REVIEWED") return toStatus === "INTERVIEWING" || toStatus === "REJECTED";
  if (fromStatus === "INTERVIEWING") return toStatus === "OFFERED" || toStatus === "REJECTED";
  return false;
}

export default function RecruiterApplications() {
  const session = useSession();
  const jobs = useStore((s) => s.jobs);
  const apps = useStore((s) => s.applications);

  const [viewMode, setViewMode] = useState("table"); // "table" | "kanban"
  const [jobId, setJobId] = useState(() => {
    if (typeof window === "undefined") return "";
    try {
      return new URLSearchParams(window.location.search).get("job") || "";
    } catch {
      return "";
    }
  });
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [shortlistOnly, setShortlistOnly] = useState(false);
  const [minRating, setMinRating] = useState("0");
  const [sortBy, setSortBy] = useState("newest");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  // Selection for controlled bulk actions
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [bulkAction, setBulkAction] = useState("REVIEWED");
  const [bulkNote, setBulkNote] = useState("");
  const [bulkBusy, setBulkBusy] = useState(false);

  // Detail drawer state (supports deep-link ?app={applicationId} from Interviews/Offers)
  const [deepLinkAppId] = useState(() => {
    if (typeof window === "undefined") return null;
    try {
      const raw = new URLSearchParams(window.location.search).get("app");
      const parsed = Number(raw);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
    } catch {
      return null;
    }
  });
  const [deepLinkConsumed, setDeepLinkConsumed] = useState(false);
  const [activeAppId, setActiveAppId] = useState(null);
  const [detailData, setDetailData] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [downloadingCv, setDownloadingCv] = useState(false);

  // Status change & Kanban drag state
  const [confirmReject, setConfirmReject] = useState(null);
  const [busyAppId, setBusyAppId] = useState(null);
  const [draggingId, setDraggingId] = useState(null);
  const [dragOverCol, setDragOverCol] = useState(null);
  const [optimisticCol, setOptimisticCol] = useState({}); // { [appId]: columnKey }

  const myJobs = useMemo(
    () => jobs.filter((j) => j.companyId === session.companyId),
    [jobs, session.companyId]
  );

  const mine = useMemo(() => {
    const ids = new Set(myJobs.map((j) => j.id));
    return apps.filter((a) => ids.has(a.jobId));
  }, [apps, myJobs]);

  const kpis = useMemo(() => computeAtsKpis(mine), [mine]);

  const filtered = useMemo(() => {
    const keyword = q.trim().toLowerCase();
    const minR = Number(minRating) || 0;
    const list = mine.filter((a) => {
      if (jobId && String(a.jobId) !== jobId) return false;
      if (!matchesAtsStageFilter(a, statusFilter)) return false;
      if (shortlistOnly && !a.shortlisted) return false;
      if (minR > 0 && (a.rating || 0) < minR) return false;
      if (!keyword) return true;
      const job = myJobs.find((j) => j.id === a.jobId);
      return `${a.candidateName} #${a.candidateId} ${job?.title || ""} ${a.coverLetter || ""} ${a.internalNotes || ""}`
        .toLowerCase()
        .includes(keyword);
    });
    return [...list].sort((a, b) => {
      if (sortBy === "oldest") return (a.id || 0) - (b.id || 0);
      if (sortBy === "rating") return (b.rating || 0) - (a.rating || 0);
      if (sortBy === "aiScore") return (b.aiMatchScore ?? -1) - (a.aiMatchScore ?? -1);
      return (b.id || 0) - (a.id || 0);
    });
  }, [mine, myJobs, jobId, statusFilter, shortlistOnly, minRating, q, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const shown = filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  const activeApp = useMemo(
    () => mine.find((a) => a.id === activeAppId) || null,
    [mine, activeAppId]
  );

  const detailSeqRef = useRef(0);

  const openDetail = useCallback(async (app) => {
    const seq = ++detailSeqRef.current;
    setActiveAppId(app.id);
    setDetailData(null);
    setDetailError("");
    setDetailLoading(true);
    const res = await loadApplicationDetail(app.id);
    if (seq !== detailSeqRef.current) return;
    setDetailLoading(false);
    if (res.ok) {
      setDetailData(res.detail);
    } else {
      setDetailError(res.error || "Không thể tải chi tiết ứng viên.");
    }
  }, []);

  // Auto-open Candidate Detail Drawer when deep-linked via /recruiter/applications?app={id}
  useEffect(() => {
    if (!deepLinkAppId || deepLinkConsumed || mine.length === 0) return undefined;
    const match = mine.find((a) => Number(a.id) === deepLinkAppId);
    if (!match) return undefined;
    const timer = window.setTimeout(() => {
      setDeepLinkConsumed(true);
      void openDetail(match);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [deepLinkAppId, deepLinkConsumed, mine, openDetail]);

  const changeStatus = async (application, status) => {
    if (busyAppId !== null) return false;
    setBusyAppId(application.id);
    const res = await updateApplicationStatus(application.id, status);
    setBusyAppId(null);
    if (res?.ok) {
      setConfirmReject(null);
      return true;
    }
    return false;
  };

  const toggleShortlist = async (application) => {
    if (busyAppId !== null) return;
    setBusyAppId(application.id);
    await updateApplicationAts(application.id, { shortlisted: !application.shortlisted });
    setBusyAppId(null);
  };

  const saveAtsDetails = async () => {
    if (!activeApp || savingAts) return;
    setSavingAts(true);
    const patch = { internalNotes: notesDraft };
    if (ratingDraft >= 1 && ratingDraft <= 5) patch.rating = ratingDraft;
    await updateApplicationAts(activeApp.id, patch);
    setSavingAts(false);
  };

  const handleDownloadCv = async () => {
    if (!activeApp || downloadingCv) return;
    setDownloadingCv(true);
    await downloadApplicationCv(activeApp.id);
    setDownloadingCv(false);
  };

  // Controlled Kanban drop with rollback on failure
  const handleKanbanDrop = async (targetCol) => {
    const appId = draggingId;
    setDraggingId(null);
    setDragOverCol(null);
    if (!appId) return;

    const app = mine.find((a) => a.id === appId);
    if (!app) return;

    const currentColKey = columnKeyOf(app);
    if (currentColKey === targetCol.key) return;

    if (targetCol.readOnly || !canDragAtsCard(app) || !targetCol.status || !canTransitionStatus(app.status, targetCol.status)) {
      toast(
        `Không thể chuyển trực tiếp từ "${APP_STATUS[app.status]?.label || app.status}" sang "${targetCol.label}" theo quy trình nghiệp vụ.`,
        "warning"
      );
      return;
    }

    // Optimistic column preview
    setOptimisticCol((prev) => ({ ...prev, [appId]: targetCol.key }));
    setBusyAppId(appId);

    let ok = true;
    if (app.status !== targetCol.status) {
      const statusRes = await updateApplicationStatus(appId, targetCol.status);
      ok = !!statusRes?.ok;
    }
    if (ok && targetCol.shortlisted !== null && app.shortlisted !== targetCol.shortlisted) {
      const atsRes = await updateApplicationAts(appId, { shortlisted: targetCol.shortlisted });
      ok = !!atsRes?.ok;
    }

    // Clear optimistic state (on failure, UI immediately restores to backend's real state!)
    setOptimisticCol((prev) => {
      const next = { ...prev };
      delete next[appId];
      return next;
    });
    setBusyAppId(null);
  };

  const toggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectPage = () => {
    const pageIds = shown.map((a) => a.id);
    const allSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));
    if (allSelected) setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    else setSelectedIds((prev) => [...new Set([...prev, ...pageIds])]);
  };

  const executeBulkAction = async (event) => {
    event.preventDefault();
    if (selectedIds.length === 0 || bulkBusy) return;
    setBulkBusy(true);
    const payload = { applicationIds: selectedIds, note: bulkNote.trim() || undefined };
    if (bulkAction === "SHORTLIST_ON") payload.shortlisted = true;
    else if (bulkAction === "SHORTLIST_OFF") payload.shortlisted = false;
    else payload.status = bulkAction;

    const res = await bulkUpdateApplications(payload);
    setBulkBusy(false);
    if (res?.ok) {
      setBulkModalOpen(false);
      setBulkNote("");
      setSelectedIds([]);
    }
  };

  const kanbanBuckets = useMemo(() => {
    const buckets = Object.fromEntries(KANBAN_COLUMNS.map((c) => [c.key, []]));
    for (const app of filtered) {
      const key = optimisticCol[app.id] || columnKeyOf(app);
      if (buckets[key]) buckets[key].push(app);
    }
    return buckets;
  }, [filtered, optimisticCol]);

  return (
    <>
      <PageHeader
        eyebrow="Quản lý tuyển dụng (ATS)"
        title="Quản lý hồ sơ ứng tuyển"
        description="Theo dõi ứng viên theo từng giai đoạn tuyển dụng. Quyết định tuyển dụng luôn thuộc về bạn."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1" role="group" aria-label="Chế độ hiển thị">
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${viewMode === "table" ? "bg-primary-600 text-white" : "text-slate-600 hover:bg-slate-100"}`}
              >
                <List className="size-3.5" aria-hidden="true" /> Danh sách
              </button>
              <button
                type="button"
                onClick={() => setViewMode("kanban")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${viewMode === "kanban" ? "bg-primary-600 text-white" : "text-slate-600 hover:bg-slate-100"}`}
              >
                <Columns3 className="size-3.5" aria-hidden="true" /> Bảng Kanban
              </button>
            </div>
            <Button size="sm" variant="secondary" icon={CalendarClock} href="/recruiter/interviews">
              Lịch phỏng vấn
            </Button>
            <Button size="sm" variant="secondary" icon={Gift} href="/recruiter/offers">
              Quản lý Offer
            </Button>
          </div>
        }
      />

      {/* Compact single-row KPI strip so Kanban starts immediately above the fold */}
      <div className="mb-3 flex flex-wrap items-center gap-2" role="region" aria-label="Thống kê nhanh hồ sơ">
        {[
          { key: "ALL", label: "Tổng hồ sơ", value: kpis.total, tone: "border-slate-200 bg-white text-slate-900" },
          { key: "PENDING", label: "Mới", value: kpis.applied, tone: "border-sky-200 bg-sky-50/70 text-sky-900" },
          { key: "INTERVIEWING", label: "Phỏng vấn", value: kpis.interviewing, tone: "border-indigo-200 bg-indigo-50/70 text-indigo-900" },
          { key: "OFFERED", label: "Đề nghị", value: kpis.offered, tone: "border-violet-200 bg-violet-50/70 text-violet-900" },
          { key: "HIRED", label: "Đã tuyển", value: kpis.hired, tone: "border-emerald-200 bg-emerald-50/70 text-emerald-900" },
          { key: "REJECTED", label: "Từ chối", value: kpis.rejected, tone: "border-rose-200 bg-rose-50/70 text-rose-900" },
          { key: "WITHDRAWN", label: "Ứng viên rút", value: kpis.withdrawn, tone: "border-slate-200 bg-slate-50 text-slate-700" },
        ].map((item) => {
          const active = statusFilter === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => { setStatusFilter(item.key); setPage(0); }}
              className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium transition-all focus-visible:outline-2 focus-visible:outline-primary-600 ${item.tone} ${active ? "ring-2 ring-primary-500/40" : "hover:border-slate-300"}`}
            >
              <span className="text-slate-600">{item.label}</span>
              <strong className={`text-sm font-bold ${motion.tabular}`}>{item.value}</strong>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => { setShortlistOnly((v) => !v); setPage(0); }}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all focus-visible:outline-2 focus-visible:outline-primary-600 ${
            shortlistOnly
              ? "border-amber-400 bg-amber-50 text-amber-900 ring-2 ring-amber-300/50"
              : "border-slate-200 bg-white text-slate-600 hover:border-amber-300"
          }`}
        >
          <Bookmark className="size-3.5 text-amber-500" aria-hidden="true" />
          Tiềm năng <strong className={motion.tabular}>{kpis.shortlisted}</strong>
        </button>
      </div>

      {/* Compact 1-line primary filter bar + collapsible advanced filters */}
      <Card className="mb-4 p-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <PortalSearchInput
            className="min-w-48 flex-1"
            ariaLabel="Tìm hồ sơ ứng tuyển"
            value={q}
            onChange={(val) => { setQ(val); setPage(0); }}
            placeholder="Tìm ứng viên, vị trí, ghi chú…"
          />
          <Select wrapperClassName="w-52 max-w-full" aria-label="Lọc theo tin tuyển dụng" value={jobId} onChange={(e) => { setJobId(e.target.value); setPage(0); }}>
            <option value="">Tất cả tin tuyển dụng</option>
            {myJobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
          </Select>
          <Select wrapperClassName="w-44 max-w-full" aria-label="Lọc theo trạng thái" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }}>
            <option value="ALL">Mọi trạng thái</option>
            {["PENDING", "REVIEWED", "INTERVIEWING", "OFFERED", "HIRED", "REJECTED", "WITHDRAWN"].map((k) => (
              <option key={k} value={k}>
                {k === "HIRED" ? "Đã tuyển" : k === "WITHDRAWN" ? "Ứng viên rút đơn" : APP_STATUS[k]?.label || k}
              </option>
            ))}
          </Select>
          <Button
            size="sm"
            variant={showAdvancedFilters || minRating !== "0" || sortBy !== "newest" ? "soft" : "secondary"}
            onClick={() => setShowAdvancedFilters((v) => !v)}
            aria-expanded={showAdvancedFilters}
          >
            Bộ lọc nâng cao{(minRating !== "0" || sortBy !== "newest") ? " •" : ""}
          </Button>
        </div>
        {showAdvancedFilters && (
          <div className="mt-2.5 flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-2.5">
            <Select wrapperClassName="w-44" aria-label="Đánh giá tối thiểu" value={minRating} onChange={(e) => { setMinRating(e.target.value); setPage(0); }}>
              <option value="0">Mọi đánh giá</option>
              <option value="3">Từ 3★ trở lên</option>
              <option value="4">Từ 4★ trở lên</option>
              <option value="5">Chỉ 5★</option>
            </Select>
            <Select wrapperClassName="w-44" aria-label="Sắp xếp" value={sortBy} onChange={(e) => { setSortBy(e.target.value); setPage(0); }}>
              <option value="newest">Mới nhất</option>
              <option value="oldest">Cũ nhất</option>
              <option value="rating">Đánh giá cao nhất</option>
              <option value="aiScore">Điểm AI cao nhất</option>
            </Select>
          </div>
        )}

        {viewMode === "table" && selectedIds.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary-200 bg-primary-50/70 px-4 py-2.5 text-sm">
            <span className="font-medium text-primary-900">
              <CheckSquare className="mr-1.5 inline size-4" aria-hidden="true" />
              Đã chọn <strong>{selectedIds.length}</strong> hồ sơ ứng tuyển
            </span>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => setBulkModalOpen(true)}>Thao tác hàng loạt</Button>
              <Button size="sm" variant="secondary" onClick={() => setSelectedIds([])}>Bỏ chọn</Button>
            </div>
          </div>
        )}
      </Card>

      {filtered.length === 0 ? (
        <PortalEmptyState
          icon={Users}
          title="Không có hồ sơ ứng tuyển phù hợp"
          description="Thử thay đổi bộ lọc tin tuyển dụng, trạng thái hoặc từ khóa tìm kiếm."
        />
      ) : viewMode === "table" ? (
        <>
          <Card>
            <Table stickyHeader className="min-w-[980px]">
              <thead>
                <tr>
                  <Th className="w-10">
                    <input
                      type="checkbox"
                      aria-label="Chọn tất cả hồ sơ trang này"
                      checked={shown.length > 0 && shown.every((a) => selectedIds.includes(a.id))}
                      onChange={toggleSelectPage}
                      className="size-4 rounded border-slate-300 text-primary-600"
                    />
                  </Th>
                  <Th>Ứng viên</Th>
                  <Th>Tin tuyển dụng</Th>
                  <Th>Trạng thái & Tiềm năng</Th>
                  <Th>Đánh giá / AI</Th>
                  <Th>Ngày nộp</Th>
                  <Th className="text-right">Thao tác</Th>
                </tr>
              </thead>
              <tbody>
                {shown.map((a) => {
                  const job = myJobs.find((j) => j.id === a.jobId);
                  return (
                    <tr key={a.id} className="hover:bg-slate-50/60">
                      <Td>
                        <input
                          type="checkbox"
                          aria-label={`Chọn ${a.candidateName}`}
                          checked={selectedIds.includes(a.id)}
                          onChange={() => toggleSelect(a.id)}
                          className="size-4 rounded border-slate-300 text-primary-600"
                        />
                      </Td>
                      <Td>
                        <div className="flex items-center gap-3">
                          <Avatar name={a.candidateName} size="sm" />
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => openDetail(a)}
                              className="font-semibold text-slate-900 hover:text-primary-700"
                            >
                              {a.candidateName}
                            </button>
                            <p className="text-xs text-slate-500">
                              {a.cvId ? `CV #${a.cvId}` : "Không có mã CV"}
                              {a.internalNotes ? " · Có ghi chú nội bộ" : ""}
                            </p>
                          </div>
                        </div>
                      </Td>
                      <Td className="max-w-56 truncate text-slate-700">{job?.title || `Tin #${a.jobId}`}</Td>
                      <Td>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <StatusBadge map={RECRUITMENT_STAGE} value={resolveRecruitmentStage(a)} />
                          {a.shortlisted && <Badge tone="warning">Tiềm năng</Badge>}
                        </div>
                      </Td>
                      <Td className="text-xs">
                        <div className="flex items-center gap-1 text-amber-500">
                          {a.rating ? (
                            <span className="font-semibold text-slate-800">{a.rating}★</span>
                          ) : (
                            <span className="text-slate-400">Chưa đánh giá</span>
                          )}
                        </div>
                        <p className="mt-0.5 text-slate-500">
                          AI: {a.aiMatchScore != null ? <strong className="text-primary-700">{a.aiMatchScore}%</strong> : "Chưa có"}
                        </p>
                      </Td>
                      <Td className="whitespace-nowrap text-xs text-slate-500">{formatDate(a.appliedAt)}</Td>
                      <Td className="text-right">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant={a.shortlisted ? "soft" : "ghost"}
                            icon={Bookmark}
                            disabled={busyAppId !== null}
                            onClick={() => toggleShortlist(a)}
                            aria-label={a.shortlisted ? "Bỏ đánh dấu tiềm năng" : "Đánh dấu tiềm năng"}
                          />
                          <Button size="sm" variant="secondary" onClick={() => openDetail(a)}>Chi tiết</Button>
                          {(NEXT[a.status] || []).map(([st, label, Icon, v]) => (
                            <Button
                              key={st}
                              size="sm"
                              variant={v}
                              icon={Icon}
                              disabled={busyAppId !== null}
                              onClick={() => (st === "REJECTED" ? setConfirmReject(a) : changeStatus(a, st))}
                            >
                              {busyAppId === a.id ? "Đang cập nhật…" : label}
                            </Button>
                          ))}
                        </div>
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </Card>
          <PortalPagination className="mt-5" page={safePage} totalPages={totalPages} onPageChange={setPage} />
        </>
      ) : (
        <div
          tabIndex={0}
          role="region"
          aria-label="Bảng Kanban hồ sơ ứng tuyển (dùng phím mũi tên trái/phải hoặc cuộn ngang để xem đủ các cột)"
          className="flex gap-3.5 overflow-x-auto pb-3 focus-visible:outline-2 focus-visible:outline-primary-600"
        >
          {KANBAN_COLUMNS.map((col) => {
            const items = kanbanBuckets[col.key] || [];
            const isOver = dragOverCol === col.key;
            return (
              <section
                key={col.key}
                aria-label={col.label}
                onDragOver={(e) => { e.preventDefault(); setDragOverCol(col.key); }}
                onDragLeave={() => setDragOverCol(null)}
                onDrop={(e) => { e.preventDefault(); handleKanbanDrop(col); }}
                className={`flex max-h-[70vh] min-h-80 min-w-[248px] flex-1 flex-col overflow-y-auto rounded-2xl border border-t-4 bg-slate-50/80 p-3 pt-0 ${motion.kanbanDropZone} ${col.tone} ${isOver ? motion.kanbanDropZoneActive : "border-slate-200"}`}
              >
                <header className="sticky top-0 z-10 -mx-3 mb-2.5 flex items-center justify-between gap-2 border-b border-slate-200/70 bg-slate-50/95 px-3 py-2.5 backdrop-blur-xs">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">{col.label}</h3>
                  <Badge className={motion.tabular}>{items.length}</Badge>
                </header>
                  <div className="flex-1 space-y-2.5">
                    {isOver && draggingId && (
                      <div className="rounded-xl border-2 border-dashed border-primary-400 bg-primary-50/60 px-3 py-2 text-center text-[11px] font-medium text-primary-700">
                        Thả vào “{col.label}”
                      </div>
                    )}
                    {items.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-400">
                        Chưa có hồ sơ
                      </div>
                    ) : (
                      items.map((a) => {
                        const job = myJobs.find((j) => j.id === a.jobId);
                        const isDragging = draggingId === a.id;
                        const draggableCard = busyAppId !== a.id && canDragAtsCard(a);
                        const stage = resolveRecruitmentStage(a);
                        const nextSteps = draggableCard ? (NEXT[a.status] || []) : [];
                        return (
                          <article
                            key={a.id}
                            draggable={draggableCard}
                            onDragStart={() => { if (draggableCard) setDraggingId(a.id); }}
                            onDragEnd={() => { setDraggingId(null); setDragOverCol(null); }}
                            className={`${draggableCard ? "cursor-grab active:cursor-grabbing" : "cursor-default"} rounded-xl border border-slate-200 bg-white p-3 shadow-xs ${motion.kanbanCard} ${isDragging ? motion.kanbanCardDragging : ""} ${busyAppId === a.id ? "opacity-60" : ""}`}
                          >
                            <div className="flex items-start justify-between gap-1.5">
                              <div className="flex min-w-0 items-start gap-1.5">
                                {draggableCard && <GripVertical className="mt-0.5 size-3.5 shrink-0 text-slate-300" aria-hidden="true" />}
                                <button
                                  type="button"
                                  onClick={() => openDetail(a)}
                                  className="truncate text-left text-sm font-semibold text-slate-900 hover:text-primary-700 focus-visible:outline-2 focus-visible:outline-primary-600"
                                >
                                  {a.candidateName}
                                </button>
                              </div>
                              {stage !== "WITHDRAWN" && (
                                <button
                                  type="button"
                                  aria-label={a.shortlisted ? "Bỏ đánh dấu tiềm năng" : "Đánh dấu tiềm năng"}
                                  onClick={() => toggleShortlist(a)}
                                  className={`shrink-0 rounded p-0.5 transition-colors focus-visible:outline-2 focus-visible:outline-primary-600 ${a.shortlisted ? "text-amber-500" : "text-slate-300 hover:text-amber-500"}`}
                                >
                                  <Bookmark className="size-3.5 fill-current" />
                                </button>
                              )}
                            </div>
                            <p className="mt-1 truncate pl-5 text-xs text-slate-500">{job?.title || `Tin #${a.jobId}`}</p>
                            <div className="mt-2 flex flex-wrap items-center justify-between gap-1 pl-5 text-[11px] text-slate-500">
                              <span className={motion.tabular}>{a.rating ? `${a.rating}★` : "Chưa chấm"}</span>
                              <span className={motion.tabular}>{a.aiMatchScore != null ? `AI ${a.aiMatchScore}%` : formatDate(a.appliedAt)}</span>
                            </div>
                            {nextSteps.length > 0 && (
                              <div className="mt-2.5 flex flex-wrap gap-1 border-t border-slate-100 pt-2">
                                {nextSteps.map(([st, label, , v]) => (
                                  <button
                                    key={st}
                                    type="button"
                                    disabled={busyAppId !== null}
                                    onClick={() => (st === "REJECTED" ? setConfirmReject(a) : changeStatus(a, st))}
                                    className={`rounded-lg px-2 py-1 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-primary-600 disabled:opacity-50 ${
                                      v === "dangerSoft"
                                        ? "bg-danger-50 text-danger-700 hover:bg-danger-100"
                                        : "bg-slate-100 text-slate-700 hover:bg-primary-50 hover:text-primary-700"
                                    }`}
                                  >
                                    {label}
                                  </button>
                                ))}
                              </div>
                            )}
                          </article>
                        );
                      })
                    )}
                  </div>
                </section>
              );
            })}
        </div>
      )}

      {/* Phase 3 Candidate Detail & 7-Tab ATS Workspace Drawer */}
      <AtsCandidateDrawer
        key={activeApp?.id || "closed"}
        open={!!activeApp}
        onClose={() => setActiveAppId(null)}
        app={activeApp}
        job={activeApp ? myJobs.find((j) => j.id === activeApp.jobId) : null}
        session={session}
        detailData={detailData}
        detailLoading={detailLoading}
        detailError={detailError}
        onRetryDetail={() => activeApp && openDetail(activeApp)}
        onPrev={
          activeApp && filtered.length > 1 && filtered.findIndex((x) => x.id === activeApp.id) > 0
            ? () => openDetail(filtered[filtered.findIndex((x) => x.id === activeApp.id) - 1])
            : null
        }
        onNext={
          activeApp && filtered.length > 1 && filtered.findIndex((x) => x.id === activeApp.id) < filtered.length - 1
            ? () => openDetail(filtered[filtered.findIndex((x) => x.id === activeApp.id) + 1])
            : null
        }
        onToggleShortlist={toggleShortlist}
        onDownloadCv={handleDownloadCv}
        downloadingCv={downloadingCv}
        onStageUpdated={(updated) => {
          if (!updated?.id) return;
          // Refresh store-backed status cleanly when stage advances
          if (updated.status && activeApp && updated.status !== activeApp.status) {
            void updateApplicationStatus(updated.id, updated.status);
          }
        }}
      />

      {/* Controlled Bulk Action Modal */}
      <Modal
        open={bulkModalOpen}
        onClose={bulkBusy ? undefined : () => setBulkModalOpen(false)}
        title={`Thao tác hàng loạt (${selectedIds.length} hồ sơ)`}
        description="Hệ thống kiểm tra quyền sở hữu và quy tắc chuyển trạng thái trên từng hồ sơ; hồ sơ không hợp lệ sẽ được bỏ qua an toàn."
        footer={
          <>
            <Button variant="secondary" onClick={() => setBulkModalOpen(false)} disabled={bulkBusy}>Hủy</Button>
            <Button onClick={executeBulkAction} disabled={bulkBusy}>
              {bulkBusy ? "Đang xử lý…" : "Áp dụng hàng loạt"}
            </Button>
          </>
        }
      >
        <form onSubmit={executeBulkAction} className="space-y-4">
          <Select label="Hành động áp dụng" value={bulkAction} onChange={(e) => setBulkAction(e.target.value)}>
            <option value="REVIEWED">Chuyển sang Sàng lọc (Đã xem)</option>
            <option value="SHORTLIST_ON">Đánh dấu ứng viên tiềm năng</option>
            <option value="SHORTLIST_OFF">Bỏ đánh dấu tiềm năng</option>
            <option value="INTERVIEWING">Mời phỏng vấn</option>
            <option value="OFFERED">Gửi đề nghị tuyển dụng</option>
            <option value="REJECTED">Từ chối hồ sơ</option>
          </Select>
          <Textarea
            label="Ghi chú nhật ký (tùy chọn)"
            rows={2}
            value={bulkNote}
            onChange={(e) => setBulkNote(e.target.value)}
            placeholder="Ví dụ: Đợt sàng lọc vòng 1 ngày hôm nay"
          />
        </form>
      </Modal>

      <PortalConfirmModal
        open={!!confirmReject}
        onClose={() => setConfirmReject(null)}
        onConfirm={() => confirmReject && changeStatus(confirmReject, "REJECTED")}
        busy={busyAppId !== null}
        tone="danger"
        title="Từ chối đơn ứng tuyển"
        confirmLabel="Xác nhận từ chối"
        description={
          confirmReject
            ? `Bạn có chắc muốn từ chối đơn ứng tuyển của ${confirmReject.candidateName}? Trạng thái sẽ được cập nhật và hiển thị cho ứng viên.`
            : ""
        }
      />
    </>
  );
}
