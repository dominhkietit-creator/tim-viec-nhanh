"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  BadgeCheck,
  Briefcase,
  Crown,
  Eye,
  GraduationCap,
  History,
  Lock,
  Mail,
  MapPin,
  Phone,
  Search,
  Send,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  CardHeader,
  Modal,
  PageHeader,
  PortalDrawer,
  PortalEmptyState,
  PortalErrorState,
  PortalPagination,
  PortalRefreshingBadge,
  PortalSearchInput,
  PortalSkeleton,
  ProgressBar,
  Select,
  SkillChip,
  Textarea,
} from "@/components/portal-ui";
import {
  fetchRecruiterDiscoveryPage,
  recruiterQuota,
  sendInvitation,
  useStore,
  viewCandidate,
} from "@/lib/store";
import { useMyCompany, useMyPlan, useMySub, useSession } from "@/lib/hooks";
import { useSkillName } from "@/components/job-parts";
import {
  DISCOVERY_SORT_OPTIONS,
  INVITATION_MAX_LENGTH,
  INVITATION_TEMPLATES,
  buildDiscoveryQuery,
  resolveRecruiterQuotaSummary,
  validateInvitationDraft,
} from "@/lib/recruiter-quota";
import { ACTION_TYPE, EDUCATION, WORK_TYPES, formatDateTime } from "@/lib/format";

const MAX_VISIBLE_SKILLS = 5;

export default function DiscoveryPage() {
  const session = useSession();
  const company = useMyCompany();
  const plan = useMyPlan();
  const sub = useMySub();
  const jobs = useStore((s) => s.jobs);
  const cands = useStore((s) => s.candidates);
  const profiles = useStore((s) => s.profiles);
  const invites = useStore((s) => s.invitations);
  const logs = useStore((s) => s.accessLogs);
  const viewed = useStore((s) => s.viewedCandidates);
  const skillName = useSkillName();

  const [loadingDiscovery, setLoadingDiscovery] = useState(true);
  const [discoveryError, setDiscoveryError] = useState(null); // { status, message }
  const [keyword, setKeyword] = useState("");
  const [debouncedKeyword, setDebouncedKeyword] = useState("");
  const [jobId, setJobId] = useState("");
  const [workTypeF, setWorkTypeF] = useState("");
  const [eduF, setEduF] = useState("");
  const [locF, setLocF] = useState("");
  const [sortBy, setSortBy] = useState("updatedAt");
  const [page, setPage] = useState(0);
  const [pageMeta, setPageMeta] = useState({ totalElements: 0, totalPages: 0, size: 20 });
  const [reloadTick, setReloadTick] = useState(0);
  const reqSeqRef = useRef(0);
  const [expandedSkills, setExpandedSkills] = useState({});

  const [summary, setSummary] = useState(null);
  const [invite, setInvite] = useState(null);
  const [inviteJobId, setInviteJobId] = useState("");
  const [inviteTab, setInviteTab] = useState("compose"); // "compose" | "preview"
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const q = recruiterQuota(session?.id);
  const myJobs = useMemo(
    () => jobs.filter((j) => j.companyId === session?.companyId && j.status === "PUBLISHED"),
    [jobs, session?.companyId]
  );
  const quota = resolveRecruiterQuotaSummary({
    sub,
    plan,
    activeJobsUsed: myJobs.length,
    discoveryViewsUsed: q.used,
  });

  const verified = company?.verificationStatus === "VERIFIED";
  const canQueryDiscovery = verified && quota.isActive && (quota.maxDiscoveryViews ?? 0) > 0;

  useEffect(() => {
    const t = setTimeout(() => {
      const next = keyword.trim().slice(0, 200);
      if (next !== debouncedKeyword) {
        setDebouncedKeyword(next);
        setPage(0);
      }
    }, 280);
    return () => clearTimeout(t);
  }, [keyword, debouncedKeyword]);

  const queryString = useMemo(
    () =>
      buildDiscoveryQuery({
        keyword: debouncedKeyword,
        location: locF,
        workType: workTypeF,
        education: eduF,
        sort: sortBy,
        page,
        size: 20,
      }),
    [debouncedKeyword, locF, workTypeF, eduF, sortBy, page]
  );

  useEffect(() => {
    if (!canQueryDiscovery || !session?.id) return undefined;
    const controller = new AbortController();
    const seq = ++reqSeqRef.current;
    let active = true;
    queueMicrotask(() => {
      if (active && seq === reqSeqRef.current) {
        setLoadingDiscovery(true);
        setDiscoveryError(null);
      }
    });
    fetchRecruiterDiscoveryPage(queryString, { signal: controller.signal }).then((res) => {
      if (!active || res?.aborted || seq !== reqSeqRef.current) return;
      if (res?.ok) {
        setPageMeta({
          totalElements: res.totalElements,
          totalPages: res.totalPages,
          size: res.size,
        });
        setDiscoveryError(null);
      } else {
        setDiscoveryError({
          status: res?.status || 500,
          message: res?.error || "Không thể tải danh sách ứng viên khả dụng.",
        });
      }
      setLoadingDiscovery(false);
    });
    return () => {
      active = false;
      controller.abort();
    };
  }, [session?.id, canQueryDiscovery, queryString, reloadTick]);

  const activeJobId = jobId || String(myJobs[0]?.id || "");
  const job = myJobs.find((j) => String(j.id) === activeJobId);

  const locations = useMemo(() => {
    const base = ["Hà Nội", "TP. Hồ Chí Minh", "Đà Nẵng", "Hải Phòng", "Cần Thơ", "Bình Dương"];
    const set = new Set(base);
    for (const c of cands) {
      if (c.desiredLocation) set.add(c.desiredLocation);
    }
    return [...set].sort();
  }, [cands]);

  const list = useMemo(
    () => cands.filter((c) => (profiles[c.id] ? profiles[c.id].consentRecruiterDiscovery : true)),
    [cands, profiles]
  );

  const unlocked = (cid) =>
    invites.some(
      (i) => i.recruiterId === session?.id && i.candidateId === cid && i.status === "ACCEPTED"
    );
  const hasSentInvite = (cid, targetJobId) =>
    invites.some(
      (i) =>
        i.recruiterId === session?.id &&
        i.candidateId === cid &&
        (!targetJobId || String(i.jobId) === String(targetJobId)) &&
        ["SENT", "ACCEPTED"].includes(i.status)
    );

  const myLogs = logs.filter((l) => l.recruiterId === session?.id).slice(0, 6);

  const activeFilters = [
    debouncedKeyword ? { key: "keyword", label: `Từ khóa: "${debouncedKeyword}"`, clear: () => { setKeyword(""); setDebouncedKeyword(""); setPage(0); } } : null,
    workTypeF ? { key: "workType", label: `Hình thức: ${WORK_TYPES[workTypeF] || workTypeF}`, clear: () => { setWorkTypeF(""); setPage(0); } } : null,
    eduF ? { key: "edu", label: `Trình độ: ${EDUCATION[eduF] || eduF}`, clear: () => { setEduF(""); setPage(0); } } : null,
    locF ? { key: "loc", label: `Địa điểm: ${locF}`, clear: () => { setLocF(""); setPage(0); } } : null,
  ].filter(Boolean);

  const clearAllFilters = () => {
    setKeyword("");
    setDebouncedKeyword("");
    setWorkTypeF("");
    setEduF("");
    setLocF("");
    setPage(0);
  };

  if (!verified) {
    return (
      <>
        <PageHeader
          eyebrow="Tìm kiếm ứng viên"
          title="Khám phá ứng viên"
          description="Chủ động tìm kiếm ứng viên đã bật đồng ý khám phá hồ sơ."
        />
        <Card className="mx-auto max-w-xl p-8 text-center">
          <Lock className="mx-auto size-10 text-slate-400" aria-hidden="true" />
          <h2 className="mt-3 text-lg font-semibold text-slate-900">Cần hoàn tất xác minh doanh nghiệp</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Tính năng Khám phá ứng viên chỉ mở cho doanh nghiệp đã được xác minh pháp nhân, nhằm bảo vệ quyền riêng tư của ứng viên.
          </p>
          <Button href="/recruiter/company" className="mt-5">
            Hoàn tất xác minh doanh nghiệp
          </Button>
        </Card>
      </>
    );
  }

  if (quota.discoveryState === "NO_SUBSCRIPTION" || quota.discoveryState === "NOT_INCLUDED") {
    return (
      <>
        <PageHeader
          eyebrow="Tìm kiếm ứng viên"
          title="Khám phá ứng viên"
          description="Chủ động tìm kiếm ứng viên đã bật đồng ý khám phá hồ sơ."
        />
        <PortalEmptyState
          icon={Crown}
          title={
            quota.discoveryState === "NO_SUBSCRIPTION"
              ? "Chưa có gói dịch vụ đang hoạt động"
              : "Gói hiện tại chưa bao gồm quyền Khám phá ứng viên"
          }
          description={
            quota.discoveryState === "NO_SUBSCRIPTION"
              ? "Đăng ký gói doanh nghiệp để mở khóa quyền khám phá hồ sơ ứng viên đã bật đồng ý."
              : `Gói "${quota.planName}" hiện chưa cấp lượt xem hồ sơ ứng viên chủ động (hạn mức: 0 lượt). Nâng cấp gói dịch vụ để sử dụng tính năng này.`
          }
          action={<Button href="/recruiter/subscription">Xem & nâng cấp gói dịch vụ</Button>}
        />
      </>
    );
  }

  const openSummary = async (c) => {
    if (busy) return;
    setBusy(true);
    const result = await viewCandidate(session.id, c.id, "VIEW_SUMMARY");
    if (result.ok) setSummary(result.candidate);
    setBusy(false);
  };

  const openInviteModal = (c) => {
    const defaultJobId = activeJobId || String(myJobs[0]?.id || "");
    const targetJob = myJobs.find((j) => String(j.id) === defaultJobId);
    setInvite(c);
    setInviteJobId(defaultJobId);
    setInviteTab("compose");
    setMsg(
      INVITATION_TEMPLATES[0].build({
        jobTitle: targetJob?.title || "",
        companyName: company?.name || "",
      })
    );
    setErr("");
  };

  const closeInviteModal = () => {
    if (busy) return;
    setInvite(null);
    setErr("");
  };

  const doInvite = async () => {
    const targetJob = myJobs.find((j) => String(j.id) === String(inviteJobId));
    const check = validateInvitationDraft({
      jobId: inviteJobId,
      message: msg,
      alreadyInvited: hasSentInvite(invite.id, inviteJobId),
      companyVerified: verified,
      jobPublished: targetJob?.status === "PUBLISHED",
    });
    if (!check.valid) {
      const firstErr = Object.values(check.errors)[0];
      setErr(firstErr || "Vui lòng kiểm tra lại thông tin lời mời.");
      return;
    }
    setBusy(true);
    setErr("");
    const result = await sendInvitation({
      jobId: Number(inviteJobId),
      recruiterId: session.id,
      candidateId: invite.id,
      message:
        msg.trim() ||
        `Chúng tôi quan tâm đến hồ sơ của bạn cho vị trí ${targetJob?.title || "đang tuyển"}.`,
    });
    setBusy(false);
    if (!result.ok) return setErr(result.error || "Không thể gửi lời mời lúc này.");
    setInvite(null);
    setMsg("");
    setErr("");
  };

  const inviteTargetJob = myJobs.find((j) => String(j.id) === String(inviteJobId));

  return (
    <>
      <PageHeader
        eyebrow="Tìm kiếm ứng viên"
        title="Khám phá ứng viên"
        description="Chỉ hiển thị ứng viên đã bật đồng ý khám phá. Họ tên và liên hệ chỉ mở khóa khi ứng viên chấp nhận lời mời."
        actions={
          <Button variant="secondary" size="sm" href="/recruiter/invitations" icon={Send}>
            Lời mời đã gửi
          </Button>
        }
      />

      {quota.discoveryState === "EXHAUSTED" && (
        <Alert
          tone="warning"
          className="mb-4"
          title="Đã hết lượt xem hồ sơ trong chu kỳ"
          action={<Button size="sm" href="/recruiter/subscription">Nâng cấp gói</Button>}
        >
          Bạn đã sử dụng {quota.discoveryLabel} lượt xem. Bạn vẫn có thể xem lại các hồ sơ đã mở trước đó.
        </Alert>
      )}
      {quota.discoveryState === "LOW" && (
        <Alert
          tone="info"
          className="mb-4"
          title={`Sắp hết lượt xem hồ sơ (còn ${quota.discoveryViewsRemaining} lượt)`}
        >
          Mỗi ứng viên chỉ tính 1 lượt xem duy nhất trong chu kỳ hiện tại.
        </Alert>
      )}

      {myJobs.length === 0 ? (
        <Alert
          tone="warning"
          title="Cần có ít nhất một tin tuyển dụng đang hoạt động"
          action={<Button size="sm" href="/recruiter/jobs/new">Đăng tin mới</Button>}
        >
          Tin tuyển dụng đang hoạt động được dùng để đối chiếu kỹ năng và đính kèm khi gửi lời mời ứng tuyển.
        </Alert>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="min-w-0 space-y-4 lg:col-span-2">
            {/* Search & Filter Bar */}
            <Card className="p-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <PortalSearchInput
                  ariaLabel="Tìm kiếm ứng viên"
                  value={keyword}
                  onChange={setKeyword}
                  placeholder="Tìm vị trí mong muốn, kỹ năng, trường học…"
                />
                <Select
                  aria-label="Tin tuyển dụng tham chiếu"
                  value={activeJobId}
                  onChange={(e) => setJobId(e.target.value)}
                >
                  {myJobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      Tin: {j.title}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Select
                  aria-label="Lọc theo hình thức làm việc"
                  value={workTypeF}
                  onChange={(e) => { setWorkTypeF(e.target.value); setPage(0); }}
                >
                  <option value="">Mọi hình thức</option>
                  {Object.entries(WORK_TYPES).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </Select>
                <Select
                  aria-label="Lọc theo trình độ"
                  value={eduF}
                  onChange={(e) => { setEduF(e.target.value); setPage(0); }}
                >
                  <option value="">Mọi trình độ</option>
                  {["COLLEGE", "BACHELOR", "MASTER"].map((k) => (
                    <option key={k} value={k}>
                      {EDUCATION[k] || k}
                    </option>
                  ))}
                </Select>
                <Select
                  aria-label="Lọc theo địa điểm"
                  value={locF}
                  onChange={(e) => { setLocF(e.target.value); setPage(0); }}
                >
                  <option value="">Mọi địa điểm</option>
                  {locations.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </Select>
                <Select
                  aria-label="Sắp xếp kết quả"
                  value={sortBy}
                  onChange={(e) => { setSortBy(e.target.value); setPage(0); }}
                >
                  {DISCOVERY_SORT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
              </div>

              {activeFilters.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
                  {activeFilters.map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      onClick={f.clear}
                      className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-medium text-sky-900 hover:bg-sky-100"
                    >
                      <span>{f.label}</span>
                      <X className="size-3" aria-hidden="true" />
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="ml-1 text-xs font-semibold text-primary-700 hover:underline"
                  >
                    Xóa tất cả
                  </button>
                </div>
              )}
              <p className="mt-2.5 text-[11px] text-slate-500">
                Tìm kiếm & phân trang trực tiếp trên máy chủ (tối đa 200 ký tự). Bộ lọc theo kỹ năng tạm ẩn cho đến khi Backend 4.7B hỗ trợ đầy đủ.
              </p>
            </Card>

            {discoveryError ? (
              <PortalErrorState
                title={
                  discoveryError.status === 403
                    ? "Không đủ điều kiện truy cập Khám phá ứng viên"
                    : "Không thể tải danh sách ứng viên"
                }
                description={discoveryError.message}
                onRetry={() => setReloadTick((n) => n + 1)}
              />
            ) : loadingDiscovery && list.length === 0 ? (
              <Card className="p-5">
                <PortalSkeleton lines={5} />
              </Card>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600" role="status">
                  <span className="flex items-center gap-2">
                    <Search className="size-4 text-slate-400" aria-hidden="true" />
                    Tìm thấy <strong>{pageMeta.totalElements || list.length}</strong> ứng viên phù hợp (Trang {page + 1}/{Math.max(1, pageMeta.totalPages || 1)})
                  </span>
                  <PortalRefreshingBadge active={loadingDiscovery && list.length > 0} />
                </div>
                {list.length === 0 && (
                  <PortalEmptyState
                    title="Không có ứng viên phù hợp bộ lọc"
                    description="Hãy thử bỏ bớt điều kiện kỹ năng, địa điểm hoặc tìm với từ khóa rộng hơn."
                    action={
                      activeFilters.length > 0 ? (
                        <Button variant="secondary" size="sm" onClick={clearAllFilters}>
                          Xóa toàn bộ bộ lọc
                        </Button>
                      ) : undefined
                    }
                  />
                )}
              </>
            )}

            {list.map((c) => {
              const open = unlocked(c.id);
              const invitedForJob = hasSentInvite(c.id, activeJobId);
              const allSkills = Array.isArray(c.skillIds) ? c.skillIds : [];
              const isExpanded = Boolean(expandedSkills[c.id]);
              const visibleSkills = isExpanded ? allSkills : allSkills.slice(0, MAX_VISIBLE_SKILLS);
              const hiddenCount = Math.max(0, allSkills.length - MAX_VISIBLE_SKILLS);
              const canOpenSummary =
                !busy && ((viewed[session?.id] || []).includes(c.id) || quota.discoveryViewsUsed < (quota.maxDiscoveryViews ?? 0));

              return (
                <Card key={c.id} className="p-5">
                  <div className="flex flex-wrap items-start gap-4">
                    <Avatar name={open ? c.fullName : "?"} size="lg" tone={open ? "primary" : "neutral"} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold text-slate-900">
                          {open ? c.fullName : `Ứng viên ${c.anonCode}`}
                        </h3>
                        {open ? (
                          <Badge tone="success" icon={BadgeCheck}>
                            Đã mở liên hệ
                          </Badge>
                        ) : (
                          <Badge icon={Lock}>Hồ sơ ẩn danh</Badge>
                        )}
                        {invitedForJob && !open && <Badge tone="primary">Đã gửi lời mời</Badge>}
                      </div>
                      <p className="mt-1 text-sm font-medium text-slate-700">
                        {c.desiredPosition || "Ứng viên tìm việc"}
                        {c.desiredWorkType ? ` · ${WORK_TYPES[c.desiredWorkType] || c.desiredWorkType}` : ""}
                      </p>
                      <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                        {(c.university || c.major) && (
                          <span className="inline-flex items-center gap-1">
                            <GraduationCap className="size-3.5" aria-hidden="true" />
                            {[c.university, c.major].filter(Boolean).join(" · ")}
                          </span>
                        )}
                        {c.desiredLocation && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="size-3.5" aria-hidden="true" />
                            {c.desiredLocation}
                          </span>
                        )}
                        {c.experienceMonths != null && (
                          <span className="inline-flex items-center gap-1">
                            <Briefcase className="size-3.5" aria-hidden="true" />
                            {c.experienceMonths} tháng kinh nghiệm
                          </span>
                        )}
                      </p>
                      {c.summary && (
                        <p className="mt-2.5 line-clamp-2 text-sm leading-relaxed text-slate-600">{c.summary}</p>
                      )}
                      {visibleSkills.length > 0 && (
                        <div className="mt-3 flex flex-wrap items-center gap-1.5">
                          {visibleSkills.map((id) => (
                            <SkillChip
                              key={id}
                              name={skillName(id)}
                              kind={job?.skills?.some((s) => s.skillId === id) ? "match" : "neutral"}
                            />
                          ))}
                          {hiddenCount > 0 && !isExpanded && (
                            <button
                              type="button"
                              onClick={() => setExpandedSkills((prev) => ({ ...prev, [c.id]: true }))}
                              className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
                            >
                              +{hiddenCount} kỹ năng
                            </button>
                          )}
                        </div>
                      )}
                      {open && (
                        <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">
                          <span className="inline-flex items-center gap-1.5">
                            <Mail className="size-4" aria-hidden="true" />
                            {c.email || "—"}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <Phone className="size-4" aria-hidden="true" />
                            {c.phone || "—"}
                          </span>
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        icon={Eye}
                        onClick={() => openSummary(c)}
                        disabled={!canOpenSummary}
                      >
                        Xem hồ sơ
                      </Button>
                      {!open && (
                        <Button
                          size="sm"
                          icon={Send}
                          disabled={invitedForJob}
                          onClick={() => openInviteModal(c)}
                        >
                          {invitedForJob ? "Đã mời" : "Mời ứng tuyển"}
                        </Button>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
                {pageMeta.totalPages > 1 && (
                  <PortalPagination
                    className="mt-4"
                    page={page}
                    totalPages={pageMeta.totalPages}
                    onPageChange={setPage}
                  />
                )}
          </div>

          <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
            <Card className="p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">Lượt xem hồ sơ</h3>
                <Badge tone="primary">{quota.planName}</Badge>
              </div>
              <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900">{quota.discoveryLabel}</p>
              {quota.maxDiscoveryViews > 0 && (
                <ProgressBar
                  className="mt-3"
                  value={quota.discoveryViewsUsed}
                  max={quota.maxDiscoveryViews}
                  tone={quota.discoveryViewsUsed >= quota.maxDiscoveryViews ? "danger" : "primary"}
                  label="Lượt xem hồ sơ"
                />
              )}
              <p className="mt-2 text-xs text-slate-500">
                Mỗi ứng viên chỉ tính 1 lượt xem duy nhất trong chu kỳ hiện tại.
              </p>
            </Card>
            <Card>
              <CardHeader title="Nhật ký xem gần đây" action={<History className="size-4 text-slate-400" />} />
              {myLogs.length === 0 ? (
                <p className="px-5 py-4 text-xs text-slate-500">Chưa có lượt xem hồ sơ nào trong phiên này.</p>
              ) : (
                <ul className="divide-y divide-slate-100 text-xs">
                  {myLogs.map((l) => (
                    <li key={l.id} className="px-5 py-2.5">
                      <p className="font-medium text-slate-800">
                        {ACTION_TYPE[l.actionType] || l.actionType} · UV-{l.candidateId}
                      </p>
                      <p className="text-slate-500">
                        {formatDateTime(l.accessedAt)} · IP {l.ipAddress || "—"}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Alert tone="info" title="Bảo vệ quyền riêng tư ứng viên">
              <ShieldCheck className="mr-1 inline size-4" aria-hidden="true" />
              Mọi lượt xem hồ sơ đều được ghi nhật ký. Thông tin liên hệ chỉ hiển thị khi ứng viên chấp nhận lời mời.
            </Alert>
          </div>
        </div>
      )}

      {/* Candidate Discovery Detail Drawer */}
      <PortalDrawer
        open={!!summary}
        onClose={() => setSummary(null)}
        title={`Hồ sơ ẩn danh · ${summary?.anonCode || ""}`}
        description="Thông tin hồ sơ khám phá theo quyền được cấp (khác với hồ sơ ứng tuyển ATS)"
        width="max-w-lg"
        footer={
          summary ? (
            <div className="flex w-full items-center justify-between gap-2">
              <Button variant="secondary" onClick={() => setSummary(null)}>
                Đóng
              </Button>
              {!unlocked(summary.id) && (
                <Button
                  icon={Send}
                  onClick={() => {
                    const target = summary;
                    setSummary(null);
                    openInviteModal(target);
                  }}
                >
                  Mời ứng tuyển
                </Button>
              )}
            </div>
          ) : null
        }
      >
        {summary && (
          <div className="space-y-4 text-sm">
            <dl className="grid gap-3 sm:grid-cols-2">
              {[
                ["Vị trí mong muốn", summary.desiredPosition || "—"],
                ["Hình thức làm việc", WORK_TYPES[summary.desiredWorkType] || "—"],
                ["Địa điểm", summary.desiredLocation || "—"],
                ["Kinh nghiệm", summary.experienceMonths != null ? `${summary.experienceMonths} tháng` : "—"],
                ["Trường học", summary.university || "—"],
                ["Chuyên ngành", summary.major || "—"],
                ["Trình độ", EDUCATION[summary.educationLevel] || "—"],
                ["Dự án", summary.projectCount ?? "—"],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-slate-50 p-3">
                  <dt className="text-xs text-slate-500">{k}</dt>
                  <dd className="mt-0.5 font-medium text-slate-800">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
              <p className="text-xs font-semibold text-slate-500">Họ tên · Email · Số điện thoại</p>
              <p className="mt-1 flex items-center gap-2 text-xs text-slate-600">
                <Lock className="size-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                Thông tin liên hệ được bảo mật và chỉ mở khóa sau khi ứng viên chấp nhận lời mời.
              </p>
            </div>
          </div>
        )}
      </PortalDrawer>

      {/* Talent Outreach Invitation Compose Modal with Vietnamese Templates & Preview */}
      <Modal
        open={!!invite}
        onClose={closeInviteModal}
        title={`Gửi lời mời ứng tuyển · ${invite?.anonCode || ""}`}
        description={company?.name || "Doanh nghiệp tuyển dụng"}
        footer={
          <>
            <Button variant="secondary" onClick={closeInviteModal} disabled={busy}>
              Hủy
            </Button>
            <Button icon={Send} onClick={doInvite} disabled={busy}>
              {busy ? "Đang gửi…" : "Gửi lời mời"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {err && <Alert tone="danger">{err}</Alert>}

          <Select
            label="Chọn vị trí tuyển dụng"
            value={inviteJobId}
            onChange={(e) => {
              setInviteJobId(e.target.value);
              setErr("");
            }}
          >
            {myJobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.title}
              </option>
            ))}
          </Select>

          <div>
            <p className="mb-1.5 text-xs font-semibold text-slate-600">Mẫu lời mời nhanh (có thể chỉnh sửa)</p>
            <div className="flex flex-wrap gap-1.5">
              {INVITATION_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.key}
                  type="button"
                  onClick={() => {
                    setMsg(
                      tpl.build({
                        jobTitle: inviteTargetJob?.title || "",
                        companyName: company?.name || "",
                      })
                    );
                    setInviteTab("compose");
                    setErr("");
                  }}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-primary-300 hover:bg-primary-50/60"
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setInviteTab("compose")}
                className={`rounded-md px-3 py-1 ${inviteTab === "compose" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"}`}
              >
                Soạn nội dung
              </button>
              <button
                type="button"
                onClick={() => setInviteTab("preview")}
                className={`rounded-md px-3 py-1 ${inviteTab === "preview" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"}`}
              >
                Xem trước
              </button>
            </div>
            <span className={`text-xs tabular-nums ${msg.length > INVITATION_MAX_LENGTH ? "font-semibold text-danger-600" : "text-slate-500"}`}>
              {msg.length} / {INVITATION_MAX_LENGTH}
            </span>
          </div>

          {inviteTab === "compose" ? (
            <Textarea
              label="Nội dung lời mời"
              rows={5}
              value={msg}
              onChange={(e) => {
                setMsg(e.target.value);
                setErr("");
              }}
              placeholder={`Chúng tôi quan tâm đến hồ sơ của bạn cho vị trí ${inviteTargetJob?.title || ""}.`}
            />
          ) : (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Xem trước lời mời gửi tới {invite?.anonCode}
              </p>
              <p className="mt-1 font-semibold text-slate-900">
                Vị trí: {inviteTargetJob?.title || "—"} · {company?.name || "Doanh nghiệp"}
              </p>
              <p className="mt-2 whitespace-pre-line leading-relaxed text-slate-700">
                {msg.trim() || "(Chưa nhập nội dung lời mời)"}
              </p>
            </div>
          )}

          <p className="text-xs text-slate-500">
            Ứng viên sẽ nhận được lời mời và tự quyết định có chia sẻ thông tin liên hệ hay không. Lời mời ứng tuyển tách biệt với Lịch phỏng vấn và Thư mời nhận việc (Offer).
          </p>
        </div>
      </Modal>
    </>
  );
}
