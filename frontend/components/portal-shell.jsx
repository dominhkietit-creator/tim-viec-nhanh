"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { Avatar, Badge, Button } from "@/components/portal-ui";
import { PortalCommandPalette } from "@/components/portal-command-palette";
import NotificationBell from "@/components/NotificationBell";
import { NAV } from "@/lib/nav";
import { cx, ROLE_LABEL } from "@/lib/format";
import { homeOf, logout, useStore } from "@/lib/store";
import { useReady, useSession } from "@/lib/hooks";
import styles from "./portal-shell.module.css";

const PORTAL_TITLE = { ADMIN: "Quản trị hệ thống", RECRUITER: "Không gian tuyển dụng" };
const COLLAPSE_STORAGE_KEY = "tvn_portal_sidebar_collapsed";
const GROUPS = {
  ADMIN: [
    ["Tổng quan", ["/admin/dashboard"]],
    ["Kiểm duyệt", ["/admin/companies", "/admin/jobs", "/admin/reports"]],
    ["Nền tảng", ["/admin/skills", "/admin/cv-templates"]],
    ["Vận hành", ["/admin/plans", "/admin/payments", "/admin/ai-usage"]],
    ["Bảo mật & tài khoản", ["/admin/access-logs", "/admin/users"]],
  ],
  RECRUITER: [
    ["Tổng quan", ["/recruiter/dashboard"]],
    ["Tuyển dụng", [
      "/recruiter/jobs",
      "/recruiter/applications",
      "/recruiter/interviews",
      "/recruiter/offers",
      "/recruiter/discovery",
      "/recruiter/invitations",
    ]],
    ["Doanh nghiệp", ["/recruiter/company", "/recruiter/subscription"]],
  ],
};
const ROUTE_LABELS = {
  "/recruiter/jobs/new": "Đăng tin mới",
  "/recruiter/jobs/edit": "Chỉnh sửa tin tuyển dụng",
  "/recruiter/jobs/detail": "Chi tiết tin tuyển dụng",
  "/recruiter/notifications": "Thông báo",
};

function usePortalBadges(role, session) {
  const applications = useStore((s) => {
    if (role !== "RECRUITER" || !session) return 0;
    const ids = s.jobs.filter((job) => job.companyId === session.companyId).map((job) => job.id);
    return s.applications.filter((app) => ids.includes(app.jobId) && app.status === "PENDING").length;
  });
  const companies = useStore((s) => s.companies.filter((company) => company.verificationStatus === "PENDING").length);
  const jobs = useStore((s) => s.jobs.filter((job) => job.status === "PENDING_REVIEW").length);
  const reports = useStore((s) => s.reports.filter((report) => report.status === "OPEN").length);
  return { applications, companies, jobs, reports };
}

function Sidebar({ role, pathname, collapsed, badges, onNavigate }) {
  const items = NAV[role] || [];
  return (
    <nav className={styles.navigation} aria-label="Điều hướng khu vực làm việc">
      {GROUPS[role].map(([group, paths]) => (
        <section className={styles.navGroup} key={group} aria-label={group}>
          {!collapsed && <h2 className={styles.groupLabel}>{group}</h2>}
          {items.filter((item) => paths.includes(item.href)).map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            const count = item.badgeKey ? badges[item.badgeKey] : 0;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                aria-label={collapsed ? item.label : undefined}
                className={cx(styles.navLink, active && styles.navLinkActive, collapsed && styles.navLinkCollapsed)}
              >
                <Icon className={styles.navIcon} aria-hidden="true" />
                {!collapsed && <span className={styles.navText}>{item.label}</span>}
                {!collapsed && count > 0 && <span className={styles.navCount}>{count > 99 ? "99+" : count}</span>}
                {collapsed && count > 0 && <span className={styles.navDot} aria-label={`${count} mục cần xử lý`} />}
                {collapsed && <span className={styles.navTooltip} role="tooltip">{item.label}</span>}
              </Link>
            );
          })}
        </section>
      ))}
    </nav>
  );
}

function Breadcrumbs({ pathname, role }) {
  const items = NAV[role] || [];
  const current = [...items]
    .sort((a, b) => b.href.length - a.href.length)
    .find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`));
  const label =
    ROUTE_LABELS[pathname] ||
    (/^\/recruiter\/jobs\/\d+\/edit$/.test(pathname) ? "Chỉnh sửa tin tuyển dụng" : null) ||
    current?.label ||
    "Trang quản trị";
  return (
    <nav className={styles.breadcrumbs} aria-label="Đường dẫn">
      <Link href={homeOf(role)} aria-label="Tổng quan">
        <LayoutDashboard size={15} aria-hidden="true" />
      </Link>
      <ChevronRight size={14} aria-hidden="true" />
      <span>{label}</span>
    </nav>
  );
}

function AccountMenu({ session }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [open]);

  return (
    <div className={styles.accountWrap}>
      <button
        ref={triggerRef}
        type="button"
        className={styles.accountButton}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((value) => !value)}
      >
        <Avatar name={session.fullName} size="sm" tone={session.role === "ADMIN" ? "danger" : "primary"} />
        <span className={styles.accountIdentity}>
          <strong>{session.fullName}</strong>
          <small>{ROLE_LABEL[session.role]}</small>
        </span>
        <ChevronDown
          size={16}
          aria-hidden="true"
          style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform 150ms ease" }}
        />
      </button>
      {open && (
        <>
          <button
            type="button"
            className={styles.menuBackdrop}
            aria-label="Đóng menu tài khoản"
            onClick={() => setOpen(false)}
          />
          <div className={styles.accountMenu} role="menu">
            <div className={styles.menuIdentity}>
              <strong>{session.fullName}</strong>
              <span>{session.email || ROLE_LABEL[session.role]}</span>
            </div>
            <Link href="/" role="menuitem" onClick={() => setOpen(false)}>
              <ExternalLink size={16} aria-hidden="true" /> Về trang chủ
            </Link>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                logout();
                router.replace("/login");
              }}
            >
              <LogOut size={16} aria-hidden="true" /> Đăng xuất
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export function PortalShell({ role, children }) {
  const session = useSession();
  const ready = useReady();
  const router = useRouter();
  const pathname = usePathname();
  const badges = usePortalBadges(role, session);
  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      const saved = window.sessionStorage.getItem(COLLAPSE_STORAGE_KEY);
      if (saved === "1") return true;
      if (saved === "0") return false;
      return window.innerWidth >= 1024 && window.innerWidth <= 1280;
    } catch {
      return false;
    }
  });
  const [mobilePath, setMobilePath] = useState(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const mobileOpen = mobilePath === pathname;
  const setMobileOpen = (open) => setMobilePath(open ? pathname : null);

  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.sessionStorage.setItem(COLLAPSE_STORAGE_KEY, next ? "1" : "0");
      } catch {
        // Ignore storage restrictions
      }
      return next;
    });
  };

  useEffect(() => {
    if (!ready) return;
    if (!session) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    else if (session.role !== role) router.replace(`/forbidden?required=${role}`);
  }, [ready, session, role, router, pathname]);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const close = (event) => {
      if (event.key === "Escape") setMobilePath(null);
    };
    document.addEventListener("keydown", close);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", close);
    };
  }, [mobileOpen]);

  if (!ready || !session || session.role !== role) {
    return (
      <div className={styles.checking} role="status">
        <span className={styles.spinner} />
        Đang kiểm tra quyền truy cập…
      </div>
    );
  }

  const sidebar = (
    <>
      <Link href={homeOf(role)} className={styles.brand} aria-label={`${PORTAL_TITLE[role]} - tổng quan`}>
        <span className={styles.brandMark}>
          <ShieldCheck size={19} aria-hidden="true" />
        </span>
        {!collapsed && (
          <span>
            <strong>Tìm Việc Nhanh</strong>
            <small>{role === "ADMIN" ? "CONTROL CENTER" : "EMPLOYER SPACE"}</small>
          </span>
        )}
      </Link>
      <Sidebar role={role} pathname={pathname} collapsed={collapsed} badges={badges} onNavigate={() => setMobileOpen(false)} />
      <Link
        href="/jobs"
        className={cx(styles.publicLink, collapsed && styles.publicLinkCollapsed)}
        title={collapsed ? "Xem tin công khai" : undefined}
        aria-label={collapsed ? "Xem tin công khai" : undefined}
      >
        <ExternalLink size={17} aria-hidden="true" />
        {!collapsed && <span>Xem tin công khai</span>}
      </Link>
    </>
  );

  return (
    <div className={styles.root} data-portal={role.toLowerCase()}>
      <aside className={cx(styles.sidebar, collapsed && styles.sidebarCollapsed)}>{sidebar}</aside>
      {mobileOpen && (
        <div className={styles.mobileLayer} role="dialog" aria-modal="true" aria-label="Menu điều hướng">
          <button
            className={styles.mobileScrim}
            type="button"
            aria-label="Đóng điều hướng"
            onClick={() => setMobileOpen(false)}
          />
          <aside className={styles.mobileSidebar}>
            {sidebar}
            <button
              type="button"
              className={styles.mobileClose}
              aria-label="Đóng điều hướng"
              onClick={() => setMobileOpen(false)}
            >
              <X size={19} aria-hidden="true" />
            </button>
          </aside>
        </div>
      )}
      <div className={cx(styles.workspace, collapsed && styles.workspaceCollapsed)}>
        <header className={styles.header}>
          <div className={styles.headerStart}>
            <button
              type="button"
              className={styles.mobileMenuButton}
              aria-label="Mở điều hướng"
              onClick={() => {
                setCollapsed(false);
                setMobileOpen(true);
              }}
            >
              <Menu size={20} aria-hidden="true" />
            </button>
            <button
              type="button"
              className={styles.collapseButton}
              aria-label={collapsed ? "Mở rộng thanh bên" : "Thu gọn thanh bên"}
              title={collapsed ? "Mở rộng" : "Thu gọn"}
              onClick={toggleCollapsed}
            >
              {collapsed ? <PanelLeftOpen size={19} aria-hidden="true" /> : <PanelLeftClose size={19} aria-hidden="true" />}
            </button>
            <Breadcrumbs pathname={pathname} role={role} />
          </div>
          <div className={styles.headerEnd}>
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Tìm nhanh điều hướng (Ctrl+K)"
              className="hidden h-9 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-medium text-slate-500 transition-colors hover:border-slate-300 hover:bg-white hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-primary-600 md:inline-flex"
            >
              <Search size={14} aria-hidden="true" />
              <span>Tìm nhanh…</span>
              <kbd className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-400 ring-1 ring-slate-200">Ctrl K</kbd>
            </button>
            {role === "RECRUITER" && !["/recruiter/jobs/new", "/recruiter/dashboard", "/recruiter/jobs"].includes(pathname) && (
              <Link href="/recruiter/jobs/new" className={styles.quickAction}>
                <Plus size={15} aria-hidden="true" />
                <span>Đăng tin mới</span>
              </Link>
            )}
            {role === "RECRUITER" && <NotificationBell />}
            <Badge tone={role === "ADMIN" ? "danger" : "primary"}>{PORTAL_TITLE[role]}</Badge>
            <AccountMenu session={session} />
          </div>
        </header>
        <main className={styles.main} key={pathname}>
          {children}
        </main>
        <PortalCommandPalette role={role} open={paletteOpen} onClose={() => setPaletteOpen(false)} />
      </div>
    </div>
  );
}

export function PortalForbidden() {
  const session = useSession();
  return (
    <main className={styles.messagePage}>
      <div className={styles.messageCode}>403</div>
      <h1>Không có quyền truy cập</h1>
      <p>
        Tài khoản hiện tại không được phép mở khu vực này. Hãy quay về không gian phù hợp với vai trò của bạn.
      </p>
      <div className={styles.messageActions}>
        <Button href={session ? homeOf(session.role) : "/login"}>Về trang phù hợp</Button>
        <Button href="/" variant="secondary">
          Trang chủ
        </Button>
      </div>
    </main>
  );
}

export function PortalFailure({ retry }) {
  return (
    <section className={styles.messagePage} aria-label="Lỗi tải trang">
      <div className={styles.messageCode}>!</div>
      <h1>Không thể tải trang</h1>
      <p>Đã xảy ra lỗi ngoài dự kiến. Thử tải lại nội dung; phiên và dữ liệu đã lưu không bị thay đổi.</p>
      <div className={styles.messageActions}>
        <Button onClick={retry}>Thử lại</Button>
        <Button href="/" variant="secondary">
          Trang chủ
        </Button>
      </div>
    </section>
  );
}

export function PortalNotFound({ role }) {
  return (
    <section className={styles.messagePage} aria-label="Không tìm thấy trang">
      <div className={styles.messageCode}>404</div>
      <h1>Không tìm thấy trang</h1>
      <p>
        Đường dẫn này không tồn tại trong {role === "ADMIN" ? "khu vực quản trị" : "không gian tuyển dụng"}.
      </p>
      <div className={styles.messageActions}>
        <Button href={homeOf(role)}>Về tổng quan</Button>
        <Button href="/" variant="secondary">
          Trang chủ
        </Button>
      </div>
    </section>
  );
}

export function PortalLoading() {
  return (
    <div className={styles.loadingPage} role="status" aria-live="polite" aria-label="Đang tải nội dung">
      <span className="sr-only">Đang tải nội dung</span>
      <div className={styles.loadingTitle} aria-hidden="true" />
      <div className={styles.loadingText} aria-hidden="true" />
      <div className={styles.loadingStats} aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </div>
      <div className={styles.loadingPanel} aria-hidden="true" />
    </div>
  );
}
