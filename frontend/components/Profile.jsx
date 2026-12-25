"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  BriefcaseBusiness,
  Camera,
  Check,
  CheckCircle2,
  Edit3,
  GraduationCap,
  KeyRound,
  Loader2,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserRound,
  Wallet,
} from "lucide-react";
import { apiRequest, deleteAccountAvatar, uploadAccountAvatar } from "@/lib/apiClient";
import {
  buildPhotoUploadFormData,
  formatPhotoUploadError,
  isPersistableAvatarUrl,
} from "@/lib/cv-photo-studio";
import {
  computeProfileCompletion,
  saveCandidateProfileSafely,
  validateCandidateProfile,
} from "@/lib/candidate-workspace";
import { EDUCATION, formatDateTime, formatVND, initials, ROLE_LABEL, WORK_TYPES } from "@/lib/format";
import { patchSessionUser, setState, toast, useStore } from "@/lib/store";
import PasswordOtpForm from "@/components/PasswordOtpForm";
import ProfileV2Sections, { ProfileV2CompletionCard } from "./profile/ProfileV2Sections";
import CandidatePage, { CandidateState } from "./CandidatePage";

const CvPhotoStudioModal = dynamic(() => import("./cv-builder/CvPhotoStudioModal"), { ssr: false });

export default function Profile() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlTab = searchParams.get("tab");
  const ready = useStore((state) => state.ready);
  const session = useStore((state) => state.session);
  const isCandidate = session?.role === "CANDIDATE";
  const currentNav =
    urlTab === "privacy" ? "/profile?tab=privacy" : urlTab === "account" ? "/profile?tab=account" : "/profile";

  if (!ready) {
    return (
      <CandidatePage title="Hồ sơ cá nhân" current="/profile" navigation={false}>
        <ProfileSkeleton />
      </CandidatePage>
    );
  }

  if (!session) {
    return (
      <CandidatePage title="Hồ sơ cá nhân" current="/profile" navigation={false}>
        <CandidateState
          icon={UserRound}
          title="Quản lý hồ sơ nghề nghiệp của bạn"
          detail="Đăng nhập để cập nhật thông tin cá nhân, mục tiêu nghề nghiệp, học vấn và quyền riêng tư."
          href="/login?next=/profile"
          action="Đăng nhập"
        />
      </CandidatePage>
    );
  }

  if (!isCandidate) {
    return (
      <main id="main" className="min-h-[calc(100vh-4rem)] bg-[#F8FAFC] py-8">
        <div className="mx-auto max-w-4xl space-y-6 px-4 sm:px-6">
          <h1 className="text-2xl font-extrabold tracking-tight text-[#12263F]">Hồ sơ cá nhân</h1>
          <AccountSection key={`account:${session.id}`} session={session} />
          <SecuritySection session={session} onPasswordChanged={() => router.replace("/login?password=changed")} />
        </div>
      </main>
    );
  }

  return (
    <CandidatePage
      title={urlTab === "privacy" ? "Quyền riêng tư" : urlTab === "account" ? "Tài khoản & bảo mật" : "Hồ sơ của tôi"}
      current={currentNav}
      description="Quản lý hồ sơ nghề nghiệp, quyền riêng tư và bảo mật tài khoản."
      navigation
      actions={
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center">
          <Link
            href="/cv-templates/builder?source=profile"
            prefetch={false}
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full bg-[#329DD2] px-3.5 py-2 text-xs font-bold text-white shadow-2xs transition-colors hover:bg-[#2388BC] sm:px-4"
          >
            <Sparkles size={14} aria-hidden="true" />
            <span className="sm:hidden">Tạo CV</span>
            <span className="hidden sm:inline">Tạo CV từ hồ sơ</span>
          </Link>
          <Link
            href="/my-jobs"
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-[#12263F] shadow-2xs transition-colors hover:bg-slate-50 sm:px-4"
          >
            <BriefcaseBusiness size={14} aria-hidden="true" />
            <span className="sm:hidden">CV &amp; Đơn</span>
            <span className="hidden sm:inline">Quản lý CV &amp; đơn</span>
          </Link>
        </div>
      }
    >
      <CandidateProfileWorkspace
        key={`workspace:${session.id}`}
        session={session}
        initialTab={urlTab}
        onPasswordChanged={() => router.replace("/login?password=changed")}
      />
    </CandidatePage>
  );
}

function CandidateProfileWorkspace({ session, initialTab, onPasswordChanged }) {
  const router = useRouter();
  const { accessToken } = session;
  const [account, setAccount] = useState(null);
  const [candidate, setCandidate] = useState(null);
  const [profileV2, setProfileV2] = useState(null);
  const [v2Completion, setV2Completion] = useState(null);
  const [v2Available, setV2Available] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [activeEditSection, setActiveEditSection] = useState(null);
  const [avatarStudioOpen, setAvatarStudioOpen] = useState(false); // "account" | "career" | null
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [tabOverride, setTabOverride] = useState({ initial: initialTab, value: null });
  const resolvedInitialTab =
    initialTab === "privacy" || initialTab === "account"
      ? initialTab
      : typeof window !== "undefined" && window.location.hash.replace(/^#/, "") === "privacy"
        ? "privacy"
        : typeof window !== "undefined" &&
            ["account", "security", "profile-account"].includes(window.location.hash.replace(/^#/, ""))
          ? "account"
          : "career";
  const workspaceTab = tabOverride.initial === initialTab && tabOverride.value ? tabOverride.value : resolvedInitialTab;
  const setWorkspaceTab = useCallback(
    (next) => {
      setTabOverride({ initial: initialTab, value: next });
    },
    [initialTab]
  );

  useEffect(() => {
    const syncHash = () => {
      const h = window.location.hash.replace(/^#/, "");
      if (h === "privacy") setWorkspaceTab("privacy");
      else if (h === "account" || h === "security" || h === "profile-account") setWorkspaceTab("account");
    };
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, [setWorkspaceTab]);

  const tokenRef = useRef(accessToken);
  useEffect(() => {
    tokenRef.current = accessToken;
  }, [accessToken]);

  const reloadProfileV2 = useCallback(async (signal) => {
    try {
      // Optional V2 endpoints: set _retried: true so a 401 on an older auth-user-service
      // never triggers a refresh-token storm when /api/candidates/me already succeeded.
      const v2Opts = { session: { accessToken: tokenRef.current }, signal, _retried: true };
      const [v2, comp] = await Promise.all([
        apiRequest("/api/candidates/me/profile-v2", v2Opts),
        apiRequest("/api/candidates/me/profile-v2/completion", v2Opts).catch(() => null),
      ]);
      if (signal?.aborted) return;
      setProfileV2(v2);
      setV2Completion(comp);
      setV2Available(true);
    } catch {
      if (!signal?.aborted) setV2Available(false);
    }
  }, []);

  const reloadAll = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const opts = { session: { accessToken: tokenRef.current } };
      const [acc, cand] = await Promise.all([
        apiRequest("/api/users/me", opts),
        apiRequest("/api/candidates/me", opts),
      ]);
      setAccount(acc);
      setCandidate(cand);
      await reloadProfileV2();
    } catch (err) {
      setLoadError(err.message || "Không thể tải thông tin hồ sơ.");
    } finally {
      setLoading(false);
    }
  }, [reloadProfileV2]);

  useEffect(() => {
    const controller = new AbortController();
    const opts = { session: { accessToken: tokenRef.current }, signal: controller.signal };
    const v2Opts = { ...opts, _retried: true };
    Promise.all([
      apiRequest("/api/users/me", opts),
      apiRequest("/api/candidates/me", opts),
      apiRequest("/api/candidates/me/profile-v2", v2Opts).catch(() => null),
      apiRequest("/api/candidates/me/profile-v2/completion", v2Opts).catch(() => null),
    ])
      .then(([acc, cand, v2, comp]) => {
        if (controller.signal.aborted) return;
        setAccount(acc);
        setCandidate(cand);
        setLoadError("");
        patchSessionUser({
          ...(acc?.fullName ? { fullName: acc.fullName } : {}),
          avatarUrl: acc?.avatarUrl || "",
        });
        if (v2) {
          setProfileV2(v2);
          setV2Completion(comp);
          setV2Available(true);
        } else {
          setV2Available(false);
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setLoadError(err.message || "Không thể tải thông tin hồ sơ.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [session.id]);

  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasUnsavedChanges]);

  const completion = useMemo(() => computeProfileCompletion(account, candidate), [account, candidate]);

  const jumpToSection = (section) => {
    if (section === "account") {
      setWorkspaceTab("account");
      setActiveEditSection("account");
      requestAnimationFrame(() => {
        document.getElementById("profile-account")?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      return;
    }
    if (section === "privacy") {
      setWorkspaceTab("privacy");
      return;
    }
    setWorkspaceTab("career");
    const targetId = section === "career" ? "profile-career" : section;
    if (section === "career" || section === "profile-career") setActiveEditSection("career");
    requestAnimationFrame(() => {
      document.getElementById(targetId)?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  if (loading) return <ProfileSkeleton />;

  if (loadError) {
    return (
      <section role="alert" className="rounded-2xl border border-red-200 bg-white p-6 shadow-xs">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 size-5 shrink-0 text-red-600" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold text-[#12263F]">Không thể tải hồ sơ cá nhân</h2>
            <p className="mt-1 text-sm text-slate-600">{loadError}</p>
            <button
              type="button"
              onClick={() => reloadAll()}
              className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#329DD2] px-4 py-2 text-xs font-bold text-white hover:bg-[#2388BC] cursor-pointer"
            >
              <RefreshCw size={14} aria-hidden="true" />
              Thử lại
            </button>
          </div>
        </div>
      </section>
    );
  }

  const displayName = account?.fullName || session.fullName || "Ứng viên";
  const salarySummary =
    candidate?.expectedSalaryMin || candidate?.expectedSalaryMax
      ? `${candidate.expectedSalaryMin ? formatVND(candidate.expectedSalaryMin) : "Từ 0đ"} – ${candidate.expectedSalaryMax ? formatVND(candidate.expectedSalaryMax) : "Thỏa thuận"}`
      : null;

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* 1. Refined Editorial Profile Header — no empty tall gradient slab, clear visual hierarchy */}
      <section className="tvn-fade-up overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
        <div
          className="h-1.5 w-full"
          style={{ background: "linear-gradient(90deg, #12263F 0%, #2388BC 58%, #329DD2 100%)" }}
          aria-hidden="true"
        />
        <div className="p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-4">
              <button
                type="button"
                onClick={() => setAvatarStudioOpen(true)}
                aria-label="Chỉnh sửa ảnh đại diện tài khoản"
                title="Nhấn để tải hoặc chỉnh sửa ảnh đại diện"
                className="group relative shrink-0 rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#329DD2] cursor-pointer"
              >
                {account?.avatarUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={account.avatarUrl}
                    alt={displayName}
                    className="size-16 rounded-2xl border border-slate-200 bg-slate-100 object-cover shadow-2xs sm:size-20"
                  />
                ) : (
                  <div className="flex size-16 items-center justify-center rounded-2xl bg-[#12263F] text-xl font-extrabold text-white shadow-2xs sm:size-20 sm:text-2xl">
                    {initials(displayName)}
                  </div>
                )}
                <span className="absolute -bottom-1 -right-1 flex size-7 items-center justify-center rounded-full border-2 border-white bg-[#329DD2] text-white shadow-xs transition-transform group-hover:scale-105">
                  <Camera size={13} aria-hidden="true" />
                </span>
              </button>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-extrabold tracking-tight text-[#12263F] sm:text-2xl [overflow-wrap:anywhere]">
                    {displayName}
                  </h2>
                  {candidate?.openToWork && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                      <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                      Đang tìm việc
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-sm font-semibold text-slate-700 [overflow-wrap:anywhere]">
                  {candidate?.desiredPosition || "Chưa cập nhật vị trí mong muốn"}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600">
                  <span className="inline-flex min-w-0 items-center gap-1.5 [overflow-wrap:anywhere]">
                    <Mail size={13} className="shrink-0 text-slate-400" aria-hidden="true" />
                    {account?.email || session.email}
                  </span>
                  {account?.phone && (
                    <span className="inline-flex items-center gap-1.5">
                      <Phone size={13} className="shrink-0 text-slate-400" aria-hidden="true" />
                      {account.phone}
                    </span>
                  )}
                  {candidate?.desiredLocation && (
                    <span className="inline-flex items-center gap-1.5 [overflow-wrap:anywhere]">
                      <MapPin size={13} className="shrink-0 text-slate-400" aria-hidden="true" />
                      {candidate.desiredLocation}
                    </span>
                  )}
                  {candidate?.desiredWorkType && (
                    <span className="inline-flex items-center gap-1.5">
                      <BriefcaseBusiness size={13} className="shrink-0 text-slate-400" aria-hidden="true" />
                      {WORK_TYPES[candidate.desiredWorkType] || candidate.desiredWorkType}
                    </span>
                  )}
                  {salarySummary && (
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#12263F]">
                      <Wallet size={13} className="shrink-0 text-[#329DD2]" aria-hidden="true" />
                      {salarySummary}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2 sm:self-start">
              <button
                type="button"
                onClick={() => jumpToSection("career")}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-bold text-[#12263F] transition-colors hover:bg-slate-50 cursor-pointer"
              >
                <Edit3 size={13} aria-hidden="true" />
                Chỉnh sửa hồ sơ
              </button>
            </div>
          </div>
        </div>

        {/* Clean 3-Tab Information Architecture Bar — fits all 3 tabs on 1 row on mobile */}
        <div
          role="tablist"
          aria-label="Phân mục quản lý hồ sơ"
          className="grid grid-cols-3 border-t border-slate-100 bg-slate-50/70 sm:flex sm:items-center sm:gap-1 sm:px-6"
        >
          {[
            { id: "career", label: "Hồ sơ nghề nghiệp", mobileLabel: "Hồ sơ", icon: BriefcaseBusiness },
            { id: "privacy", label: "Quyền riêng tư", mobileLabel: "Riêng tư", icon: ShieldCheck },
            { id: "account", label: "Tài khoản & bảo mật", mobileLabel: "Tài khoản", icon: KeyRound },
          ].map((tab) => {
            const TabIcon = tab.icon;
            const active = workspaceTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setWorkspaceTab(tab.id);
                  const nextUrl = tab.id === "career" ? "/profile" : `/profile?tab=${tab.id}`;
                  router.replace(nextUrl, { scroll: false });
                }}
                className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap border-b-2 px-2 text-xs font-bold transition-colors cursor-pointer sm:justify-start sm:px-3.5 sm:text-sm ${
                  active
                    ? "border-[#329DD2] text-[#12263F]"
                    : "border-transparent text-slate-600 hover:text-[#12263F]"
                }`}
              >
                <TabIcon size={15} className={active ? "text-[#329DD2]" : "text-slate-500"} aria-hidden="true" />
                <span className="sm:hidden">{tab.mobileLabel}</span>
                <span className="hidden sm:inline">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* TAB 1: CAREER PROFILE — Full readable width, zero empty right column */}
      {workspaceTab === "career" && (
        <div className="space-y-5 sm:space-y-6">
          {/* Profile Completion Widget (auto-collapses at 100%, expandable) */}
          <ProfileV2CompletionCard
            completion={v2Completion}
            fallbackCompletion={completion}
            onJumpAnchor={(anchorId) => {
              if (anchorId === "profile-account") {
                jumpToSection("account");
              } else {
                jumpToSection(anchorId);
              }
            }}
          />

          {/* Compact Quick Section Jump Bar */}
          <nav
            aria-label="Đi nhanh tới mục hồ sơ"
            className="tvn-no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5 text-xs"
          >
            {[
              { id: "profile-career", label: "Mục tiêu" },
              { id: "profile-skills", label: "Kỹ năng" },
              { id: "profile-links", label: "Liên kết" },
              { id: "profile-experience", label: "Kinh nghiệm" },
              { id: "profile-education", label: "Học vấn" },
              { id: "profile-projects", label: "Dự án" },
              { id: "profile-certifications", label: "Chứng chỉ & Ngoại ngữ" },
            ].map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                className="shrink-0 whitespace-nowrap rounded-full border border-slate-200/90 bg-white px-3 py-1.5 font-semibold text-slate-600 transition-colors hover:border-[#329DD2]/50 hover:text-[#1A73A8]"
              >
                {s.label}
              </a>
            ))}
          </nav>

          {/* Career Goals, Education Summary & Bio (PUT /api/candidates/me) */}
          <CareerEducationSection
            session={session}
            profile={candidate}
            editing={activeEditSection === "career"}
            onEditChange={(open) => setActiveEditSection(open ? "career" : null)}
            onDirtyChange={setHasUnsavedChanges}
            onSaved={(updated) => {
              setCandidate(updated);
              setActiveEditSection(null);
              setHasUnsavedChanges(false);
              void reloadProfileV2();
            }}
          />

          {/* Profile V2 Structured Career Workspace */}
          <ProfileV2Sections
            accessToken={accessToken}
            candidate={candidate}
            profileV2={profileV2}
            v2Available={v2Available}
            onDirtyChange={setHasUnsavedChanges}
            onProfileV2Changed={() => reloadProfileV2()}
            onCandidateUpdated={(updated) => {
              setCandidate(updated);
              void reloadProfileV2();
            }}
          />
        </div>
      )}

      {/* TAB 2: PRIVACY CENTER */}
      {workspaceTab === "privacy" && (
        <div className="max-w-3xl">
          <PrivacySection
            session={session}
            candidate={candidate}
            onUpdated={(consents) =>
              setCandidate((prev) => (prev ? { ...prev, ...consents } : prev))
            }
          />
        </div>
      )}

      {/* TAB 3: ACCOUNT & SECURITY — cleanly separated from Career Skills */}
      {workspaceTab === "account" && (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <AccountSection
              session={session}
              initialProfile={account}
              editing={activeEditSection === "account"}
              onEditChange={(open) => setActiveEditSection(open ? "account" : null)}
              onDirtyChange={setHasUnsavedChanges}
              onSaved={(updated) => {
                setAccount(updated);
                setActiveEditSection(null);
                setHasUnsavedChanges(false);
              }}
            />
          </div>
          <div className="lg:col-span-5">
            <SecuritySection session={session} onPasswordChanged={onPasswordChanged} />
          </div>
        </div>
      )}
      {avatarStudioOpen && (
        <CvPhotoStudioModal
          open={avatarStudioOpen}
          mode="avatar"
          onClose={() => setAvatarStudioOpen(false)}
          currentAvatarUrl={account?.avatarUrl || ""}
          initialFrameShape="circle"
          initialFrameBorder="thin"
          candidateName={displayName}
          candidateTitle={candidate?.desiredPosition || account?.email || ""}
          onApply={async ({ blob, mime, sizeKB }) => {
            try {
              const formData = buildPhotoUploadFormData(blob, mime, "avatar");
              const updated = await uploadAccountAvatar(formData, { accessToken: tokenRef.current });
              setAccount(updated);
              patchSessionUser({
                fullName: updated?.fullName || session.fullName,
                avatarUrl: updated?.avatarUrl || "",
              });
              toast("Đã cập nhật ảnh đại diện.", "success");
              return true;
            } catch (err) {
              throw new Error(formatPhotoUploadError(err));
            }
          }}
          onRemovePhoto={async () => {
            try {
              const updated = await deleteAccountAvatar({ accessToken: tokenRef.current });
              setAccount(updated);
              patchSessionUser({ avatarUrl: "" });
              toast("Đã xóa ảnh đại diện tài khoản.", "info");
              return true;
            } catch (err) {
              throw new Error(formatPhotoUploadError(err));
            }
          }}
        />
      )}
    </div>
  );
}

function AccountSection({
  session,
  initialProfile = null,
  editing: controlledEditing,
  onEditChange,
  onDirtyChange,
  onSaved,
}) {
  const { accessToken } = session;
  const [profile, setProfile] = useState(initialProfile);
  const [internalEditing, setInternalEditing] = useState(!initialProfile);
  const editing = controlledEditing !== undefined ? controlledEditing : internalEditing;
  const setEditing = (val) => {
    if (onEditChange) onEditChange(val);
    else setInternalEditing(val);
  };

  const [fullName, setFullName] = useState(initialProfile?.fullName || "");
  const [phone, setPhone] = useState(initialProfile?.phone || "");
  const [avatarUrl, setAvatarUrl] = useState(initialProfile?.avatarUrl || "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (initialProfile) return;
    const controller = new AbortController();
    apiRequest("/api/users/me", { session: { accessToken }, signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted) return;
        setProfile(res);
        setFullName(res.fullName || "");
        setPhone(res.phone || "");
        setAvatarUrl(res.avatarUrl || "");
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message);
      });
    return () => controller.abort();
  }, [accessToken, initialProfile]);

  const isDirty =
    profile &&
    (fullName !== (profile.fullName || "") ||
      phone !== (profile.phone || "") ||
      avatarUrl !== (profile.avatarUrl || ""));

  useEffect(() => {
    if (editing && onDirtyChange) onDirtyChange(Boolean(isDirty));
  }, [editing, isDirty, onDirtyChange]);

  const resetForm = () => {
    setFullName(profile?.fullName || "");
    setPhone(profile?.phone || "");
    setAvatarUrl(profile?.avatarUrl || "");
    setError("");
    onDirtyChange?.(false);
    setEditing(false);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (!fullName.trim()) {
      setError("Vui lòng nhập họ và tên.");
      return;
    }
    if (avatarUrl.trim() && !isPersistableAvatarUrl(avatarUrl.trim())) {
      setError("Liên kết ảnh đại diện không hợp lệ.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const updated = await apiRequest("/api/users/me", {
        session,
        method: "PATCH",
        body: {
          fullName: fullName.trim(),
          phone: phone.trim() || null,
          avatarUrl: avatarUrl.trim() || null,
        },
      });
      setProfile(updated);
      setState((state) =>
        state.session?.id === updated.id
          ? { session: { ...state.session, fullName: updated.fullName } }
          : {}
      );
      toast("Đã lưu thông tin tài khoản.", "success");
      if (onSaved) onSaved(updated);
      else setEditing(false);
    } catch (err) {
      setError(err.message || "Không thể lưu thông tin tài khoản.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      id="profile-account"
      className="scroll-mt-24 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2.5">
          <UserRound size={18} className="text-[#329DD2]" aria-hidden="true" />
          <h2 className="text-base font-extrabold text-[#12263F]">Thông tin tài khoản</h2>
        </div>
        {profile && !editing && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-slate-200 px-3.5 py-1.5 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer"
          >
            <Edit3 size={13} aria-hidden="true" />
            Chỉnh sửa
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
          {error}
        </p>
      )}

      {!profile ? (
        <div className="mt-4 space-y-2">
          <div className="h-4 w-48 animate-pulse rounded bg-slate-100" />
          <div className="h-4 w-64 animate-pulse rounded bg-slate-100" />
        </div>
      ) : !editing ? (
        <dl className="mt-4 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
          <div className="min-w-0">
            <dt className="text-xs font-semibold text-slate-400">Họ và tên</dt>
            <dd className="mt-1 font-semibold text-[#12263F] [overflow-wrap:anywhere]">{profile.fullName || "—"}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs font-semibold text-slate-400">Email đăng nhập</dt>
            <dd className="mt-1 font-semibold text-[#12263F] [overflow-wrap:anywhere]">{profile.email}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs font-semibold text-slate-400">Số điện thoại</dt>
            <dd className="mt-1 font-medium text-slate-700">{profile.phone || "Chưa cập nhật"}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs font-semibold text-slate-400">Ảnh đại diện</dt>
            <dd className="mt-1 truncate text-slate-600">{profile.avatarUrl ? "Đã liên kết ảnh đại diện" : "Dùng chữ cái viết tắt"}</dd>
          </div>
        </dl>
      ) : (
        <form onSubmit={handleSave} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="grid gap-1.5 text-xs font-bold text-slate-700">
              <span>Họ và tên <span className="text-red-500">*</span></span>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                maxLength={120}
                autoComplete="name"
                required
                className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-900 outline-none transition-[border-color,box-shadow] focus:border-[#329DD2] focus:ring-2 focus:ring-[#329DD2]/20"
              />
            </label>
            <label className="grid gap-1.5 text-xs font-bold text-slate-700">
              <span>Số điện thoại</span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                maxLength={20}
                autoComplete="tel"
                placeholder="VD: 0912345678"
                className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-900 outline-none transition-[border-color,box-shadow] focus:border-[#329DD2] focus:ring-2 focus:ring-[#329DD2]/20"
              />
            </label>
            <label className="grid gap-1.5 text-xs font-bold text-slate-700 sm:col-span-2">
              <span>Liên kết ảnh đại diện (URL)</span>
              <input
                type="url"
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                maxLength={500}
                placeholder="https://example.com/avatar.jpg"
                className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-900 outline-none transition-[border-color,box-shadow] focus:border-[#329DD2] focus:ring-2 focus:ring-[#329DD2]/20"
              />
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
            {isDirty && (
              <span className="mr-auto text-xs font-medium text-amber-700">Có thay đổi chưa lưu</span>
            )}
            <button
              type="button"
              onClick={resetForm}
              disabled={busy}
              className="inline-flex min-h-[40px] items-center rounded-full border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#329DD2] px-5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#2388BC] disabled:opacity-60 cursor-pointer"
            >
              {busy && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
              {busy ? "Đang lưu…" : "Lưu thông tin"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

function CareerEducationSection({ session, profile, editing, onEditChange, onDirtyChange, onSaved }) {
  const [form, setForm] = useState(() => ({
    desiredPosition: profile?.desiredPosition || "",
    desiredLocation: profile?.desiredLocation || "",
    desiredWorkType: profile?.desiredWorkType || "",
    expectedSalaryMin: profile?.expectedSalaryMin ?? "",
    expectedSalaryMax: profile?.expectedSalaryMax ?? "",
    university: profile?.university || "",
    major: profile?.major || "",
    educationLevel: profile?.educationLevel || "",
    graduationYear: profile?.graduationYear ?? "",
    bio: profile?.bio || "",
  }));
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [conflictState, setConflictState] = useState(null);
  const [busy, setBusy] = useState(false);

  const isDirty = useMemo(() => {
    if (!profile) return false;
    return (
      form.desiredPosition !== (profile.desiredPosition || "") ||
      form.desiredLocation !== (profile.desiredLocation || "") ||
      form.desiredWorkType !== (profile.desiredWorkType || "") ||
      String(form.expectedSalaryMin) !== String(profile.expectedSalaryMin ?? "") ||
      String(form.expectedSalaryMax) !== String(profile.expectedSalaryMax ?? "") ||
      form.university !== (profile.university || "") ||
      form.major !== (profile.major || "") ||
      form.educationLevel !== (profile.educationLevel || "") ||
      String(form.graduationYear) !== String(profile.graduationYear ?? "") ||
      form.bio !== (profile.bio || "")
    );
  }, [form, profile]);

  useEffect(() => {
    if (editing && onDirtyChange) onDirtyChange(isDirty);
  }, [editing, isDirty, onDirtyChange]);

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleCancel = () => {
    if (profile) {
      setForm({
        desiredPosition: profile.desiredPosition || "",
        desiredLocation: profile.desiredLocation || "",
        desiredWorkType: profile.desiredWorkType || "",
        expectedSalaryMin: profile.expectedSalaryMin ?? "",
        expectedSalaryMax: profile.expectedSalaryMax ?? "",
        university: profile.university || "",
        major: profile.major || "",
        educationLevel: profile.educationLevel || "",
        graduationYear: profile.graduationYear ?? "",
        bio: profile.bio || "",
      });
    }
    setFieldErrors({});
    setSubmitError("");
    onDirtyChange?.(false);
    onEditChange(false);
  };

  const handleSave = async (e, forceOverwrite = false) => {
    if (e?.preventDefault) e.preventDefault();
    if (busy) return;
    const errors = validateCandidateProfile(form);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setSubmitError("Vui lòng kiểm tra lại các trường được đánh dấu lỗi.");
      return;
    }

    setBusy(true);
    setSubmitError("");
    setConflictState(null);
    setFieldErrors({});
    try {
      const result = await saveCandidateProfileSafely({
        apiRequest,
        session,
        loadedProfile: profile,
        patch: form,
        forceOverwrite,
      });
      if (!result.ok && result.conflict) {
        setConflictState({
          latestServer: result.latestServer,
          conflictingFields: result.conflictingFields,
          message: result.error,
        });
        return;
      }
      toast("Đã cập nhật hồ sơ nghề nghiệp.", "success");
      onSaved(result.data);
    } catch (err) {
      setSubmitError(err.message || "Không thể cập nhật hồ sơ nghề nghiệp.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      id="profile-career"
      className="scroll-mt-24 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2.5">
          <GraduationCap size={18} className="text-[#329DD2]" aria-hidden="true" />
          <div>
            <h2 className="text-base font-extrabold text-[#12263F]">Mục tiêu nghề nghiệp & Học vấn</h2>
            <p className="text-xs text-slate-500">Thông tin giúp nhà tuyển dụng hiểu rõ định hướng và nền tảng của bạn.</p>
          </div>
        </div>
        {!editing && (
          <button
            type="button"
            onClick={() => onEditChange(true)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-slate-200 px-3.5 py-1.5 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer"
          >
            <Edit3 size={13} aria-hidden="true" />
            Chỉnh sửa
          </button>
        )}
      </div>

      {submitError && (
        <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
          {submitError}
        </p>
      )}

      {conflictState && (
        <div role="alert" className="mt-4 space-y-2.5 rounded-xl border border-amber-300 bg-amber-50/90 p-3.5 text-xs text-amber-950">
          <p className="font-bold">Phát hiện thay đổi từ cửa sổ khác</p>
          <p className="leading-relaxed text-amber-900">{conflictState.message}</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                if (conflictState.latestServer) {
                  onSaved(conflictState.latestServer);
                }
                setConflictState(null);
              }}
              className="rounded-lg bg-[#329DD2] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#2388BC] cursor-pointer"
            >
              Tải bản mới nhất
            </button>
            <button
              type="button"
              onClick={() => handleSave(null, true)}
              disabled={busy}
              className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100/60 cursor-pointer"
            >
              Giữ nội dung của tôi và lưu đè
            </button>
          </div>
        </div>
      )}

      {!editing ? (
        <div className="mt-5 space-y-5 text-sm">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Giới thiệu bản thân</h3>
            <p className="mt-1.5 whitespace-pre-line leading-relaxed text-slate-700 [overflow-wrap:anywhere]">
              {profile?.bio || "Chưa có phần giới thiệu. Thêm 2–3 dòng tóm tắt thế mạnh và mục tiêu nghề nghiệp của bạn."}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
            <InfoItem label="Vị trí mong muốn" value={profile?.desiredPosition} />
            <InfoItem label="Địa điểm làm việc" value={profile?.desiredLocation} />
            <InfoItem label="Hình thức làm việc" value={profile?.desiredWorkType ? WORK_TYPES[profile.desiredWorkType] : null} />
            <InfoItem
              label="Mức lương kỳ vọng"
              value={
                profile?.expectedSalaryMin || profile?.expectedSalaryMax
                  ? `${profile.expectedSalaryMin ? formatVND(profile.expectedSalaryMin) : "0đ"} – ${profile.expectedSalaryMax ? formatVND(profile.expectedSalaryMax) : "Thỏa thuận"}`
                  : null
              }
            />
          </div>

          <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
            <InfoItem label="Trường học / Cơ sở đào tạo" value={profile?.university} />
            <InfoItem label="Chuyên ngành" value={profile?.major} />
            <InfoItem label="Trình độ học vấn" value={profile?.educationLevel ? EDUCATION[profile.educationLevel] : null} />
            <InfoItem label="Năm tốt nghiệp" value={profile?.graduationYear ? String(profile.graduationYear) : null} />
          </div>
        </div>
      ) : (
        <form onSubmit={handleSave} className="mt-5 space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FieldInput
              label="Vị trí mong muốn"
              value={form.desiredPosition}
              onChange={(v) => setField("desiredPosition", v)}
              maxLength={150}
              placeholder="VD: Frontend Developer, Chuyên viên Marketing"
              error={fieldErrors.desiredPosition}
            />
            <FieldInput
              label="Địa điểm làm việc mong muốn"
              value={form.desiredLocation}
              onChange={(v) => setField("desiredLocation", v)}
              maxLength={100}
              placeholder="VD: TP. Hồ Chí Minh, Hà Nội"
              error={fieldErrors.desiredLocation}
            />
            <label className="grid gap-1.5 text-xs font-bold text-slate-700">
              <span>Hình thức làm việc</span>
              <select
                value={form.desiredWorkType}
                onChange={(e) => setField("desiredWorkType", e.target.value)}
                className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 outline-none focus:border-[#329DD2] focus:ring-2 focus:ring-[#329DD2]/20"
              >
                <option value="">Chọn hình thức</option>
                {Object.entries(WORK_TYPES).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
              {fieldErrors.desiredWorkType && <span className="text-[11px] font-medium text-red-600">{fieldErrors.desiredWorkType}</span>}
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <FieldInput
                label="Lương tối thiểu (VNĐ)"
                type="number"
                min={0}
                step={500000}
                value={form.expectedSalaryMin}
                onChange={(v) => setField("expectedSalaryMin", v)}
                placeholder="10000000"
                error={fieldErrors.expectedSalaryMin}
              />
              <FieldInput
                label="Lương tối đa (VNĐ)"
                type="number"
                min={0}
                step={500000}
                value={form.expectedSalaryMax}
                onChange={(v) => setField("expectedSalaryMax", v)}
                placeholder="20000000"
                error={fieldErrors.expectedSalaryMax}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
            <FieldInput
              label="Trường học / Cơ sở đào tạo"
              value={form.university}
              onChange={(v) => setField("university", v)}
              maxLength={150}
              placeholder="VD: Đại học Bách Khoa TP.HCM"
              error={fieldErrors.university}
            />
            <FieldInput
              label="Chuyên ngành"
              value={form.major}
              onChange={(v) => setField("major", v)}
              maxLength={120}
              placeholder="VD: Kỹ thuật Phần mềm"
              error={fieldErrors.major}
            />
            <label className="grid gap-1.5 text-xs font-bold text-slate-700">
              <span>Trình độ học vấn</span>
              <select
                value={form.educationLevel}
                onChange={(e) => setField("educationLevel", e.target.value)}
                className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 outline-none focus:border-[#329DD2] focus:ring-2 focus:ring-[#329DD2]/20"
              >
                <option value="">Chọn trình độ</option>
                {Object.entries(EDUCATION).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
              {fieldErrors.educationLevel && <span className="text-[11px] font-medium text-red-600">{fieldErrors.educationLevel}</span>}
            </label>
            <FieldInput
              label="Năm tốt nghiệp"
              type="number"
              min={1990}
              max={2100}
              value={form.graduationYear}
              onChange={(v) => setField("graduationYear", v)}
              placeholder="VD: 2026"
              error={fieldErrors.graduationYear}
            />
          </div>

          <div className="border-t border-slate-100 pt-4">
            <label className="grid gap-1.5 text-xs font-bold text-slate-700">
              <div className="flex items-center justify-between">
                <span>Giới thiệu bản thân</span>
                <span className="font-normal text-slate-400">{form.bio.length}/5.000</span>
              </div>
              <textarea
                rows={4}
                maxLength={5000}
                value={form.bio}
                onChange={(e) => setField("bio", e.target.value)}
                placeholder="Chia sẻ ngắn gọn về kinh nghiệm, dự án nổi bật và mục tiêu nghề nghiệp của bạn…"
                className="rounded-xl border border-slate-200 bg-white p-3.5 text-sm font-normal text-slate-900 outline-none transition-[border-color,box-shadow] focus:border-[#329DD2] focus:ring-2 focus:ring-[#329DD2]/20"
              />
              {fieldErrors.bio && <span className="text-[11px] font-medium text-red-600">{fieldErrors.bio}</span>}
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
            {isDirty && (
              <span className="mr-auto text-xs font-medium text-amber-700">Có thay đổi chưa lưu</span>
            )}
            <button
              type="button"
              onClick={handleCancel}
              disabled={busy}
              className="inline-flex min-h-[40px] items-center rounded-full border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#329DD2] px-5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#2388BC] disabled:opacity-60 cursor-pointer"
            >
              {busy && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
              {busy ? "Đang lưu…" : "Lưu hồ sơ"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

function PrivacySection({ session, candidate, onUpdated }) {
  const [savingKey, setSavingKey] = useState("");
  const [error, setError] = useState("");

  const toggleConsent = async (key) => {
    if (!candidate || savingKey) return;
    const prevValue = Boolean(candidate[key]);
    const nextValue = !prevValue;
    setSavingKey(key);
    setError("");
    onUpdated({ [key]: nextValue });
    try {
      const body = { [key]: nextValue };
      if (candidate?.version != null) {
        body.expectedVersion = Number(candidate.version);
      }
      const result = await apiRequest("/api/candidates/me/consents", {
        session,
        method: "PATCH",
        body,
      });
      onUpdated({
        consentCvAnalysis: result?.consentCvAnalysis ?? (key === "consentCvAnalysis" ? nextValue : candidate.consentCvAnalysis),
        consentRecruiterDiscovery:
          result?.consentRecruiterDiscovery ??
          (key === "consentRecruiterDiscovery" ? nextValue : candidate.consentRecruiterDiscovery),
        consentUpdatedAt: result?.consentUpdatedAt ?? new Date().toISOString(),
        ...(result?.version != null ? { version: result.version } : {}),
      });
      toast("Đã cập nhật tùy chọn quyền riêng tư.", "success");
    } catch (err) {
      onUpdated({ [key]: prevValue });
      const msg =
        err?.status === 409
          ? "Hồ sơ vừa được cập nhật ở cửa sổ khác. Vui lòng tải lại trang trước khi đổi quyền riêng tư."
          : err.message || "Không thể cập nhật quyền riêng tư.";
      setError(msg);
      toast(msg, "danger");
    } finally {
      setSavingKey("");
    }
  };

  const toggleOpenToWork = async () => {
    if (!candidate || savingKey) return;
    const prevValue = Boolean(candidate.openToWork);
    const nextValue = !prevValue;
    setSavingKey("openToWork");
    setError("");
    onUpdated({ openToWork: nextValue });
    try {
      const result = await saveCandidateProfileSafely({
        apiRequest,
        session,
        loadedProfile: candidate,
        patch: { openToWork: nextValue },
        forceOverwrite: false,
      });
      if (!result.ok && result.conflict) {
        onUpdated({ openToWork: prevValue });
        setError(result.error);
        toast(result.error, "danger");
        return;
      }
      const updated = result.data;
      onUpdated(updated ? { ...updated, openToWork: Boolean(updated.openToWork ?? nextValue) } : { openToWork: nextValue });
      toast(nextValue ? "Đã bật trạng thái Đang tìm việc." : "Đã tắt trạng thái Đang tìm việc.", "success");
    } catch (err) {
      onUpdated({ openToWork: prevValue });
      setError(err.message || "Không thể cập nhật trạng thái tìm việc.");
      toast(err.message || "Cập nhật thất bại.", "danger");
    } finally {
      setSavingKey("");
    }
  };

  return (
    <section
      id="privacy"
      className="scroll-mt-24 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
        <ShieldCheck size={18} className="text-[#329DD2]" aria-hidden="true" />
        <div>
          <h2 className="text-base font-extrabold text-[#12263F]">Quyền riêng tư</h2>
          <p className="text-xs text-slate-500">Bạn hoàn toàn kiểm soát dữ liệu hiển thị.</p>
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs font-medium text-red-700">
          {error}
        </p>
      )}

      <div className="mt-4 space-y-4">
        <ConsentRow
          icon={Sparkles}
          iconTone="text-violet-600 bg-violet-50"
          title="Cho phép AI phân tích CV"
          description="Khi bật, hệ thống chỉ phân tích CV lúc bạn chủ động sử dụng công cụ Góp ý CV hoặc So khớp JD."
          checked={Boolean(candidate?.consentCvAnalysis)}
          busy={savingKey === "consentCvAnalysis"}
          onToggle={() => toggleConsent("consentCvAnalysis")}
        />
        <ConsentRow
          icon={BriefcaseBusiness}
          iconTone="text-[#1A73A8] bg-sky-50"
          title="Cho phép doanh nghiệp tìm hồ sơ ẩn danh"
          description="Ai xem: doanh nghiệp đã xác minh. Dữ liệu: kỹ năng & kinh nghiệm ẩn danh. Liên hệ chỉ chia sẻ khi bạn chấp nhận lời mời."
          checked={Boolean(candidate?.consentRecruiterDiscovery)}
          busy={savingKey === "consentRecruiterDiscovery"}
          onToggle={() => toggleConsent("consentRecruiterDiscovery")}
        />
        <ConsentRow
          icon={CheckCircle2}
          iconTone="text-emerald-600 bg-emerald-50"
          title="Trạng thái Đang tìm việc (Open to Work)"
          description="Hiển thị trạng thái sẵn sàng nhận cơ hội mới trên hồ sơ cá nhân. Tùy chọn này KHÔNG tự động bật tìm kiếm hồ sơ bởi nhà tuyển dụng."
          checked={Boolean(candidate?.openToWork)}
          busy={savingKey === "openToWork"}
          onToggle={toggleOpenToWork}
        />
      </div>

      {candidate?.consentUpdatedAt && (
        <p className="mt-4 border-t border-slate-100 pt-3 text-[11px] text-slate-400">
          Cập nhật gần nhất: {formatDateTime(candidate.consentUpdatedAt)}
        </p>
      )}
    </section>
  );
}

function ConsentRow({ icon: Icon, iconTone, title, description, checked, busy, onToggle }) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-3.5">
      <div className="flex min-w-0 items-start gap-2.5">
        <span className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg ${iconTone}`}>
          <Icon size={15} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-bold text-[#12263F]">{title}</p>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{description}</p>
        </div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={title}
        disabled={busy}
        onClick={onToggle}
        className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#329DD2] disabled:opacity-60 cursor-pointer ${
          checked ? "bg-[#329DD2]" : "bg-slate-300"
        }`}
      >
        <span
          className={`inline-block size-4.5 rounded-full bg-white shadow-xs transition-transform duration-150 ${
            checked ? "translate-x-5.5" : "translate-x-1"
          }`}
        />
      </button>
    </div>
  );
}

function SecuritySection({ session, onPasswordChanged }) {
  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
      <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
        <KeyRound size={18} className="text-[#329DD2]" aria-hidden="true" />
        <div>
          <h2 className="text-base font-extrabold text-[#12263F]">Bảo mật & Đổi mật khẩu</h2>
          <p className="text-xs text-slate-500">Xác thực bằng mã OTP qua email đăng ký.</p>
        </div>
      </div>
      <div className="mt-4">
        <PasswordOtpForm key={session.id} session={session} onComplete={onPasswordChanged} />
      </div>
    </section>
  );
}

function InfoItem({ label, value }) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-semibold text-slate-400">{label}</p>
      <p className={`mt-1 font-semibold [overflow-wrap:anywhere] ${value ? "text-[#12263F]" : "text-slate-400 font-normal"}`}>
        {value || "Chưa cập nhật"}
      </p>
    </div>
  );
}

function FieldInput({ label, value, onChange, error, type = "text", ...rest }) {
  return (
    <label className="grid gap-1.5 text-xs font-bold text-slate-700">
      <span>{label}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`min-h-[42px] rounded-xl border bg-white px-3.5 text-sm font-medium text-slate-900 outline-none transition-[border-color,box-shadow] focus:border-[#329DD2] focus:ring-2 focus:ring-[#329DD2]/20 ${
          error ? "border-red-400" : "border-slate-200"
        }`}
        {...rest}
      />
      {error && <span className="text-[11px] font-medium text-red-600">{error}</span>}
    </label>
  );
}

function ProfileSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Đang tải hồ sơ">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="h-24 animate-pulse bg-slate-200" />
        <div className="p-6 space-y-3">
          <div className="h-6 w-48 animate-pulse rounded bg-slate-200" />
          <div className="h-4 w-72 animate-pulse rounded bg-slate-100" />
        </div>
      </div>
      <div className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
    </div>
  );
}
