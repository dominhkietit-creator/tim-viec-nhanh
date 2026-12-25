"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Award,
  Bell,
  Bookmark,
  BriefcaseBusiness,
  CalendarClock,
  ChevronDown,
  FileText,
  KeyRound,
  LayoutDashboard,
  Mail,
  Menu,
  ShieldCheck,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import { fetchCandidateRecruitmentSummary } from "@/lib/candidate-recruitment";
import { useStore } from "@/lib/store";

const NAV_GROUPS = [
  {
    id: "main",
    label: "Không gian ứng viên",
    items: [
      { href: "/my-jobs/overview", label: "Tổng quan", icon: LayoutDashboard },
      { href: "/profile", label: "Hồ sơ của tôi", icon: UserRound },
      { href: "/my-jobs?section=cv", matchKey: "/my-jobs?section=cv", label: "CV của tôi", icon: FileText },
    ],
  },
  {
    id: "pipeline",
    label: "Hành trình ứng tuyển",
    items: [
      { href: "/my-jobs", label: "Đơn ứng tuyển", icon: BriefcaseBusiness },
      {
        href: "/my-jobs/interviews",
        label: "Lịch phỏng vấn",
        icon: CalendarClock,
        badgeKey: "interviewsAwaitingResponse",
      },
      {
        href: "/my-jobs/offers",
        label: "Thư mời nhận việc",
        icon: Award,
        badgeKey: "offersAwaitingResponse",
      },
      {
        href: "/notifications",
        label: "Thông báo",
        icon: Bell,
        badgeKey: "unreadNotifications",
      },
      {
        href: "/notifications?tab=invitations",
        matchKey: "/notifications?tab=invitations",
        label: "Lời mời ứng tuyển",
        icon: Mail,
        badgeKey: "invitationsAwaitingResponse",
      },
      { href: "/saved", label: "Việc đã lưu", icon: Bookmark },
    ],
  },
  {
    id: "settings",
    label: "Tài khoản & Riêng tư",
    items: [
      { href: "/profile?tab=privacy", matchKey: "/profile?tab=privacy", label: "Quyền riêng tư", icon: ShieldCheck },
      { href: "/profile?tab=account", matchKey: "/profile?tab=account", label: "Tài khoản & bảo mật", icon: KeyRound },
      { href: "/ai-studio", label: "Trợ lý AI", icon: Sparkles, accent: "ai" },
    ],
  },
];

const ALL_DESTINATIONS = NAV_GROUPS.flatMap((g) => g.items);

// Lightweight in-memory summary cache keyed strictly by candidate userId to avoid cross-account leak or N+1 fetches.
let summaryCache = { userId: null, data: null, ts: 0 };

export function invalidateCandidateSummaryCache() {
  summaryCache = { userId: null, data: null, ts: 0 };
}

export function patchCandidateSummaryCache(userId, updater) {
  if (!userId || summaryCache.userId !== userId || !summaryCache.data) return;
  summaryCache = {
    userId,
    data: typeof updater === "function" ? updater(summaryCache.data) : { ...summaryCache.data, ...updater },
    ts: Date.now(),
  };
}

export default function CandidatePage({
  title,
  current,
  description,
  name,
  navigation = true,
  actions = null,
  summaryOverride = null,
  children,
}) {
  const session = useStore((s) => s.session);
  const isCandidate = session?.role === "CANDIDATE" && Boolean(session?.accessToken);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [summaryState, setSummaryState] = useState(() =>
    isCandidate && summaryCache.userId === session.id ? { userId: session.id, data: summaryCache.data } : { userId: null, data: null }
  );

  useEffect(() => {
    if (!navigation || !isCandidate) {
      if (!isCandidate) {
        summaryCache = { userId: null, data: null, ts: 0 };
      }
      return undefined;
    }
    if (summaryOverride) {
      summaryCache = { userId: session.id, data: summaryOverride, ts: Date.now() };
      return undefined;
    }
    const fresh = summaryCache.userId === session.id && summaryCache.data && Date.now() - summaryCache.ts < 30_000;
    if (fresh) {
      return undefined;
    }
    const abort = new AbortController();
    fetchCandidateRecruitmentSummary(session, abort.signal)
      .then((res) => {
        if (abort.signal.aborted || !res) return;
        summaryCache = { userId: session.id, data: res, ts: Date.now() };
        setSummaryState({ userId: session.id, data: res });
      })
      .catch(() => {
        // Silent fallback: badges are optional when summary is temporarily unavailable
      });
    return () => abort.abort();
  }, [navigation, isCandidate, session, summaryOverride]);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [mobileMenuOpen]);

  const activeSummary = !isCandidate
    ? null
    : summaryOverride ||
      (summaryState.userId === session.id ? summaryState.data : null) ||
      (summaryCache.userId === session.id ? summaryCache.data : null);
  const pendingTotal =
    Number(activeSummary?.interviewsAwaitingResponse || 0) +
    Number(activeSummary?.offersAwaitingResponse || 0) +
    Number(activeSummary?.invitationsAwaitingResponse || 0);

  const currentDest = ALL_DESTINATIONS.find((item) => (item.matchKey || item.href) === current);
  const Icon = currentDest?.icon ?? UserRound;

  const renderNavGroups = (onNavigate) => (
    <div className="space-y-4">
      {NAV_GROUPS.map((group) => (
        <div key={group.id}>
          <div className="px-3 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            {group.label}
          </div>
          <nav className="space-y-0.5" aria-label={group.label}>
            {group.items.map((item) => {
              const DestIcon = item.icon;
              const active = current === (item.matchKey || item.href);
              const badgeCount = item.badgeKey ? Number(activeSummary?.[item.badgeKey] || 0) : 0;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-[40px] items-center justify-between gap-2 rounded-xl px-3 py-2 text-[13px] font-semibold transition-[background-color,color,box-shadow] duration-150 ${
                    active
                      ? "bg-[#12263F] text-white shadow-xs"
                      : item.accent === "ai"
                        ? "text-violet-700 hover:bg-violet-50"
                        : "text-slate-600 hover:bg-slate-100/80 hover:text-[#12263F]"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <DestIcon
                      size={16}
                      aria-hidden="true"
                      className={
                        active
                          ? "shrink-0 text-[#7DD3FC]"
                          : item.accent === "ai"
                            ? "shrink-0 text-violet-600"
                            : "shrink-0 text-slate-400"
                      }
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {badgeCount > 0 && (
                    <span
                      className={`inline-flex min-w-[20px] shrink-0 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold ${
                        active ? "bg-[#0284C7] text-white" : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {badgeCount > 99 ? "99+" : badgeCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>
      ))}

      <div className="border-t border-slate-100 pt-3">
        <Link
          href="/jobs"
          onClick={onNavigate}
          className="flex min-h-[40px] items-center justify-between rounded-xl bg-sky-50/90 px-3 py-2 text-xs font-bold text-[#0369A1] transition-colors hover:bg-sky-100/80"
        >
          <span>Khám phá việc làm</span>
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </div>
    </div>
  );

  return (
    <main id="main" className="min-h-[calc(100vh-4rem)] bg-[#F8FAFC] text-slate-900">
      <div className="mx-auto max-w-7xl px-4 pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))] pt-4 sm:px-6 sm:pb-12 sm:pt-6 lg:px-8 lg:py-8">
        <div
          className={
            navigation
              ? "grid grid-cols-1 items-start gap-5 lg:grid-cols-[248px_minmax(0,1fr)] lg:gap-8"
              : "mx-auto max-w-5xl"
          }
        >
          {navigation && (
            <aside className="min-w-0 lg:sticky lg:top-20">
              {/* Desktop Sidebar Navigation */}
              <div className="hidden rounded-2xl border border-slate-200/90 bg-white p-3 shadow-xs lg:block">
                {renderNavGroups(undefined)}
              </div>

              {/* Mobile / Tablet Compact Workspace Switcher (zero truncated horizontal tab bar) */}
              <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/90 bg-white px-3.5 py-2.5 shadow-xs lg:hidden">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-[#0284C7]">
                    <Icon size={16} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Không gian ứng viên
                    </div>
                    <div className="truncate text-xs font-extrabold text-[#12263F]">
                      {currentDest?.label || title}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-expanded={mobileMenuOpen}
                  aria-controls="candidate-mobile-workspace-drawer"
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-[#12263F] transition-colors hover:bg-slate-100 cursor-pointer"
                >
                  <Menu size={15} aria-hidden="true" />
                  <span>Danh mục</span>
                  {pendingTotal > 0 && (
                    <span className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-white">
                      {pendingTotal > 9 ? "9+" : pendingTotal}
                    </span>
                  )}
                  <ChevronDown size={13} aria-hidden="true" className="text-slate-400" />
                </button>
              </div>
            </aside>
          )}

          <div className="min-w-0 space-y-5 sm:space-y-6">
            <header className="flex flex-col gap-3.5 border-b border-slate-200/80 pb-4 sm:flex-row sm:items-center sm:justify-between sm:pb-5">
              <div className="flex min-w-0 items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-sky-100 bg-sky-50 text-[#0284C7] sm:size-11">
                  <Icon size={20} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h1 className="text-lg font-extrabold tracking-tight text-[#12263F] sm:text-2xl [overflow-wrap:anywhere]">
                    {title}
                  </h1>
                  {(name || description) && (
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-600 sm:mt-1 sm:text-sm [overflow-wrap:anywhere]">
                      {name ? `Xin chào, ${name}` : description}
                    </p>
                  )}
                </div>
              </div>
              {actions && <div className="flex w-full shrink-0 flex-wrap items-center gap-2 sm:w-auto">{actions}</div>}
            </header>

            <div className="min-w-0 space-y-5 sm:space-y-6">{children}</div>
          </div>
        </div>
      </div>

      {/* Mobile Workspace Drawer */}
      {navigation && mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Điều hướng không gian ứng viên"
          id="candidate-mobile-workspace-drawer"
        >
          <div
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 flex h-full w-[min(310px,86vw)] flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5">
              <span className="text-sm font-extrabold text-[#12263F]">Không gian ứng viên</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Đóng danh mục"
                className="inline-flex size-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-4 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))]">
              {renderNavGroups(() => setMobileMenuOpen(false))}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export function CandidateState({ icon: Icon, title, detail, href, action, secondaryHref, secondaryAction }) {
  return (
    <section className="tvn-fade-up rounded-2xl border border-slate-200/90 bg-white px-6 py-10 text-center shadow-xs sm:px-10">
      <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-sky-50 text-[#0284C7]">
        <Icon size={24} aria-hidden="true" />
      </div>
      <h2 className="mt-4 text-lg font-extrabold text-[#12263F]">{title}</h2>
      {detail && <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">{detail}</p>}
      {(href || secondaryHref) && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          {href && (
            <Link
              href={href}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#0284C7] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#0369A1]"
            >
              {action}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          )}
          {secondaryHref && (
            <Link
              href={secondaryHref}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
            >
              {secondaryAction}
            </Link>
          )}
        </div>
      )}
    </section>
  );
}
