"use client";
import Link from "next/link";
import { useState } from "react";
import { Menu, X, ArrowRight } from "lucide-react";
import { Logo } from "@/components/logo";
import { Button, Avatar } from "@/components/ui";
import { useSession } from "@/lib/hooks";
import { homeOf } from "@/lib/store";

const LINKS = [
  { href: "/jobs", label: "Việc làm" },
  { href: "/#tinh-nang", label: "Tính năng" },
  { href: "/#quy-trinh", label: "Cách hoạt động" },
  { href: "/plans", label: "Bảng giá" },
];

export function PublicHeader() {
  const session = useSession();
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Logo />
        <nav className="hidden items-center gap-1 md:flex" aria-label="Điều hướng chính">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900">{l.label}</Link>
          ))}
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          {session ? (
            <>
              <Link href={homeOf(session.role)} className="flex items-center gap-2 rounded-xl px-2 py-1 hover:bg-slate-100">
                <Avatar name={session.fullName} size="sm" />
                <span className="text-sm font-medium text-slate-700">{session.fullName}</span>
              </Link>
              <Button href={homeOf(session.role)} size="sm" iconRight={ArrowRight}>Vào trang làm việc</Button>
            </>
          ) : (
            <>
              <Button href="/login" variant="ghost" size="sm">Đăng nhập</Button>
              <Button href="/register" size="sm">Đăng ký miễn phí</Button>
            </>
          )}
        </div>
        <button className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden" onClick={() => setOpen(!open)} aria-label="Mở menu" aria-expanded={open}>
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>
      {open && (
        <div className="border-t border-slate-100 bg-white px-4 pb-4 pt-2 md:hidden">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="block rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">{l.label}</Link>
          ))}
          <div className="mt-3 flex gap-2">
            {session ? (
              <Button href={homeOf(session.role)} className="flex-1">Vào trang làm việc</Button>
            ) : (
              <>
                <Button href="/login" variant="secondary" className="flex-1">Đăng nhập</Button>
                <Button href="/register" className="flex-1">Đăng ký</Button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
