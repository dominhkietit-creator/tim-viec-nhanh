"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X, LogOut, ChevronDown, Crown, Globe, Repeat, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/logo";
import { Avatar, Badge } from "@/components/ui";
import { NAV } from "@/lib/nav";
import { cx, ROLE_LABEL } from "@/lib/format";
import { useStore, logout, loginAs, homeOf } from "@/lib/store";
import { useSession, useReady, useIsPro } from "@/lib/hooks";

function useBadges(session) {
  const inv = useStore((s) => (session ? s.invitations.filter((i) => i.candidateId === session.id && i.status === "SENT").length : 0));
  const apps = useStore((s) => {
    if (!session || session.role !== "RECRUITER") return 0;
    const ids = s.jobs.filter((j) => j.companyId === session.companyId).map((j) => j.id);
    return s.applications.filter((a) => ids.includes(a.jobId) && a.status === "PENDING").length;
  });
  const companies = useStore((s) => s.companies.filter((c) => c.verificationStatus === "PENDING").length);
  const jobs = useStore((s) => s.jobs.filter((j) => j.status === "PENDING_REVIEW").length);
  const reports = useStore((s) => s.reports.filter((r) => r.status === "OPEN").length);
  return { invitations: inv, applications: apps, companies, jobs, reports };
}

function SidebarNav({ role, badges, onNavigate }) {
  const pathname = usePathname();
  return (
    <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4" aria-label="Điều hướng khu vực làm việc">
      {NAV[role].map((item) => {
        const active = pathname === item.href || pathname.startsWith(item.href + "/");
        const Icon = item.icon;
        const count = item.badgeKey ? badges[item.badgeKey] : 0;
        return (
          <Link
            key={item.href} href={item.href} onClick={onNavigate} aria-current={active ? "page" : undefined}
            className={cx("group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors", active ? "bg-primary-50 text-primary-700" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900")}
          >
            <Icon className={cx("size-[18px] shrink-0", active ? "text-primary-600" : "text-slate-400 group-hover:text-slate-600")} aria-hidden />
            <span className="flex-1 truncate">{item.label}</span>
            {count > 0 && <span className="grid min-w-5 place-items-center rounded-full bg-danger-500 px-1.5 text-[11px] font-bold leading-5 text-white">{count}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

function AccountMenu({ session }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const demos = useStore((s) => s.demoAccounts);
  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} className="flex items-center gap-2 rounded-xl py-1 pl-1 pr-2 hover:bg-slate-100" aria-expanded={open} aria-haspopup="menu">
        <Avatar name={session.fullName} size="sm" />
        <span className="hidden text-left sm:block">
          <span className="block text-sm font-medium leading-tight text-slate-800">{session.fullName}</span>
          <span className="block text-xs leading-tight text-slate-500">{ROLE_LABEL[session.role]}</span>
        </span>
        <ChevronDown className="size-4 text-slate-400" />
      </button>
      {open && (
        <>
          <button className="fixed inset-0 z-30 cursor-default" aria-label="Đóng menu" onClick={() => setOpen(false)} />
          <div role="menu" className="animate-pop-in absolute right-0 z-40 mt-2 w-80 rounded-2xl bg-white p-2 shadow-pop ring-1 ring-slate-200">
            <p className="flex items-center gap-1.5 px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-slate-400"><Repeat className="size-3.5" /> Chuyển nhanh tài khoản demo</p>
            {demos.map((d) => (
              <button key={d.key} role="menuitem"
                onClick={() => { loginAs(d.key); setOpen(false); router.push(homeOf(d.role)); }}
                className={cx("flex w-full items-start gap-3 rounded-xl px-3 py-2 text-left hover:bg-slate-50", d.key === session.key && "bg-primary-50/60")}>
                <Avatar name={d.fullName} size="sm" tone={d.role === "ADMIN" ? "danger" : "primary"} />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-slate-800">{d.label}</span>
                  <span className="block truncate text-xs text-slate-500">{d.desc}</span>
                </span>
              </button>
            ))}
            <div className="my-1 border-t border-slate-100" />
            <Link href="/" role="menuitem" className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"><Globe className="size-4" /> Về trang chủ</Link>
            <button role="menuitem" onClick={() => { logout(); router.push("/"); }} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-danger-600 hover:bg-danger-50"><LogOut className="size-4" /> Đăng xuất</button>
          </div>
        </>
      )}
    </div>
  );
}

export function AppShell({ role, children }) {
  const session = useSession();
  const ready = useReady();
  const router = useRouter();
  const pathname = usePathname();
  const isPro = useIsPro();
  const badges = useBadges(session);
  const [drawer, setDrawer] = useState(false);

  useEffect(() => {
    if (!ready) return;
    if (!session) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    else if (session.role !== role) router.replace(homeOf(session.role));
  }, [ready, session, role, router, pathname]);

  useEffect(() => setDrawer(false), [pathname]);

  if (!ready || !session || session.role !== role) {
    return (
      <div className="grid min-h-screen place-items-center bg-canvas">
        <div className="flex flex-col items-center gap-3 text-slate-500">
          <div className="size-9 animate-spin rounded-full border-[3px] border-primary-100 border-t-primary-500" />
          <p className="text-sm">Đang kiểm tra phiên đăng nhập…</p>
        </div>
      </div>
    );
  }

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 shrink-0 items-center border-b border-slate-100 px-5"><Logo href={homeOf(role)} /></div>
      <SidebarNav role={role} badges={badges} onNavigate={() => setDrawer(false)} />
      <div className="border-t border-slate-100 p-3">
        <Link href="/jobs" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100"><Globe className="size-[18px] text-slate-400" /> Xem tin tuyển dụng công khai</Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-200 bg-white lg:block">{sidebar}</aside>
      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button className="absolute inset-0 bg-slate-900/50" aria-label="Đóng menu" onClick={() => setDrawer(false)} />
          <aside className="animate-pop-in absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-white shadow-pop">
            <button className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100" onClick={() => setDrawer(false)} aria-label="Đóng"><X className="size-5" /></button>
            {sidebar}
          </aside>
        </div>
      )}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/85 px-4 backdrop-blur sm:px-6">
          <button className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden" onClick={() => setDrawer(true)} aria-label="Mở menu"><Menu className="size-5" /></button>
          <div className="hidden items-center gap-2 lg:flex">
            {role === "CANDIDATE" && (isPro ? <Badge tone="primary" icon={Crown}>Gói Pro Sinh viên</Badge> : <Link href="/candidate/subscription"><Badge tone="neutral">Gói Miễn phí · Nâng cấp Pro</Badge></Link>)}
            {role === "ADMIN" && <Badge tone="danger" icon={ShieldCheck}>Khu vực quản trị</Badge>}
            {role === "RECRUITER" && <Badge tone="primary">Cổng nhà tuyển dụng</Badge>}
          </div>
          <div className="flex-1 lg:hidden" />
          <AccountMenu session={session} />
        </header>
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 animate-fade-up">{children}</main>
      </div>
    </div>
  );
}
