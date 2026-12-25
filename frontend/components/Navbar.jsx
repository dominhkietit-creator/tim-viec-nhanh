"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Briefcase,
  Building2,
  ChevronDown,
  FileText,
  Heart,
  LogOut,
  Menu,
  Search,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { TimViecNhanhLogo } from "./Icons";
import { homeOf, logout, useStore } from "@/lib/store";
import NotificationBell from "./NotificationBell";
import { initials, ROLE_LABEL } from "@/lib/format";

const NAV_ITEMS = [
  { href: "/jobs", label: "Việc làm", icon: Search },
  { href: "/companies", label: "Công ty", icon: Building2 },
  { href: "/cv-templates", label: "Mẫu CV", icon: FileText },
  { href: "/ai-studio", label: "Trợ lý AI", icon: Sparkles },
  { href: "/my-jobs", label: "Việc của tôi", icon: Briefcase },
];

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const session = useStore((s) => s.session);
  const ready = useStore((s) => s.ready);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState("");
  const menuRef = useRef(null);
  const showAvatar = Boolean(session?.avatarUrl && failedAvatarUrl !== session.avatarUrl);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [mobileOpen]);

  useEffect(() => {
    if (!profileOpen) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") setProfileOpen(false);
    };
    const onClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [profileOpen]);

  const handleLogout = async () => {
    setProfileOpen(false);
    setMobileOpen(false);
    await logout();
    router.push("/login");
  };

  return (
    <header
      className={`sticky top-0 z-40 border-b bg-white/95 backdrop-blur-md transition-[border-color,box-shadow] duration-150 ${
        scrolled ? "border-slate-200 shadow-xs" : "border-slate-200/80"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-[1320px] items-center justify-between gap-2 px-4 sm:px-5 xl:gap-4 xl:px-8">
        {/* Brand (click navigates Home /) */}
        <Link href="/" className="group flex shrink-0 items-center gap-2 whitespace-nowrap">
          <TimViecNhanhLogo className="h-8 w-8 shrink-0 transition-transform duration-150 group-hover:scale-105 xl:h-9 xl:w-9" />
          <span className="text-lg font-extrabold tracking-tight leading-none whitespace-nowrap xl:text-[20px]">
            <span className="text-[#12263F]">Tìm Việc</span>{" "}
            <span className="text-brand-red">Nhanh</span>
          </span>
        </Link>

        {/* Desktop Navigation — strictly single-line, zero wrapping */}
        <nav className="hidden lg:flex items-center gap-0.5 xl:gap-1" aria-label="Điều hướng chính">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const isAi = item.href === "/ai-studio";
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-2 text-[13px] font-semibold leading-none transition-[background-color,color,box-shadow,transform] duration-150 active:scale-[0.98] xl:px-3.5 xl:text-sm ${
                  active
                    ? isAi
                      ? "bg-violet-600 text-white shadow-sm shadow-violet-600/25"
                      : "bg-brand-blue text-white shadow-sm shadow-brand-blue/30"
                    : isAi
                      ? "text-violet-700 hover:bg-violet-50"
                      : "text-[#1E334D] hover:bg-brand-blue-soft/80 hover:text-brand-blue-dark"
                }`}
              >
                <Icon
                  className={`size-4 shrink-0 ${
                    active ? "text-white" : isAi ? "text-violet-600" : "text-[#3B5573]"
                  }`}
                  aria-hidden="true"
                />
                <span className="whitespace-nowrap">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Right Actions — strictly single-line, zero wrapping */}
        <div className="flex shrink-0 items-center gap-2" ref={menuRef}>
          <Link
            href="/saved"
            aria-label="Việc làm đã lưu"
            title="Việc làm đã lưu"
            className={`hidden sm:inline-flex size-9 shrink-0 items-center justify-center rounded-full border transition-colors duration-150 ${
              pathname === "/saved"
                ? "border-brand-blue bg-brand-blue-soft text-brand-blue-dark"
                : "border-slate-200 bg-white text-slate-600 hover:border-brand-blue-border hover:bg-brand-blue-soft/50 hover:text-brand-blue-dark"
            }`}
          >
            <Heart className="size-4" aria-hidden="true" />
          </Link>

          {ready && session && <NotificationBell />}

          {ready && session ? (
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setProfileOpen((v) => !v)}
                aria-expanded={profileOpen}
                aria-haspopup="menu"
                aria-label="Menu tài khoản"
                className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-slate-200 bg-white py-1 pl-1 pr-2.5 text-left transition-colors duration-150 hover:border-brand-blue-border hover:bg-slate-50 cursor-pointer"
              >
                {showAvatar ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={session.avatarUrl}
                    alt={session.fullName || session.email || "Ảnh đại diện"}
                    onError={() => setFailedAvatarUrl(session.avatarUrl || "")}
                    className="size-7 shrink-0 rounded-full border border-slate-200 object-cover"
                  />
                ) : (
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-blue text-xs font-bold text-white">
                    {initials(session.fullName || session.email || "U")}
                  </span>
                )}
                <span className="hidden xl:block max-w-[140px] truncate text-xs font-semibold text-slate-800 whitespace-nowrap">
                  {session.fullName || session.email}
                </span>
                <ChevronDown
                  className={`size-3.5 shrink-0 text-slate-400 transition-transform duration-150 ${profileOpen ? "rotate-180" : ""}`}
                  aria-hidden="true"
                />
              </button>

              {profileOpen && (
                <div
                  role="menu"
                  className="tvn-dropdown-in absolute right-0 top-12 z-50 w-60 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg"
                >
                  <div className="flex items-center gap-2.5 border-b border-slate-100 px-3 py-2.5">
                    {showAvatar ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={session.avatarUrl}
                        alt={session.fullName || "Ảnh đại diện"}
                        onError={() => setFailedAvatarUrl(session.avatarUrl || "")}
                        className="size-9 shrink-0 rounded-full border border-slate-200 object-cover"
                      />
                    ) : (
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-blue text-xs font-bold text-white">
                        {initials(session.fullName || session.email || "U")}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">{session.fullName || "Tài khoản"}</p>
                      <p className="truncate text-xs text-slate-500">{session.email}</p>
                      <span className="mt-1 inline-block rounded-md bg-brand-blue-soft px-2 py-0.5 text-[11px] font-semibold text-brand-blue-dark">
                        {ROLE_LABEL[session.role] || session.role}
                      </span>
                    </div>
                  </div>
                  <div className="mt-1 space-y-0.5 text-sm">
                    {session.role === "CANDIDATE" ? (
                      <>
                        <Link
                          href="/profile"
                          onClick={() => setProfileOpen(false)}
                          className="flex items-center gap-2 rounded-lg px-3 py-2 text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                        >
                          <User className="size-4 text-slate-400" aria-hidden="true" />
                          Hồ sơ cá nhân
                        </Link>
                        <Link
                          href="/my-jobs"
                          onClick={() => setProfileOpen(false)}
                          className="flex items-center gap-2 rounded-lg px-3 py-2 text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                        >
                          <Briefcase className="size-4 text-slate-400" aria-hidden="true" />
                          Việc của tôi & CV
                        </Link>
                        <Link
                          href="/saved"
                          onClick={() => setProfileOpen(false)}
                          className="flex items-center gap-2 rounded-lg px-3 py-2 text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                        >
                          <Heart className="size-4 text-slate-400" aria-hidden="true" />
                          Việc làm đã lưu
                        </Link>
                      </>
                    ) : (
                      <Link
                        href={homeOf(session.role)}
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2 rounded-lg px-3 py-2 font-semibold text-brand-blue-dark hover:bg-brand-blue-soft"
                      >
                        <Briefcase className="size-4" aria-hidden="true" />
                        Vào {session.role === "ADMIN" ? "Cổng Quản trị" : "Cổng Nhà tuyển dụng"}
                      </Link>
                    )}
                    <Link
                      href="/pricing"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center justify-between rounded-lg px-3 py-2 text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                    >
                      <span>Gói dịch vụ</span>
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left font-medium text-brand-red hover:bg-brand-red-soft cursor-pointer"
                    >
                      <LogOut className="size-4" aria-hidden="true" />
                      Đăng xuất
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="hidden sm:flex shrink-0 items-center gap-2">
              <Link
                href="/employers"
                className="hidden xl:inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-3 py-2 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
              >
                Nhà tuyển dụng
              </Link>
              <span className="hidden xl:block h-5 w-px bg-slate-200" aria-hidden="true" />
              <Link
                href="/login"
                className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-3 py-2 text-[13px] font-semibold text-[#1E334D] transition-colors hover:bg-slate-100 xl:px-3.5 xl:text-sm"
              >
                Đăng nhập
              </Link>
              <Link
                href="/register"
                className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full bg-brand-blue px-3.5 py-2 text-[13px] font-bold text-white shadow-xs shadow-brand-blue/25 transition-[background-color,transform] duration-150 hover:bg-brand-blue-hover active:scale-[0.97] xl:px-4 xl:text-sm"
              >
                Đăng ký
              </Link>
            </div>
          )}

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 lg:hidden cursor-pointer"
            aria-label="Mở menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Mobile / Tablet Drawer */}
      {mobileOpen && (
        <div className="tvn-dropdown-in border-t border-slate-200 bg-white px-4 pb-5 pt-3 lg:hidden">
          <nav className="grid grid-cols-2 gap-1.5" aria-label="Điều hướng di động">
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold ${
                pathname === "/" ? "bg-brand-blue text-white" : "text-slate-700 hover:bg-slate-50"
              }`}
            >
              <span className="truncate">Trang chủ</span>
            </Link>
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold ${
                    active ? "bg-brand-blue text-white" : "text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
            <Link
              href="/saved"
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold ${
                pathname === "/saved" ? "bg-brand-blue text-white" : "text-slate-700 hover:bg-slate-50"
              }`}
            >
              <span className="truncate">Việc làm đã lưu</span>
            </Link>
            <Link
              href="/employers"
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold ${
                pathname === "/employers" ? "bg-brand-blue text-white" : "text-slate-700 hover:bg-slate-50"
              }`}
            >
              <span className="truncate">Nhà tuyển dụng</span>
            </Link>
          </nav>
          <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3">
            {session ? (
              <>
                <Link
                  href={session.role === "CANDIDATE" ? "/profile" : homeOf(session.role)}
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 rounded-xl border border-slate-200 py-2.5 text-center text-xs font-semibold text-slate-800"
                >
                  {session.fullName || "Tài khoản"}
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-xl bg-brand-red-soft px-4 py-2.5 text-xs font-semibold text-brand-red"
                >
                  Đăng xuất
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 rounded-xl border border-slate-200 py-2.5 text-center text-xs font-semibold text-slate-800"
                >
                  Đăng nhập
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 rounded-xl bg-brand-blue py-2.5 text-center text-xs font-bold text-white"
                >
                  Đăng ký
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
