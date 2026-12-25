"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toSafeExternalUrl } from "@/lib/safe-url";
import {
  Award,
  Bookmark,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Download,
  Eye,
  FileText,
  Gift,
  GraduationCap,
  History,
  Mail,
  MessageSquarePlus,
  Phone,
  Plus,
  Send,
  Star,
  Video,
  XCircle,
} from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  Input,
  Modal,
  PortalDrawer,
  PortalErrorState,
  PortalSkeleton,
  PortalTimeline,
  Select,
  StatusBadge,
  Tabs,
  Textarea,
} from "@/components/portal-ui";
import { apiRequest } from "@/lib/apiClient";
import {
  addApplicationNote,
  addInterviewFeedback,
  cancelInterview,
  completeInterview,
  confirmApplicationHire,
  createApplicationEvaluation,
  createApplicationOffer,
  loadApplicationEvaluations,
  loadApplicationHistory,
  loadApplicationInterviews,
  loadApplicationNotes,
  loadApplicationOffers,
  loadInterviewFeedback,
  recordOfferResponse,
  resolveRecruitmentStage,
  scheduleApplicationInterview,
  sendApplicationOffer,
  updateApplicationOffer,
  updateApplicationStage,
  validateInterviewInput,
  validateOfferInput,
  withdrawApplicationOffer,
} from "@/lib/ats-workflow";
import {
  EVALUATION_RECOMMENDATION,
  INTERVIEW_STATUS,
  OFFER_RESPONSE_SOURCE,
  OFFER_STATUS,
  RECRUITMENT_STAGE,
  WORK_TYPES,
  formatDate,
  formatDateTime,
  formatVND,
} from "@/lib/format";
import { toast } from "@/lib/store";

const DRAWER_TABS = [
  { key: "overview", label: "Tổng quan" },
  { key: "cv", label: "CV" },
  { key: "history", label: "Lịch sử" },
  { key: "notes", label: "Ghi chú" },
  { key: "evaluations", label: "Đánh giá" },
  { key: "interviews", label: "Phỏng vấn" },
  { key: "offers", label: "Offer" },
];

const QUICK_STAGE_NEXT = {
  APPLIED: [["SCREENING", "Chuyển sang Sàng lọc", "soft"]],
  SCREENING: [
    ["SHORTLISTED", "Đưa vào Tiềm năng", "soft"],
    ["INTERVIEWING", "Mời Phỏng vấn", "primary"],
    ["REJECTED", "Từ chối", "dangerSoft"],
  ],
  SHORTLISTED: [
    ["INTERVIEWING", "Mời Phỏng vấn", "primary"],
    ["REJECTED", "Từ chối", "dangerSoft"],
  ],
  INTERVIEWING: [["REJECTED", "Từ chối", "dangerSoft"]],
};

function defaultFutureIso(days = 3) {
  const d = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 16);
}

function defaultFutureDate(days = 14) {
  const d = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

export function AtsCandidateDrawer({
  open,
  onClose,
  app,
  job,
  session,
  detailData,
  detailLoading,
  detailError,
  onRetryDetail,
  onPrev,
  onNext,
  onToggleShortlist,
  onDownloadCv,
  downloadingCv,
  onStageUpdated,
}) {
  const [tab, setTab] = useState("overview");
  const [busy, setBusy] = useState(false);
  const reqSeq = useRef(0);

  // Per-tab backend datasets (reset cleanly on app change)
  const [history, setHistory] = useState([]);
  const [notes, setNotes] = useState([]);
  const [evaluations, setEvaluations] = useState([]);
  const [interviews, setInterviews] = useState([]);
  const [feedbackMap, setFeedbackMap] = useState({});
  const [offers, setOffers] = useState([]);
  const [tabLoading, setTabLoading] = useState(false);
  const [tabError, setTabError] = useState("");

  // Note form
  const [noteBody, setNoteBody] = useState("");

  // Evaluation form
  const [evalRating, setEvalRating] = useState(4);
  const [evalHover, setEvalHover] = useState(0);
  const [evalRec, setEvalRec] = useState("YES");
  const [evalStrengths, setEvalStrengths] = useState("");
  const [evalConcerns, setEvalConcerns] = useState("");
  const [evalNotes, setEvalNotes] = useState("");

  // Interview form & modal
  const [showScheduleForm, setShowScheduleForm] = useState(false);
  const [ivForm, setIvForm] = useState({
    roundName: "Phỏng vấn kỹ thuật vòng 1",
    scheduledAt: defaultFutureIso(2),
    durationMinutes: 60,
    meetingUrl: "",
    location: "",
    internalNotes: "",
  });
  const [ivErrors, setIvErrors] = useState({});
  const [ivActionModal, setIvActionModal] = useState(null); // { mode: "complete" | "cancel", interview }
  const [ivActionReason, setIvActionReason] = useState("");
  const [ivFeedbackModal, setIvFeedbackModal] = useState(null); // interview
  const [ivFbRating, setIvFbRating] = useState(4);
  const [ivFbRec, setIvFbRec] = useState("YES");
  const [ivFbNotes, setIvFbNotes] = useState("");

  // Offer form & modals
  const [showOfferForm, setShowOfferForm] = useState(false);
  const [editingOfferId, setEditingOfferId] = useState(null);
  const [offerForm, setOfferForm] = useState({
    salaryAmount: "15000000",
    currency: "VND",
    employmentType: "FULL_TIME",
    employmentStartDate: defaultFutureDate(14),
    expiresAt: defaultFutureIso(7),
    terms: "Thử việc 2 tháng hưởng 85% lương theo quy định hiện hành.",
  });
  const [offerErrors, setOfferErrors] = useState({});
  const [offerPreview, setOfferPreview] = useState(null);
  const [offerSendConfirm, setOfferSendConfirm] = useState(null);
  const [offerWithdrawModal, setOfferWithdrawModal] = useState(null);
  const [offerWithdrawReason, setOfferWithdrawReason] = useState("");
  const [offerRespModal, setOfferRespModal] = useState(null); // offer
  const [offerRespForm, setOfferRespForm] = useState({
    response: "ACCEPTED",
    source: "EMAIL",
    evidenceReference: "",
    confirmationNote: "",
  });
  const [hireModal, setHireModal] = useState(null); // offer
  const [hireForm, setHireForm] = useState({
    employmentStartDate: defaultFutureDate(14),
    confirmationSource: "EMAIL",
    evidenceReference: "",
    confirmationNote: "",
  });

  const stage = resolveRecruitmentStage(app);

  const loadTabData = useCallback(
    async (targetTab, appId) => {
      if (!session || !appId || targetTab === "overview" || targetTab === "cv") return;
      const mySeq = ++reqSeq.current;
      setTabLoading(true);
      setTabError("");
      try {
        if (targetTab === "history") {
          const res = await loadApplicationHistory(session, appId);
          if (mySeq === reqSeq.current) setHistory(res?.content || []);
        } else if (targetTab === "notes") {
          const res = await loadApplicationNotes(session, appId);
          if (mySeq === reqSeq.current) setNotes(res?.content || []);
        } else if (targetTab === "evaluations") {
          const res = await loadApplicationEvaluations(session, appId);
          if (mySeq === reqSeq.current) setEvaluations(res?.content || []);
        } else if (targetTab === "interviews") {
          const res = await loadApplicationInterviews(session, appId);
          const list = res?.content || [];
          if (mySeq === reqSeq.current) {
            setInterviews(list);
            const completed = list.filter((i) => i.status === "COMPLETED");
            const fbEntries = await Promise.all(
              completed.map(async (iv) => {
                try {
                  const fb = await loadInterviewFeedback(session, iv.id);
                  return [iv.id, Array.isArray(fb) ? fb : []];
                } catch {
                  return [iv.id, []];
                }
              })
            );
            if (mySeq === reqSeq.current) {
              setFeedbackMap(Object.fromEntries(fbEntries));
            }
          }
        } else if (targetTab === "offers") {
          const res = await loadApplicationOffers(session, appId);
          if (mySeq === reqSeq.current) setOffers(res?.content || []);
        }
      } catch (err) {
        if (mySeq === reqSeq.current) {
          setTabError(err.message || "Không thể tải dữ liệu phân mục này.");
        }
      } finally {
        if (mySeq === reqSeq.current) setTabLoading(false);
      }
    },
    [session]
  );

  // Load per-tab backend data cleanly via async promise callbacks
  useEffect(() => {
    if (!open || !app?.id) return undefined;
    if (tab === "overview" || tab === "cv") return undefined;
    const timer = window.setTimeout(() => {
      void loadTabData(tab, app.id);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [open, app?.id, tab, loadTabData]);

  const handleStageChange = async (nextStage) => {
    if (!app || busy) return;
    setBusy(true);
    try {
      const updated = await updateApplicationStage(session, app.id, nextStage);
      toast(`Đã chuyển giai đoạn sang ${RECRUITMENT_STAGE[nextStage]?.label || nextStage}.`);
      onStageUpdated?.(updated);
      if (tab === "history") void loadTabData("history", app.id);
    } catch (err) {
      toast(err.message || "Không thể chuyển giai đoạn hồ sơ.", "danger");
    } finally {
      setBusy(false);
    }
  };

  const handleAddNote = async () => {
    if (!app || !noteBody.trim() || busy) return;
    setBusy(true);
    try {
      const created = await addApplicationNote(session, app.id, noteBody);
      setNotes((prev) => [created, ...prev]);
      setNoteBody("");
      toast("Đã lưu ghi chú nội bộ.");
    } catch (err) {
      toast(err.message || "Không thể lưu ghi chú.", "danger");
    } finally {
      setBusy(false);
    }
  };

  const handleCreateEvaluation = async () => {
    if (!app || busy) return;
    setBusy(true);
    try {
      const created = await createApplicationEvaluation(session, app.id, {
        rating: evalRating,
        recommendation: evalRec,
        strengths: evalStrengths.trim() || null,
        concerns: evalConcerns.trim() || null,
        notes: evalNotes.trim() || null,
      });
      setEvaluations((prev) => [created, ...prev]);
      setEvalStrengths("");
      setEvalConcerns("");
      setEvalNotes("");
      toast("Đã lưu đánh giá ứng viên.");
    } catch (err) {
      toast(err.message || "Không thể lưu đánh giá.", "danger");
    } finally {
      setBusy(false);
    }
  };

  const handleScheduleInterview = async () => {
    if (!app || busy) return;
    const { valid, errors } = validateInterviewInput(ivForm);
    setIvErrors(errors);
    if (!valid) return;
    setBusy(true);
    try {
      const created = await scheduleApplicationInterview(session, app.id, {
        roundName: ivForm.roundName.trim(),
        scheduledAt: new Date(ivForm.scheduledAt).toISOString(),
        timeZone: "Asia/Ho_Chi_Minh",
        durationMinutes: Number(ivForm.durationMinutes),
        meetingUrl: ivForm.meetingUrl.trim() || null,
        location: ivForm.location.trim() || null,
        internalNotes: ivForm.internalNotes.trim() || null,
      });
      setInterviews((prev) => [created, ...prev]);
      setShowScheduleForm(false);
      setIvErrors({});
      toast("Đã lên lịch phỏng vấn.");
    } catch (err) {
      toast(err.message || "Không thể lên lịch phỏng vấn.", "danger");
    } finally {
      setBusy(false);
    }
  };

  const handleInterviewStatusSubmit = async () => {
    if (!ivActionModal || !ivActionReason.trim() || busy) return;
    setBusy(true);
    try {
      const updated =
        ivActionModal.mode === "complete"
          ? await completeInterview(session, ivActionModal.interview.id, ivActionReason)
          : await cancelInterview(session, ivActionModal.interview.id, ivActionReason);
      setInterviews((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
      setIvActionModal(null);
      setIvActionReason("");
      toast(ivActionModal.mode === "complete" ? "Đã hoàn tất buổi phỏng vấn." : "Đã hủy lịch phỏng vấn.");
    } catch (err) {
      toast(err.message || "Không thể cập nhật trạng thái phỏng vấn.", "danger");
    } finally {
      setBusy(false);
    }
  };

  const handleAddInterviewFeedback = async () => {
    if (!ivFeedbackModal || busy) return;
    setBusy(true);
    try {
      const created = await addInterviewFeedback(session, ivFeedbackModal.id, {
        rating: ivFbRating,
        recommendation: ivFbRec,
        notes: ivFbNotes.trim() || null,
      });
      setFeedbackMap((prev) => ({
        ...prev,
        [ivFeedbackModal.id]: [created, ...(prev[ivFeedbackModal.id] || [])],
      }));
      setIvFeedbackModal(null);
      setIvFbNotes("");
      toast("Đã lưu nhận xét buổi phỏng vấn.");
    } catch (err) {
      toast(err.message || "Không thể lưu nhận xét phỏng vấn.", "danger");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveOffer = async () => {
    if (!app || busy) return;
    const { valid, errors } = validateOfferInput(offerForm);
    setOfferErrors(errors);
    if (!valid) return;
    setBusy(true);
    try {
      const payload = {
        salaryAmount: Number(offerForm.salaryAmount),
        currency: offerForm.currency || "VND",
        employmentType: offerForm.employmentType || "FULL_TIME",
        employmentStartDate: offerForm.employmentStartDate,
        expiresAt: new Date(offerForm.expiresAt).toISOString(),
        terms: offerForm.terms.trim() || null,
      };
      const saved = editingOfferId
        ? await updateApplicationOffer(session, app.id, editingOfferId, payload)
        : await createApplicationOffer(session, app.id, payload);
      setOffers((prev) =>
        editingOfferId ? prev.map((o) => (o.id === saved.id ? saved : o)) : [saved, ...prev]
      );
      setShowOfferForm(false);
      setEditingOfferId(null);
      setOfferErrors({});
      toast(editingOfferId ? "Đã cập nhật bản nháp Offer." : "Đã tạo bản nháp Offer.");
    } catch (err) {
      toast(err.message || "Không thể lưu Offer.", "danger");
    } finally {
      setBusy(false);
    }
  };

  const handleSendOffer = async () => {
    if (!app || !offerSendConfirm || busy) return;
    setBusy(true);
    try {
      const sent = await sendApplicationOffer(session, app.id, offerSendConfirm.id);
      setOffers((prev) => prev.map((o) => (o.id === sent.id ? sent : o)));
      setOfferSendConfirm(null);
      toast("Đã gửi Offer tới hộp thư phát triển (Mailpit).");
      onStageUpdated?.({ ...app, recruitmentStage: "OFFERED", status: "OFFERED" });
    } catch (err) {
      toast(err.message || "Không thể gửi Offer.", "danger");
    } finally {
      setBusy(false);
    }
  };

  const handleRecordOfferResponse = async () => {
    if (!app || !offerRespModal || !offerRespForm.confirmationNote.trim() || busy) return;
    setBusy(true);
    try {
      const updated = await recordOfferResponse(session, app.id, offerRespModal.id, {
        response: offerRespForm.response,
        source: offerRespForm.source,
        evidenceReference: offerRespForm.evidenceReference.trim() || null,
        confirmationNote: offerRespForm.confirmationNote.trim(),
      });
      setOffers((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      setOfferRespModal(null);
      const nextStage = offerRespForm.response === "ACCEPTED" ? "OFFER_ACCEPTED" : "OFFER_DECLINED";
      onStageUpdated?.({ ...app, recruitmentStage: nextStage });
      toast("Đã ghi nhận phản hồi Offer.");
    } catch (err) {
      toast(err.message || "Không thể ghi nhận phản hồi Offer.", "danger");
    } finally {
      setBusy(false);
    }
  };

  const handleWithdrawOffer = async () => {
    if (!app || !offerWithdrawModal || !offerWithdrawReason.trim() || busy) return;
    setBusy(true);
    try {
      const updated = await withdrawApplicationOffer(session, app.id, offerWithdrawModal.id, offerWithdrawReason);
      setOffers((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      setOfferWithdrawModal(null);
      setOfferWithdrawReason("");
      // Refresh authoritative stage & history from backend (V13 returns application stage to INTERVIEWING)
      const [refreshedDetail] = await Promise.allSettled([
        apiRequest(`/api/recruiter/applications/${app.id}/detail`, { session }),
        loadTabData("history", app.id),
      ]);
      const backendStage =
        refreshedDetail.status === "fulfilled"
          ? refreshedDetail.value?.application?.recruitmentStage || refreshedDetail.value?.recruitmentStage
          : null;
      if (backendStage) {
        onStageUpdated?.({ ...app, recruitmentStage: backendStage });
      }
      toast("Đã thu hồi thư mời nhận việc. Dữ liệu hồ sơ đã được đồng bộ từ hệ thống.");
    } catch (err) {
      toast(err?.status === 409 ? `Xung đột trạng thái (409): ${err.message}` : err.message || "Không thể thu hồi Offer.", "danger");
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmHire = async () => {
    if (!app || !hireModal || !hireForm.confirmationNote.trim() || busy) return;
    setBusy(true);
    try {
      const updated = await confirmApplicationHire(session, app.id, hireModal.id, {
        employmentStartDate: hireForm.employmentStartDate,
        confirmationSource: hireForm.confirmationSource,
        evidenceReference: hireForm.evidenceReference.trim() || null,
        confirmationNote: hireForm.confirmationNote.trim(),
      });
      setOffers((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      setHireModal(null);
      onStageUpdated?.({ ...app, recruitmentStage: "HIRED" });
      toast("Đã xác nhận tuyển dụng (HIRED) thành công!");
    } catch (err) {
      toast(err.message || "Không thể xác nhận tuyển dụng.", "danger");
    } finally {
      setBusy(false);
    }
  };

  const nextStages = QUICK_STAGE_NEXT[stage] || [];

  return (
    <>
      <PortalDrawer
        open={open}
        onClose={onClose}
        title={detailData?.candidate?.fullName || app?.candidateName || "Chi tiết hồ sơ ứng tuyển"}
        description={app ? `${job?.title || `Tin #${app.jobId}`} · Hồ sơ #${app.id} · Nộp ${formatDate(app.appliedAt)}` : ""}
        width="max-w-2xl"
        headerActions={
          app && (onPrev || onNext) ? (
            <div className="flex items-center gap-1" aria-label="Chuyển hồ sơ">
              <button
                type="button"
                disabled={!onPrev}
                onClick={onPrev || undefined}
                aria-label="Hồ sơ trước"
                title="Hồ sơ trước"
                className="rounded-lg border border-slate-200 p-1.5 text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-800 disabled:opacity-40"
              >
                <ChevronLeft className="size-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={!onNext}
                onClick={onNext || undefined}
                aria-label="Hồ sơ tiếp theo"
                title="Hồ sơ tiếp theo"
                className="rounded-lg border border-slate-200 p-1.5 text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-800 disabled:opacity-40"
              >
                <ChevronRight className="size-4" aria-hidden="true" />
              </button>
            </div>
          ) : null
        }
        footer={
          app && (
            <>
              <Button size="sm" variant="secondary" icon={Download} loading={downloadingCv} onClick={onDownloadCv}>
                Tải CV PDF
              </Button>
              {nextStages.map(([st, label, variant]) => (
                <Button key={st} size="sm" variant={variant} loading={busy} onClick={() => handleStageChange(st)}>
                  {label}
                </Button>
              ))}
            </>
          )
        }
      >
        {app && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge map={RECRUITMENT_STAGE} value={stage} />
                {app.shortlisted && <Badge tone="warning">Tiềm năng</Badge>}
              </div>
              <Button
                size="sm"
                variant={app.shortlisted ? "soft" : "secondary"}
                icon={Bookmark}
                onClick={() => onToggleShortlist(app)}
              >
                {app.shortlisted ? "Bỏ tiềm năng" : "Đánh dấu tiềm năng"}
              </Button>
            </div>

            <Tabs value={tab} onChange={setTab} tabs={DRAWER_TABS} />

            {tabError && <PortalErrorState description={tabError} onRetry={() => loadTabData(tab, app.id)} />}
            {tabLoading && <PortalSkeleton lines={4} />}

            {/* TAB 1: TỔNG QUAN */}
            {tab === "overview" && (
              <div className="space-y-4">
                {detailLoading && <PortalSkeleton lines={3} />}
                {detailError && <PortalErrorState description={detailError} onRetry={onRetryDetail} />}

                {/* Key recruitment decision summary */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 p-3">
                    <p className="text-xs text-slate-500">Vị trí ứng tuyển</p>
                    <p className="mt-0.5 font-semibold text-slate-900">{job?.title || `Tin #${app.jobId}`}</p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      Nộp hồ sơ: {app.appliedAt ? formatDate(app.appliedAt) : "—"}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-3">
                    <p className="text-xs text-slate-500">Đánh giá nội bộ</p>
                    <p className="mt-0.5 font-semibold text-slate-900">
                      {app.rating ? `${app.rating} / 5 sao` : "Chưa đánh giá"}
                    </p>
                    {app.aiMatchScore != null && (
                      <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-600">
                        <Cpu className="size-3" aria-hidden="true" /> Mức phù hợp AI: {app.aiMatchScore}% (tham khảo)
                      </p>
                    )}
                  </div>
                </div>

                {/* Authorized contact info */}
                {detailData?.candidate && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5">
                    <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Thông tin liên hệ</h4>
                    <div className="grid gap-2 text-xs text-slate-700 sm:grid-cols-2">
                      {detailData.candidate.email && (
                        <p className="flex min-w-0 items-center gap-1.5 break-all">
                          <Mail className="size-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                          <span>{detailData.candidate.email}</span>
                        </p>
                      )}
                      {detailData.candidate.phone && (
                        <p className="flex items-center gap-1.5">
                          <Phone className="size-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                          <span>{detailData.candidate.phone}</span>
                        </p>
                      )}
                      {detailData.candidate.university && (
                        <p className="flex items-center gap-1.5 sm:col-span-2">
                          <GraduationCap className="size-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                          <span>
                            {detailData.candidate.university}
                            {detailData.candidate.major ? ` · ${detailData.candidate.major}` : ""}
                          </span>
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Submitted CV summary + explicit source next to PDF download */}
                {(() => {
                  const cvInfo = detailData?.cvSummary || detailData?.cv;
                  if (!cvInfo) return null;
                  const src = String(cvInfo.source || "").toUpperCase();
                  const sourceMeta =
                    src === "APPLICATION_CV_SNAPSHOT"
                      ? { tone: "success", label: "CV đã nộp khi ứng tuyển" }
                      : src === "LIVE_CV_FALLBACK"
                      ? { tone: "warning", label: "CV hiện tại của ứng viên, có thể đã thay đổi" }
                      : { tone: "neutral", label: "Không có bản CV lưu tại thời điểm ứng tuyển" };
                  return (
                    <div className="rounded-xl border border-slate-200 p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="flex items-center gap-1.5 font-semibold text-slate-900">
                            <FileText className="size-4 shrink-0 text-primary-600" aria-hidden="true" />
                            <span className="truncate">{cvInfo.title || `CV #${app.cvId}`}</span>
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                            <Badge tone={sourceMeta.tone}>{sourceMeta.label}</Badge>
                            {cvInfo.cvVersion != null && <Badge tone="neutral">v{cvInfo.cvVersion}</Badge>}
                          </div>
                        </div>
                        <Button size="sm" variant="secondary" icon={Download} loading={downloadingCv} onClick={onDownloadCv}>
                          Tải PDF
                        </Button>
                      </div>
                    </div>
                  );
                })()}

                {app.coverLetter && (
                  <div className="rounded-xl border border-slate-200 p-4">
                    <h4 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Thư giới thiệu</h4>
                    <p className="whitespace-pre-line leading-relaxed text-slate-700">{app.coverLetter}</p>
                  </div>
                )}

                {app.internalNotes && (
                  <div className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-3.5">
                    <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-amber-800">Ghi chú nội bộ gần nhất</h4>
                    <p className="whitespace-pre-line text-xs leading-relaxed text-amber-950">{app.internalNotes}</p>
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: CV */}
            {tab === "cv" && (
              <div className="space-y-4">
                {detailLoading && <PortalSkeleton lines={4} />}
                {detailError && <PortalErrorState description={detailError} onRetry={onRetryDetail} />}
                {detailData?.candidate && (
                  <div className="rounded-xl border border-slate-200 p-4">
                    <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Thông tin ứng viên (theo quyền hồ sơ)</h4>
                    <div className="grid gap-2 text-xs text-slate-700 sm:grid-cols-2">
                      {detailData.candidate.email && <p className="flex items-center gap-1.5"><Mail className="size-3.5 text-slate-400" /> {detailData.candidate.email}</p>}
                      {detailData.candidate.phone && <p className="flex items-center gap-1.5"><Phone className="size-3.5 text-slate-400" /> {detailData.candidate.phone}</p>}
                      {detailData.candidate.university && <p className="flex items-center gap-1.5 sm:col-span-2"><GraduationCap className="size-3.5 text-slate-400" /> {detailData.candidate.university} {detailData.candidate.major ? `· ${detailData.candidate.major}` : ""}</p>}
                    </div>
                  </div>
                )}
                {(() => {
                  const cvInfo = detailData?.cvSummary || detailData?.cv;
                  if (cvInfo) {
                    const isSnapshot = cvInfo.source === "APPLICATION_CV_SNAPSHOT";
                    const isLiveFallback = cvInfo.source === "LIVE_CV_FALLBACK";
                    return (
                      <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <h4 className="flex items-center gap-1.5 font-semibold text-slate-900">
                              <FileText className="size-4 shrink-0 text-primary-600" aria-hidden="true" />
                              <span className="truncate">{cvInfo.title || `CV #${app.cvId}`}</span>
                            </h4>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                              {cvInfo.cvVersion != null && (
                                <Badge variant="neutral">Phiên bản v{cvInfo.cvVersion}</Badge>
                              )}
                              {isSnapshot && (
                                <Badge variant="success">Bản chụp CV cố định khi nộp</Badge>
                              )}
                              {isLiveFallback && (
                                <Badge variant="warning">CV trực tiếp (hồ sơ cũ)</Badge>
                              )}
                              {cvInfo.snapshotAt && (
                                <span className="text-slate-500">
                                  Chụp lúc {formatDateTime(cvInfo.snapshotAt)}
                                </span>
                              )}
                            </div>
                          </div>
                          <Button size="sm" variant="secondary" icon={Download} loading={downloadingCv} onClick={onDownloadCv}>
                            Tải PDF
                          </Button>
                        </div>
                        {isLiveFallback && (
                          <p className="rounded-lg border border-amber-200 bg-amber-50/80 px-3 py-2 text-[11px] leading-relaxed text-amber-800">
                            Hồ sơ này nộp trước khi hệ thống hỗ trợ lưu bản chụp CV cố định. Nội dung hiển thị lấy từ CV hiện tại của ứng viên, không bảo đảm trùng với bản gốc tại thời điểm nộp.
                          </p>
                        )}
                        {cvInfo.summary && <p className="whitespace-pre-line text-xs leading-relaxed text-slate-600">{cvInfo.summary}</p>}
                        {cvInfo.skills?.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {cvInfo.skills.map((s, idx) => <Badge key={`${s}-${idx}`}>{s}</Badge>)}
                          </div>
                        )}
                      </div>
                    );
                  }
                  if (!detailLoading) {
                    return <p className="text-xs text-slate-500">Không có bản xem trước CV đính kèm.</p>;
                  }
                  return null;
                })()}
              </div>
            )}

            {/* TAB 3: LỊCH SỬ */}
            {tab === "history" && !tabLoading && (
              <div className="rounded-xl border border-slate-200 p-4">
                <h4 className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <History className="size-3.5" aria-hidden="true" /> Dòng thời gian xử lý hồ sơ (V11)
                </h4>
                <PortalTimeline
                  emptyText="Chưa có sự kiện lịch sử nào."
                  items={history.map((h) => ({
                    id: h.id,
                    title: h.action,
                    subtitle: h.fromStage || h.toStage
                      ? `${RECRUITMENT_STAGE[h.fromStage]?.label || h.fromStage || "—"} → ${RECRUITMENT_STAGE[h.toStage]?.label || h.toStage || "—"}`
                      : `${h.fromStatus || "—"} → ${h.toStatus || "—"}`,
                    note: h.reason || undefined,
                    meta: `${h.actorRole || "SYSTEM"} · ${formatDateTime(h.occurredAt)}`,
                  }))}
                />
              </div>
            )}

            {/* TAB 4: GHI CHÚ NỘI BỘ */}
            {tab === "notes" && !tabLoading && (
              <div className="space-y-4">
                <Alert tone="info" title="Ghi chú nội bộ doanh nghiệp">
                  Chỉ nhà tuyển dụng trong doanh nghiệp nhìn thấy các ghi chú này; ứng viên không có quyền truy cập.
                </Alert>
                <div className="space-y-2">
                  <Textarea
                    label="Thêm ghi chú nội bộ"
                    rows={3}
                    maxLength={5000}
                    value={noteBody}
                    onChange={(e) => setNoteBody(e.target.value)}
                    placeholder="Ghi nhận trao đổi, kỳ vọng lương hoặc lưu ý phỏng vấn…"
                  />
                  <div className="flex justify-end">
                    <Button size="sm" icon={MessageSquarePlus} loading={busy} disabled={!noteBody.trim()} onClick={handleAddNote}>
                      Lưu ghi chú
                    </Button>
                  </div>
                </div>
                <div className="space-y-2.5">
                  {notes.length === 0 ? (
                    <p className="text-xs text-slate-400">Chưa có ghi chú nội bộ nào.</p>
                  ) : (
                    notes.map((n) => (
                      <div key={n.id} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                        <p className="whitespace-pre-line text-sm text-slate-800">{n.body}</p>
                        <p className="mt-1.5 text-[11px] text-slate-400">
                          Nhà tuyển dụng #{n.authorUserId} · {formatDateTime(n.createdAt)}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* TAB 5: ĐÁNH GIÁ */}
            {tab === "evaluations" && !tabLoading && (
              <div className="space-y-4">
                <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Thêm đánh giá hồ sơ (nội bộ)</h4>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-1" role="radiogroup" aria-label="Đánh giá từ 1 đến 5 sao">
                      {[1, 2, 3, 4, 5].map((star) => {
                        const active = star <= (evalHover || evalRating);
                        return (
                          <button
                            key={star}
                            type="button"
                            role="radio"
                            aria-checked={evalRating === star}
                            aria-label={`${star} sao`}
                            onMouseEnter={() => setEvalHover(star)}
                            onMouseLeave={() => setEvalHover(0)}
                            onClick={() => setEvalRating(star)}
                            className={`rounded-md p-1 transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-primary-600 ${active ? "text-amber-500" : "text-slate-300"}`}
                          >
                            <Star className="size-5 fill-current" />
                          </button>
                        );
                      })}
                      <span className="ml-2 text-xs font-semibold tabular-nums text-slate-700">{evalRating}/5</span>
                    </div>
                    <Select wrapperClassName="w-48" aria-label="Khuyến nghị tuyển dụng" value={evalRec} onChange={(e) => setEvalRec(e.target.value)}>
                      {Object.entries(EVALUATION_RECOMMENDATION).map(([k, v]) => (
                        <option key={k} value={k}>{v.label}</option>
                      ))}
                    </Select>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Textarea label="Điểm mạnh" rows={2} value={evalStrengths} onChange={(e) => setEvalStrengths(e.target.value)} placeholder="Kỹ năng, kinh nghiệm nổi bật…" />
                    <Textarea label="Điểm cần lưu ý" rows={2} value={evalConcerns} onChange={(e) => setEvalConcerns(e.target.value)} placeholder="Khoảng trống kinh nghiệm, thời gian nhận việc…" />
                  </div>
                  <Textarea label="Nhận xét tổng quát" rows={2} value={evalNotes} onChange={(e) => setEvalNotes(e.target.value)} placeholder="Nhận xét chung…" />
                  <div className="flex justify-end">
                    <Button size="sm" loading={busy} onClick={handleCreateEvaluation}>Lưu đánh giá</Button>
                  </div>
                </div>

                {evaluations.length === 0 ? (
                  <p className="text-xs text-slate-400">Chưa có bản đánh giá nào.</p>
                ) : (
                  <div className="space-y-2.5">
                    {evaluations.map((ev) => (
                      <div key={ev.id} className="rounded-xl border border-slate-200 p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold tabular-nums text-amber-600">{ev.rating}★</span>
                            <StatusBadge map={EVALUATION_RECOMMENDATION} value={ev.recommendation} />
                          </div>
                          <span className="text-[11px] text-slate-400">{formatDateTime(ev.createdAt)}</span>
                        </div>
                        {ev.strengths && <p className="mt-2 text-xs text-slate-700"><strong>Điểm mạnh:</strong> {ev.strengths}</p>}
                        {ev.concerns && <p className="mt-1 text-xs text-slate-700"><strong>Cần lưu ý:</strong> {ev.concerns}</p>}
                        {ev.notes && <p className="mt-1 text-xs text-slate-600">{ev.notes}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 6: PHỎNG VẤN */}
            {tab === "interviews" && !tabLoading && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <CalendarClock className="size-4 text-primary-600" aria-hidden="true" /> Lịch phỏng vấn hồ sơ
                  </h4>
                  <Button size="sm" variant="soft" icon={Plus} onClick={() => setShowScheduleForm((v) => !v)}>
                    {showScheduleForm ? "Đóng biểu mẫu" : "Tạo lịch phỏng vấn"}
                  </Button>
                </div>

                {showScheduleForm && (
                  <div className="rounded-xl border border-primary-200 bg-primary-50/30 p-4 space-y-3">
                    <Input label="Tên vòng phỏng vấn" required value={ivForm.roundName} error={ivErrors.roundName} onChange={(e) => setIvForm((p) => ({ ...p, roundName: e.target.value }))} />
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Input label="Ngày giờ bắt đầu" type="datetime-local" required value={ivForm.scheduledAt} error={ivErrors.scheduledAt} onChange={(e) => setIvForm((p) => ({ ...p, scheduledAt: e.target.value }))} />
                      <Input label="Thời lượng (phút)" type="number" min={15} max={480} required value={ivForm.durationMinutes} error={ivErrors.durationMinutes} onChange={(e) => setIvForm((p) => ({ ...p, durationMinutes: e.target.value }))} />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Input label="Link họp trực tuyến (HTTPS)" value={ivForm.meetingUrl} error={ivErrors.meetingUrl} onChange={(e) => setIvForm((p) => ({ ...p, meetingUrl: e.target.value }))} placeholder="https://meet.google.com/…" />
                      <Input label="Hoặc địa điểm trực tiếp" value={ivForm.location} error={ivErrors.location} onChange={(e) => setIvForm((p) => ({ ...p, location: e.target.value }))} placeholder="Phòng họp Tầng 5…" />
                    </div>
                    <Textarea label="Ghi chú nội bộ" rows={2} value={ivForm.internalNotes} onChange={(e) => setIvForm((p) => ({ ...p, internalNotes: e.target.value }))} />
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="secondary" onClick={() => setShowScheduleForm(false)}>Hủy</Button>
                      <Button size="sm" loading={busy} onClick={handleScheduleInterview}>Lưu lịch phỏng vấn</Button>
                    </div>
                  </div>
                )}

                {interviews.length === 0 ? (
                  <p className="text-xs text-slate-400">Chưa có buổi phỏng vấn nào cho hồ sơ này.</p>
                ) : (
                  <div className="space-y-3">
                    {interviews.map((iv) => {
                      const fbs = feedbackMap[iv.id] || [];
                      return (
                        <div key={iv.id} className="rounded-xl border border-slate-200 p-4 space-y-2">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <p className="font-semibold text-slate-900">{iv.roundName}</p>
                              <p className="text-xs text-slate-500">
                                {formatDateTime(iv.scheduledAt)} · {iv.durationMinutes} phút ({iv.timeZone || "Asia/Ho_Chi_Minh"})
                              </p>
                            </div>
                            <StatusBadge map={INTERVIEW_STATUS} value={iv.status} />
                          </div>
                          {iv.meetingUrl && (
                            <p className="flex items-center gap-1.5 text-xs text-primary-700">
                              <Video className="size-3.5" aria-hidden="true" />
                              {toSafeExternalUrl(iv.meetingUrl) ? (
                                <a
                                  href={toSafeExternalUrl(iv.meetingUrl)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="underline"
                                >
                                  {iv.meetingUrl}
                                </a>
                              ) : (
                                <span className="break-all text-slate-600">{iv.meetingUrl}</span>
                              )}
                            </p>
                          )}
                          {iv.location && <p className="text-xs text-slate-600">Địa điểm: {iv.location}</p>}
                          {iv.internalNotes && <p className="rounded-lg bg-slate-50 p-2 text-xs text-slate-600">{iv.internalNotes}</p>}
                          <div className="flex flex-wrap gap-2 pt-1">
                            {iv.status === "SCHEDULED" && (
                              <>
                                <Button size="sm" variant="soft" icon={CheckCircle2} onClick={() => { setIvActionReason(""); setIvActionModal({ mode: "complete", interview: iv }); }}>
                                  Hoàn tất
                                </Button>
                                <Button size="sm" variant="dangerSoft" icon={XCircle} onClick={() => { setIvActionReason(""); setIvActionModal({ mode: "cancel", interview: iv }); }}>
                                  Hủy lịch
                                </Button>
                              </>
                            )}
                            {iv.status === "COMPLETED" && (
                              <Button size="sm" variant="secondary" icon={Star} onClick={() => { setIvFbRating(4); setIvFbRec("YES"); setIvFbNotes(""); setIvFeedbackModal(iv); }}>
                                Thêm nhận xét phỏng vấn
                              </Button>
                            )}
                          </div>
                          {fbs.length > 0 && (
                            <div className="mt-2 space-y-1.5 border-t border-slate-100 pt-2">
                              <p className="text-[11px] font-semibold uppercase text-slate-400">Nhận xét sau phỏng vấn</p>
                              {fbs.map((fb) => (
                                <div key={fb.id} className="rounded-lg bg-slate-50 p-2 text-xs">
                                  <span className="font-semibold text-amber-600">{fb.rating}★</span>{" "}
                                  <StatusBadge map={EVALUATION_RECOMMENDATION} value={fb.recommendation} />
                                  {fb.notes && <p className="mt-1 text-slate-700">{fb.notes}</p>}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB 7: OFFER & CONFIRM HIRE */}
            {tab === "offers" && !tabLoading && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <Gift className="size-4 text-primary-600" aria-hidden="true" /> Quản lý Offer & Xác nhận tuyển dụng
                  </h4>
                  {stage === "INTERVIEWING" && (
                    <Button size="sm" variant="soft" icon={Plus} onClick={() => { setEditingOfferId(null); setShowOfferForm((v) => !v); }}>
                      {showOfferForm ? "Đóng biểu mẫu" : "Tạo Offer nháp"}
                    </Button>
                  )}
                </div>

                {stage !== "INTERVIEWING" && offers.length === 0 && (
                  <Alert tone="info" title="Quy tắc tạo Offer">
                    Chỉ có thể tạo Offer mới khi hồ sơ đang ở giai đoạn <strong>Phỏng vấn</strong>.
                  </Alert>
                )}

                {showOfferForm && (
                  <div className="rounded-xl border border-primary-200 bg-primary-50/30 p-4 space-y-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Input label="Mức lương đề nghị" type="number" required value={offerForm.salaryAmount} error={offerErrors.salaryAmount} onChange={(e) => setOfferForm((p) => ({ ...p, salaryAmount: e.target.value }))} />
                      <Select label="Hình thức làm việc" value={offerForm.employmentType} onChange={(e) => setOfferForm((p) => ({ ...p, employmentType: e.target.value }))}>
                        {Object.entries(WORK_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                      </Select>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Input label="Ngày dự kiến nhận việc" type="date" required value={offerForm.employmentStartDate} error={offerErrors.employmentStartDate} onChange={(e) => setOfferForm((p) => ({ ...p, employmentStartDate: e.target.value }))} />
                      <Input label="Hạn phản hồi Offer" type="datetime-local" required value={offerForm.expiresAt} error={offerErrors.expiresAt} onChange={(e) => setOfferForm((p) => ({ ...p, expiresAt: e.target.value }))} />
                    </div>
                    <Textarea label="Điều khoản & quyền lợi" rows={3} value={offerForm.terms} onChange={(e) => setOfferForm((p) => ({ ...p, terms: e.target.value }))} />
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="secondary" onClick={() => { setShowOfferForm(false); setEditingOfferId(null); }}>Hủy</Button>
                      <Button size="sm" loading={busy} onClick={handleSaveOffer}>{editingOfferId ? "Cập nhật nháp" : "Lưu Offer nháp"}</Button>
                    </div>
                  </div>
                )}

                {offers.length === 0 ? (
                  <p className="text-xs text-slate-400">Chưa có Offer nào cho hồ sơ này.</p>
                ) : (
                  <div className="space-y-3">
                    {offers.map((o) => (
                      <div key={o.id} className="rounded-xl border border-slate-200 p-4 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="font-bold tabular-nums text-slate-900">{formatVND(o.salaryAmount)} · {WORK_TYPES[o.employmentType] || o.employmentType}</p>
                            <p className="text-xs text-slate-500">
                              Nhận việc: {formatDate(o.employmentStartDate)} · Hạn phản hồi: {formatDateTime(o.expiresAt)}
                            </p>
                          </div>
                          <StatusBadge map={OFFER_STATUS} value={o.status} />
                        </div>
                        {o.terms && <p className="rounded-lg bg-slate-50 p-2.5 text-xs text-slate-700">{o.terms}</p>}
                        {o.responseNote && (
                          <p className="text-xs text-slate-600">
                            <strong>Phản hồi ({OFFER_RESPONSE_SOURCE[o.responseSource] || o.responseSource}):</strong> {o.responseNote}
                          </p>
                        )}
                        {o.hireConfirmationNote && (
                          <p className="text-xs text-emerald-700">
                            <strong>Xác nhận nhận việc ({formatDateTime(o.hireConfirmedAt)}):</strong> {o.hireConfirmationNote}
                          </p>
                        )}
                        <div className="flex flex-wrap gap-2 pt-1">
                          <Button size="sm" variant="secondary" icon={Eye} onClick={() => setOfferPreview(o)}>
                            Xem trước thư
                          </Button>
                          {o.status === "DRAFT" && (
                            <>
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => {
                                  setEditingOfferId(o.id);
                                  setOfferForm({
                                    salaryAmount: String(o.salaryAmount || ""),
                                    currency: o.currency || "VND",
                                    employmentType: o.employmentType || "FULL_TIME",
                                    employmentStartDate: o.employmentStartDate || defaultFutureDate(14),
                                    expiresAt: o.expiresAt ? String(o.expiresAt).slice(0, 16) : defaultFutureIso(7),
                                    terms: o.terms || "",
                                  });
                                  setShowOfferForm(true);
                                }}
                              >
                                Chỉnh sửa nháp
                              </Button>
                              <Button size="sm" icon={Send} onClick={() => setOfferSendConfirm(o)}>
                                Gửi Offer
                              </Button>
                            </>
                          )}
                          {o.status === "SENT" && (
                            <>
                              <Button
                                size="sm"
                                variant="soft"
                                onClick={() => {
                                  setOfferRespForm({ response: "ACCEPTED", source: "EMAIL", evidenceReference: "", confirmationNote: "" });
                                  setOfferRespModal(o);
                                }}
                              >
                                Ghi nhận phản hồi
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  setOfferWithdrawReason("");
                                  setOfferWithdrawModal(o);
                                }}
                              >
                                Thu hồi Offer
                              </Button>
                            </>
                          )}
                          {o.status === "ACCEPTED" && (
                            <Button
                              size="sm"
                              icon={Award}
                              onClick={() => {
                                setHireForm({
                                  employmentStartDate: o.employmentStartDate || defaultFutureDate(14),
                                  confirmationSource: "EMAIL",
                                  evidenceReference: "",
                                  confirmationNote: "",
                                });
                                setHireModal(o);
                              }}
                            >
                              Xác nhận đã tuyển (HIRED)
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </PortalDrawer>

      {/* Interview Complete / Cancel Modal */}
      <Modal
        open={!!ivActionModal}
        onClose={busy ? undefined : () => setIvActionModal(null)}
        title={ivActionModal?.mode === "complete" ? "Hoàn tất buổi phỏng vấn" : "Hủy lịch phỏng vấn"}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setIvActionModal(null)} disabled={busy}>Đóng</Button>
            <Button variant={ivActionModal?.mode === "cancel" ? "danger" : "primary"} loading={busy} disabled={!ivActionReason.trim()} onClick={handleInterviewStatusSubmit}>
              Xác nhận
            </Button>
          </>
        }
      >
        <Textarea
          label="Lý do / ghi nhận"
          required
          rows={3}
          value={ivActionReason}
          onChange={(e) => setIvActionReason(e.target.value)}
          placeholder="Nhập lý do hoàn tất hoặc hủy buổi phỏng vấn…"
        />
      </Modal>

      {/* Interview Feedback Modal */}
      <Modal
        open={!!ivFeedbackModal}
        onClose={busy ? undefined : () => setIvFeedbackModal(null)}
        title={`Nhận xét phỏng vấn · ${ivFeedbackModal?.roundName || ""}`}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setIvFeedbackModal(null)} disabled={busy}>Hủy</Button>
            <Button loading={busy} onClick={handleAddInterviewFeedback}>Lưu nhận xét</Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <Select label="Điểm (1–5)" wrapperClassName="w-28" value={ivFbRating} onChange={(e) => setIvFbRating(Number(e.target.value))}>
              {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} sao</option>)}
            </Select>
            <Select label="Khuyến nghị" wrapperClassName="flex-1" value={ivFbRec} onChange={(e) => setIvFbRec(e.target.value)}>
              {Object.entries(EVALUATION_RECOMMENDATION).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </Select>
          </div>
          <Textarea label="Nhận xét chi tiết" rows={3} value={ivFbNotes} onChange={(e) => setIvFbNotes(e.target.value)} placeholder="Đánh giá chuyên môn, thái độ, khả năng phù hợp…" />
        </div>
      </Modal>

      {/* Offer Letter Preview Modal */}
      <Modal
        open={!!offerPreview}
        onClose={() => setOfferPreview(null)}
        title="Xem trước Thư đề nghị tuyển dụng (Offer)"
        size="md"
        footer={<Button variant="secondary" onClick={() => setOfferPreview(null)}>Đóng</Button>}
      >
        {offerPreview && (
          <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/50 p-5 text-sm leading-relaxed text-slate-700">
            <div className="border-b border-slate-200 pb-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-primary-700">Thư đề nghị tuyển dụng</p>
              <h3 className="mt-1 text-lg font-bold text-slate-900">{job?.title || `Vị trí #${app?.jobId}`}</h3>
              <p className="text-xs text-slate-500">Kính gửi: <strong>{detailData?.candidate?.fullName || app?.candidateName}</strong></p>
            </div>
            <dl className="grid gap-2 sm:grid-cols-2 text-xs">
              <div><dt className="text-slate-400">Mức lương đề nghị</dt><dd className="font-semibold text-slate-900">{formatVND(offerPreview.salaryAmount)} ({offerPreview.currency})</dd></div>
              <div><dt className="text-slate-400">Hình thức làm việc</dt><dd className="font-semibold text-slate-900">{WORK_TYPES[offerPreview.employmentType] || offerPreview.employmentType}</dd></div>
              <div><dt className="text-slate-400">Ngày dự kiến nhận việc</dt><dd className="font-semibold text-slate-900">{formatDate(offerPreview.employmentStartDate)}</dd></div>
              <div><dt className="text-slate-400">Hạn phản hồi</dt><dd className="font-semibold text-slate-900">{formatDateTime(offerPreview.expiresAt)}</dd></div>
            </dl>
            {offerPreview.terms && (
              <div>
                <p className="text-xs font-semibold text-slate-500">Điều khoản & quyền lợi</p>
                <p className="mt-1 whitespace-pre-line text-xs text-slate-700">{offerPreview.terms}</p>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Offer Send Confirmation Modal */}
      <Modal
        open={!!offerSendConfirm}
        onClose={busy ? undefined : () => setOfferSendConfirm(null)}
        title="Xác nhận gửi Offer"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOfferSendConfirm(null)} disabled={busy}>Hủy</Button>
            <Button icon={Send} loading={busy} onClick={handleSendOffer}>Gửi Offer ngay</Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Offer sẽ chuyển sang trạng thái <strong>SENT</strong> và gửi thư qua hộp thư phát triển (Mailpit). Bạn chỉ nên gửi sau khi đã kiểm tra kỹ mức lương và thời hạn phản hồi.
        </p>
      </Modal>

      {/* Offer Response Modal */}
      <Modal
        open={!!offerRespModal}
        onClose={busy ? undefined : () => setOfferRespModal(null)}
        title="Ghi nhận phản hồi Offer từ ứng viên"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOfferRespModal(null)} disabled={busy}>Hủy</Button>
            <Button loading={busy} disabled={!offerRespForm.confirmationNote.trim()} onClick={handleRecordOfferResponse}>
              Lưu phản hồi
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Select label="Kết quả phản hồi" value={offerRespForm.response} onChange={(e) => setOfferRespForm((p) => ({ ...p, response: e.target.value }))}>
            <option value="ACCEPTED">Ứng viên đồng ý Offer (ACCEPTED)</option>
            <option value="DECLINED">Ứng viên từ chối Offer (DECLINED)</option>
          </Select>
          <Select label="Nguồn xác nhận" value={offerRespForm.source} onChange={(e) => setOfferRespForm((p) => ({ ...p, source: e.target.value }))}>
            {Object.entries(OFFER_RESPONSE_SOURCE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
          <Input label="Mã tham chiếu chứng từ (tùy chọn)" value={offerRespForm.evidenceReference} onChange={(e) => setOfferRespForm((p) => ({ ...p, evidenceReference: e.target.value }))} placeholder="VD: email-thread-123" />
          <Textarea label="Ghi chú xác minh" required rows={3} value={offerRespForm.confirmationNote} onChange={(e) => setOfferRespForm((p) => ({ ...p, confirmationNote: e.target.value }))} placeholder="Mô tả căn cứ xác nhận phản hồi của ứng viên…" />
        </div>
      </Modal>

      {/* Withdraw Offer Modal */}
      <Modal
        open={!!offerWithdrawModal}
        onClose={busy ? undefined : () => setOfferWithdrawModal(null)}
        title="Thu hồi thư mời nhận việc?"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOfferWithdrawModal(null)} disabled={busy}>Hủy</Button>
            <Button variant="danger" loading={busy} disabled={!offerWithdrawReason.trim()} onClick={handleWithdrawOffer}>
              Xác nhận thu hồi
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Alert tone="warning" title="Hồ sơ sẽ quay lại vòng phỏng vấn">
            Bạn có thể tạo thư mời mới và lịch sử cũ vẫn được lưu. Trạng thái Offer sẽ chuyển sang <strong>Đã thu hồi (WITHDRAWN)</strong>.
          </Alert>
          <Textarea
            label="Lý do thu hồi Offer"
            required
            rows={3}
            value={offerWithdrawReason}
            onChange={(e) => setOfferWithdrawReason(e.target.value)}
            placeholder="VD: Điều chỉnh kế hoạch tuyển dụng…"
          />
        </div>
      </Modal>

      {/* Confirm Hire Modal */}
      <Modal
        open={!!hireModal}
        onClose={busy ? undefined : () => setHireModal(null)}
        title="Xác nhận tuyển dụng chính thức (HIRED)"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setHireModal(null)} disabled={busy}>Hủy</Button>
            <Button icon={Award} loading={busy} disabled={!hireForm.confirmationNote.trim()} onClick={handleConfirmHire}>
              Xác nhận HIRED
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Alert tone="warning" title="Thao tác quan trọng">
            Xác nhận tuyển dụng sẽ chuyển giai đoạn hồ sơ sang <strong>HIRED (Đã tuyển)</strong> và ghi nhận vào lịch sử kiểm toán.
          </Alert>
          <Input label="Ngày nhận việc chính thức" type="date" required value={hireForm.employmentStartDate} onChange={(e) => setHireForm((p) => ({ ...p, employmentStartDate: e.target.value }))} />
          <Select label="Nguồn xác nhận" value={hireForm.confirmationSource} onChange={(e) => setHireForm((p) => ({ ...p, confirmationSource: e.target.value }))}>
            {Object.entries(OFFER_RESPONSE_SOURCE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
          <Input label="Mã tham chiếu (tùy chọn)" value={hireForm.evidenceReference} onChange={(e) => setHireForm((p) => ({ ...p, evidenceReference: e.target.value }))} placeholder="VD: hop-dong-01" />
          <Textarea label="Ghi chú xác nhận nhận việc" required rows={3} value={hireForm.confirmationNote} onChange={(e) => setHireForm((p) => ({ ...p, confirmationNote: e.target.value }))} placeholder="Đã đối chiếu xác nhận nhận việc chính thức…" />
        </div>
      </Modal>
    </>
  );
}
