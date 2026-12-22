"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  TimViecNhanhLogo,
  HomeIcon,
  SearchIcon,
  SparklesIcon,
  ClipboardIcon,
  HeartIcon,
  BellIcon,
  ChevronDownIcon,
  MenuIcon,
  CloseIcon,
} from "./Icons";

const NAV_ITEMS = [
  { href: "/", label: "Trang chủ", icon: HomeIcon },
  { href: "/jobs", label: "Tìm việc nhanh", icon: SearchIcon },
  { href: "/ai-studio", label: "Trợ lý AI", icon: SparklesIcon, badge: "Mới" },
  { href: "/my-jobs", label: "Việc của tôi", icon: ClipboardIcon },
  { href: "/saved", label: "Lưu việc", icon: HeartIcon },
  { href: "/notifications", label: "Thông báo", icon: BellIcon, count: 3 },
];

export default function Navbar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-surface/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1320px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Left Brand: Tìm Việc Nhanh */}
        <Link href="/" className="flex shrink-0 items-center gap-2.5 group">
          <TimViecNhanhLogo className="h-9 w-9 transition-transform duration-200 group-hover:scale-105" />
          <span className="text-[22px] font-extrabold tracking-tight leading-none">
            <span className="text-[#12263F]">Tìm Việc</span>{" "}
            <span className="text-brand-red">Nhanh</span>
          </span>
        </Link>

        {/* Center Navigation Pills matching mockup */}
        <nav className="hidden lg:flex items-center gap-1.5" aria-label="Điều hướng chính">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-all ${
                  active
                    ? "bg-brand-blue text-white shadow-sm shadow-brand-blue/30"
                    : "text-[#1E334D] hover:bg-brand-blue-soft/70 hover:text-brand-blue-dark"
                }`}
              >
                <Icon
                  className={`h-4 w-4 ${
                    active ? "text-white" : "text-[#3B5573]"
                  }`}
                />
                <span>{item.label}</span>

                {item.badge && (
                  <span className="absolute -right-1 -top-1.5 rounded-full bg-brand-red px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-white shadow-xs">
                    {item.badge}
                  </span>
                )}

                {item.count && (
                  <span className="ml-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-red px-1 text-[11px] font-extrabold leading-none text-white">
                    {item.count}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Right User Profile Avatar + Quick Menu */}
        <div className="relative flex items-center gap-2">
          <button
            type="button"
            onClick={() => setProfileOpen((prev) => !prev)}
            className="hidden sm:inline-flex items-center gap-2 rounded-full border border-line bg-canvas p-1 pr-2.5 transition-colors hover:border-brand-blue-border hover:bg-surface cursor-pointer"
            aria-label="Menu tài khoản"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-brand-blue to-[#1A658C] text-xs font-extrabold text-white ring-2 ring-brand-blue-soft">
              MA
            </div>
            <ChevronDownIcon className="h-4 w-4 text-ink-secondary" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 top-13 z-50 w-56 rounded-2xl border border-line bg-surface p-2 shadow-xl">
              <div className="border-b border-line px-3 py-2.5">
                <p className="text-sm font-extrabold text-ink">Nguyễn Minh Anh</p>
                <p className="text-xs text-ink-muted">Sinh viên · Gói Free</p>
              </div>
              <div className="mt-1 space-y-0.5 text-sm">
                <Link
                  href="/my-jobs"
                  onClick={() => setProfileOpen(false)}
                  className="block rounded-xl px-3 py-2 font-semibold text-ink-secondary hover:bg-brand-blue-soft hover:text-brand-blue-dark"
                >
                  Hồ sơ & CV của tôi
                </Link>
                <Link
                  href="/recruiter"
                  onClick={() => setProfileOpen(false)}
                  className="block rounded-xl px-3 py-2 font-semibold text-ink-secondary hover:bg-brand-blue-soft hover:text-brand-blue-dark"
                >
                  Cổng Nhà tuyển dụng
                </Link>
                <Link
                  href="/pricing"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center justify-between rounded-xl px-3 py-2 font-semibold text-ink-secondary hover:bg-brand-blue-soft hover:text-brand-blue-dark"
                >
                  <span>Nâng cấp gói Pro</span>
                  <span className="rounded-full bg-brand-red px-1.5 py-0.5 text-[10px] font-bold text-white">
                    HOT
                  </span>
                </Link>
                <Link
                  href="/auth"
                  onClick={() => setProfileOpen(false)}
                  className="block rounded-xl px-3 py-2 font-semibold text-brand-red hover:bg-brand-red-soft"
                >
                  Đăng nhập / Đổi tài khoản
                </Link>
              </div>
            </div>
          )}

          {/* Mobile Hamburger */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex items-center justify-center rounded-xl border border-line bg-canvas p-2 text-ink lg:hidden"
            aria-label="Mở menu"
          >
            {mobileOpen ? <CloseIcon className="h-5 w-5" /> : <MenuIcon className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="border-t border-line bg-surface px-4 pb-5 pt-3 lg:hidden">
          <div className="grid grid-cols-2 gap-2">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold ${
                    active
                      ? "bg-brand-blue text-white"
                      : "bg-canvas text-ink-secondary hover:bg-brand-blue-soft"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span className="truncate">{item.label}</span>
                  {item.count && (
                    <span className="ml-auto rounded-full bg-brand-red px-1.5 py-0.5 text-[10px] font-bold text-white">
                      {item.count}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
          <div className="mt-3 flex items-center gap-2 border-t border-line pt-3">
            <Link
              href="/recruiter"
              onClick={() => setMobileOpen(false)}
              className="flex-1 rounded-xl border border-line bg-canvas py-2 text-center text-xs font-bold text-ink"
            >
              Nhà tuyển dụng
            </Link>
            <Link
              href="/pricing"
              onClick={() => setMobileOpen(false)}
              className="flex-1 rounded-xl bg-brand-red py-2 text-center text-xs font-bold text-white"
            >
              Gói Pro / B2B
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
