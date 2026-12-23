"use client";

import { useMemo, useState } from "react";
import {
  Bookmark, CalendarCheck, CalendarClock, CheckSquare, ChevronLeft, ChevronRight,
  Columns3, Cpu, Download, Eye, FileText, Gift, GraduationCap, GripVertical,
  History, List, Mail, Phone, Save, Star, Users, X,
} from "lucide-react";
import {
  Alert, Avatar, Badge, Button, Card, Modal, PageHeader, PortalConfirmModal,
  PortalDrawer, PortalEmptyState, PortalErrorState, PortalPagination,
  PortalSearchInput, PortalSkeleton, PortalStatCard, PortalTimeline, Select,
  StatusBadge, Table, Td, Textarea, Th,
} from "@/components/portal-ui";
import motion from "@/components/portal-motion.module.css";
import {
  useStore, updateApplicationStatus, updateApplicationAts,
  loadApplicationDetail, bulkUpdateApplications, downloadApplicationCv, toast,
} from "@/lib/store";
import { useSession } from "@/lib/hooks";
import { APP_STATUS, formatDate, formatDateTime } from "@/lib/format";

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
  { key: "OFFERED", label: "Đề nghị tuyển dụng", status: "OFFERED", shortlisted: null, tone: "border-t-emerald-500" },
  { key: "REJECTED", label: "Từ chối", status: "REJECTED", shortlisted: null, tone: "border-t-rose-500" },
];

function columnKeyOf(app) {
  if (app.status === "PENDING") return "NEW";
  if (app.status === "REVIEWED") return app.shortlisted ? "SHORTLISTED" : "SCREENING";
  if (app.status === "INTERVIEWING") return "INTERVIEWING";
  if (app.status === "OFFERED") return "OFFERED";
  return "REJECTED";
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
  const cvs = useStore((s) => s.cvs);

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

  // Selection for controlled bulk actions
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [bulkAction, setBulkAction] = useState("REVIEWED");
  const [bulkNote, setBulkNote] = useState("");
  const [bulkBusy, setBulkBusy] = useState(false);

  // Detail drawer state
  const [activeAppId, setActiveAppId] = useState(null);
  const [detailData, setDetailData] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [notesDraft, setNotesDraft] = useState("");
  const [ratingDraft, setRatingDraft] = useState(0);
  const [savingAts, setSavingAts] = useState(false);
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
    return apps.filter((a) => ids.has(a.jobId) && a.status !== "WITHDRAWN");
  }, [apps, myJobs]);

  const filtered = useMemo(() => {
    const keyword = q.trim().toLowerCase();
    const minR = Number(minRating) || 0;
    const list = mine.filter((a) => {
      if (jobId && String(a.jobId) !== jobId) return false;
      if (statusFilter !== "ALL" && a.status !== statusFilter) return false;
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

  const openDetail = async (app) => {
    setActiveAppId(app.id);
    setNotesDraft(app.internalNotes || "");
    setRatingDraft(app.rating || 0);
    setDetailData(null);
    setDetailError("");
    setDetailLoading(true);
    const res = await loadApplicationDetail(app.id);
    setDetailLoading(false);
    if (res.ok) {
      setDetailData(res.detail);
      if (res.detail?.application) {
        setNotesDraft(res.detail.application.internalNotes || "");
        setRatingDraft(res.detail.application.rating || 0);
      }
    } else {
      setDetailError(res.error || "Không thể tải chi tiết ứng viên.");
    }
  };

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

    if (!canTransitionStatus(app.status, targetCol.status)) {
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
        eyebrow="Applicant Tracking System (ATS)"
        title="Quản lý hồ sơ ứng tuyển"
        description="Quy trình chuẩn: Mới ứng tuyển → Sàng lọc → Danh sách tiềm năng → Phỏng vấn → Đề nghị / Đã tuyển hoặc Từ chối. Quyết định tuyển dụng luôn thuộc về bạn."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1" role="group" aria-label="Chế độ hiển thị">
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${viewMode === "table" ? "bg-primary-600 text-white" : "text-slate-600 hover:bg-slate-100"}`}
              >
                <List className="size-3.5" aria-hidden="true" /> Table View
              </button>
              <button
                type="button"
                onClick={() => setViewMode("kanban")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${viewMode === "kanban" ? "bg-primary-600 text-white" : "text-slate-600 hover:bg-slate-100"}`}
              >
                <Columns3 className="size-3.5" aria-hidden="true" /> Kanban View
              </button>
            </div>
            <Button size="sm" variant="secondary" icon={CalendarClock} href="/recruiter/dashboard">
              Lịch phỏng vấn
            </Button>
          </div>
        }
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <PortalStatCard icon={Users} label="Tổng hồ sơ" value={mine.length} hint={`${mine.filter((a) => a.status === "PENDING").length} hồ sơ mới`} />
        <PortalStatCard icon={Bookmark} label="Danh sách tiềm năng" value={mine.filter((a) => a.shortlisted).length} hint="Ứng viên đã gắn sao" tone="primary" />
        <PortalStatCard icon={CalendarCheck} label="Đang phỏng vấn" value={mine.filter((a) => a.status === "INTERVIEWING").length} hint="Sẵn sàng lên lịch phỏng vấn" />
        <PortalStatCard icon={Gift} label="Đề nghị / Đã tuyển" value={mine.filter((a) => a.status === "OFFERED").length} hint={`${mine.filter((a) => a.status === "REJECTED").length} đã từ chối`} tone="success" />
      </div>

      <Card className="mb-5 p-4">
        <div className="flex flex-wrap items-end gap-3">
          <PortalSearchInput
            className="min-w-52 flex-1"
            ariaLabel="Tìm hồ sơ ứng tuyển"
            value={q}
            onChange={(val) => { setQ(val); setPage(0); }}
            placeholder="Tìm tên ứng viên, #ID, vị trí, ghi chú…"
          />
          <Select wrapperClassName="w-56 max-w-full" aria-label="Lọc theo tin tuyển dụng" value={jobId} onChange={(e) => { setJobId(e.target.value); setPage(0); }}>
            <option value="">Tất cả tin tuyển dụng</option>
            {myJobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
          </Select>
          <Select wrapperClassName="w-40" aria-label="Lọc theo trạng thái" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }}>
            <option value="ALL">Mọi trạng thái</option>
            {["PENDING", "REVIEWED", "INTERVIEWING", "OFFERED", "REJECTED"].map((k) => (
              <option key={k} value={k}>{APP_STATUS[k].label}</option>
            ))}
          </Select>
          <Select wrapperClassName="w-36" aria-label="Đánh giá tối thiểu" value={minRating} onChange={(e) => { setMinRating(e.target.value); setPage(0); }}>
            <option value="0">Mọi đánh giá</option>
            <option value="3">Từ 3★ trở lên</option>
            <option value="4">Từ 4★ trở lên</option>
            <option value="5">Chỉ 5★</option>
          </Select>
          <Select wrapperClassName="w-40" aria-label="Sắp xếp" value={sortBy} onChange={(e) => { setSortBy(e.target.value); setPage(0); }}>
            <option value="newest">Mới nhất</option>
            <option value="oldest">Cũ nhất</option>
            <option value="rating">Đánh giá cao nhất</option>
            <option value="aiScore">Điểm AI cao nhất</option>
          </Select>
          <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            <input
              type="checkbox"
              checked={shortlistOnly}
              onChange={(e) => { setShortlistOnly(e.target.checked); setPage(0); }}
              className="size-4 rounded border-slate-300 text-primary-600"
            />
            Chỉ tiềm năng
          </label>
        </div>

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
                            <p className="text-xs text-slate-500">CV #{a.cvId}{a.internalNotes ? " · Có ghi chú nội bộ" : ""}</p>
                          </div>
                        </div>
                      </Td>
                      <Td className="max-w-56 truncate text-slate-700">{job?.title || `Tin #${a.jobId}`}</Td>
                      <Td>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <StatusBadge map={APP_STATUS} value={a.status} />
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
        <div className="space-y-3">
          <p className="text-xs text-slate-500">
            Kéo thả thẻ ứng viên giữa các cột hợp lệ theo quy trình tuyển dụng. Nếu chuyển trạng thái thất bại ở máy chủ, thẻ sẽ tự động khôi phục về cột ban đầu.
          </p>
          <div className="grid gap-4 overflow-x-auto pb-2 md:grid-cols-2 xl:grid-cols-6">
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
                  className={`flex min-h-80 flex-col rounded-2xl border border-t-4 bg-slate-50/80 p-3 ${motion.kanbanDropZone} ${col.tone} ${isOver ? motion.kanbanDropZoneActive : "border-slate-200"}`}
                >
                  <header className="mb-3 flex items-center justify-between gap-2">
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
                        const nextSteps = NEXT[a.status] || [];
                        return (
                          <article
                            key={a.id}
                            draggable={busyAppId !== a.id}
                            onDragStart={() => setDraggingId(a.id)}
                            onDragEnd={() => { setDraggingId(null); setDragOverCol(null); }}
                            className={`cursor-grab rounded-xl border border-slate-200 bg-white p-3 shadow-xs active:cursor-grabbing ${motion.kanbanCard} ${isDragging ? motion.kanbanCardDragging : ""} ${busyAppId === a.id ? "opacity-60" : ""}`}
                          >
                            <div className="flex items-start justify-between gap-1.5">
                              <div className="flex min-w-0 items-start gap-1.5">
                                <GripVertical className="mt-0.5 size-3.5 shrink-0 text-slate-300" aria-hidden="true" />
                                <button
                                  type="button"
                                  onClick={() => openDetail(a)}
                                  className="truncate text-left text-sm font-semibold text-slate-900 hover:text-primary-700 focus-visible:outline-2 focus-visible:outline-primary-600"
                                >
                                  {a.candidateName}
                                </button>
                              </div>
                              <button
                                type="button"
                                aria-label={a.shortlisted ? "Bỏ đánh dấu tiềm năng" : "Đánh dấu tiềm năng"}
                                onClick={() => toggleShortlist(a)}
                                className={`shrink-0 rounded p-0.5 transition-colors focus-visible:outline-2 focus-visible:outline-primary-600 ${a.shortlisted ? "text-amber-500" : "text-slate-300 hover:text-amber-500"}`}
                              >
                                <Bookmark className="size-3.5 fill-current" />
                              </button>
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
        </div>
      )}

      {/* Candidate Detail & ATS Drawer */}
      <PortalDrawer
        open={!!activeApp}
        onClose={() => setActiveAppId(null)}
        title={detailData?.candidate?.fullName || activeApp?.candidateName || "Chi tiết hồ sơ ứng tuyển"}
        description={activeApp ? `Hồ sơ #${activeApp.id} · Nộp ngày ${formatDate(activeApp.appliedAt)}` : ""}
        width="max-w-xl"
        headerActions={
          activeApp && filtered.length > 1 && (() => {
            const idx = filtered.findIndex((x) => x.id === activeApp.id);
            const prevApp = idx > 0 ? filtered[idx - 1] : null;
            const nextApp = idx >= 0 && idx < filtered.length - 1 ? filtered[idx + 1] : null;
            return (
              <div className="flex items-center gap-1" aria-label="Chuyển hồ sơ">
                <button
                  type="button"
                  disabled={!prevApp}
                  onClick={() => prevApp && openDetail(prevApp)}
                  aria-label="Hồ sơ trước"
                  title="Hồ sơ trước"
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-800 disabled:opacity-40"
                >
                  <ChevronLeft className="size-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={!nextApp}
                  onClick={() => nextApp && openDetail(nextApp)}
                  aria-label="Hồ sơ tiếp theo"
                  title="Hồ sơ tiếp theo"
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-800 disabled:opacity-40"
                >
                  <ChevronRight className="size-4" aria-hidden="true" />
                </button>
              </div>
            );
          })()
        }
        footer={
          activeApp && (
            <>
              <Button size="sm" variant="secondary" icon={Download} loading={downloadingCv} onClick={handleDownloadCv}>
                Tải CV PDF
              </Button>
              {(NEXT[activeApp.status] || []).map(([st, label, Icon, v]) => (
                <Button
                  key={st}
                  size="sm"
                  variant={v}
                  icon={Icon}
                  disabled={busyAppId !== null}
                  onClick={() => (st === "REJECTED" ? setConfirmReject(activeApp) : changeStatus(activeApp, st))}
                >
                  {label}
                </Button>
              ))}
            </>
          )
        }
      >
        {activeApp && (
          <div className="space-y-5 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3">
              <div className="flex items-center gap-2">
                <StatusBadge map={APP_STATUS} value={activeApp.status} />
                {activeApp.shortlisted && <Badge tone="warning">Ứng viên tiềm năng</Badge>}
              </div>
              <Button
                size="sm"
                variant={activeApp.shortlisted ? "soft" : "secondary"}
                icon={Bookmark}
                disabled={busyAppId !== null}
                onClick={() => toggleShortlist(activeApp)}
              >
                {activeApp.shortlisted ? "Đã đánh dấu tiềm năng" : "Đánh dấu tiềm năng"}
              </Button>
            </div>

            {detailLoading && <PortalSkeleton lines={4} />}
            {detailError && <PortalErrorState title="Không tải được toàn bộ dữ liệu liên kết" description={detailError} onRetry={() => openDetail(activeApp)} />}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 p-3">
                <p className="text-xs text-slate-400">Vị trí ứng tuyển</p>
                <p className="mt-0.5 font-semibold text-slate-900">
                  {myJobs.find((j) => j.id === activeApp.jobId)?.title || `Tin #${activeApp.jobId}`}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-3">
                <p className="flex items-center gap-1 text-xs text-slate-400"><Cpu className="size-3.5" /> Điểm phù hợp AI</p>
                <p className="mt-0.5 font-semibold text-slate-900">
                  {activeApp.aiMatchScore != null
                    ? `${activeApp.aiMatchScore}% (chỉ mang tính tham khảo)`
                    : "Chưa có dữ liệu điểm AI cho hồ sơ này"}
                </p>
              </div>
            </div>

            {detailData?.candidate && (
              <div className="rounded-xl bg-slate-50 p-4">
                <h4 className="font-semibold text-slate-900">Thông tin ứng viên đã nộp hồ sơ</h4>
                <div className="mt-2 grid gap-1.5 text-xs text-slate-600">
                  {detailData.candidate.email && <p className="flex items-center gap-2"><Mail className="size-3.5 text-slate-400" /> {detailData.candidate.email}</p>}
                  {detailData.candidate.phone && <p className="flex items-center gap-2"><Phone className="size-3.5 text-slate-400" /> {detailData.candidate.phone}</p>}
                  {(detailData.candidate.university || detailData.candidate.major) && (
                    <p className="flex items-center gap-2"><GraduationCap className="size-3.5 text-slate-400" /> {[detailData.candidate.university, detailData.candidate.major].filter(Boolean).join(" · ")}</p>
                  )}
                </div>
              </div>
            )}

            <div className="rounded-xl border border-slate-200 p-4">
              <div className="flex items-center justify-between gap-2">
                <h4 className="flex items-center gap-1.5 font-semibold text-slate-900">
                  <FileText className="size-4 text-primary-600" aria-hidden="true" />
                  CV đính kèm: {detailData?.cvSummary?.title || cvs.find((c) => c.id === activeApp.cvId)?.title || `CV #${activeApp.cvId}`}
                </h4>
                <Button size="sm" variant="ghost" icon={Download} disabled={downloadingCv} onClick={handleDownloadCv}>
                  Tải PDF
                </Button>
              </div>
              {detailData?.cvSummary?.skills?.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {detailData.cvSummary.skills.map((skill) => <Badge key={skill}>{skill}</Badge>)}
                </div>
              )}
              {detailData?.cvSummary?.summary && (
                <p className="mt-3 whitespace-pre-line text-xs leading-relaxed text-slate-600">{detailData.cvSummary.summary}</p>
              )}
            </div>

            <div>
              <h4 className="font-semibold text-slate-900">Thư giới thiệu</h4>
              <p className="mt-1 whitespace-pre-line rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
                {activeApp.coverLetter || "Ứng viên không đính kèm thư giới thiệu."}
              </p>
            </div>

            {activeApp.status === "INTERVIEWING" && (
              <Alert
                tone="info"
                title="Đặt lịch phỏng vấn"
                action={<Button size="sm" variant="secondary" href="/recruiter/dashboard">Mở danh sách phỏng vấn</Button>}
              >
                Hồ sơ đang ở vòng Phỏng vấn. Bạn có thể theo dõi danh sách ứng viên chờ lịch tại Dashboard tuyển dụng.
              </Alert>
            )}

            <div className="space-y-3 rounded-xl border border-slate-200 p-4">
              <h4 className="font-semibold text-slate-900">Đánh giá & Ghi chú nội bộ (chỉ nhà tuyển dụng xem)</h4>
              <div className="flex items-center gap-1.5">
                <span className="mr-2 text-xs text-slate-500">Đánh giá:</span>
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    aria-label={`Đánh giá ${star} sao`}
                    onClick={() => setRatingDraft(star)}
                    className={`rounded p-1 transition-colors ${star <= ratingDraft ? "text-amber-500" : "text-slate-300 hover:text-amber-400"}`}
                  >
                    <Star className="size-5 fill-current" />
                  </button>
                ))}
                {ratingDraft > 0 && <span className="ml-1 text-xs font-semibold text-slate-700">{ratingDraft}/5</span>}
              </div>
              <Textarea
                label="Ghi chú nội bộ"
                rows={3}
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                placeholder="Ghi lại nhận xét sau vòng sàng lọc hoặc phỏng vấn (ứng viên không nhìn thấy)…"
              />
              <div className="flex justify-end">
                <Button size="sm" icon={Save} disabled={savingAts} onClick={saveAtsDetails}>
                  {savingAts ? "Đang lưu…" : "Lưu đánh giá & ghi chú"}
                </Button>
              </div>
            </div>

            <div>
              <h4 className="mb-2 flex items-center gap-1.5 font-semibold text-slate-900">
                <History className="size-4 text-slate-400" aria-hidden="true" />
                Lịch sử xử lý hồ sơ
              </h4>
              <PortalTimeline
                emptyText="Chưa có bản ghi lịch sử chi tiết cho hồ sơ này."
                items={[...(activeApp.statusHistory || [])].reverse().map((entry, idx) => ({
                  id: idx,
                  title:
                    entry.action === "STATUS_CHANGED"
                      ? `Chuyển trạng thái: ${entry.fromStatus || "—"} → ${entry.toStatus || "—"}`
                      : entry.note || entry.action,
                  meta: formatDateTime(entry.occurredAt),
                }))}
              />
            </div>
          </div>
        )}
      </PortalDrawer>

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
