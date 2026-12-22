"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ArrowUpRight, ChevronDown, Menu, X } from "lucide-react";
import { Logo } from "./logo";
import { homeOf, logout, useStore } from "@/lib/store";
import { portalGroups } from "@/lib/portal-navigation";

export default function Navbar() {
  const path = usePathname();
  const session = useStore((state) => state.session);
  const ready = useStore((state) => state.ready);
  const [menu, setMenu] = useState({ path: "", mobile: false, group: null });
  const open = menu.path === path && menu.mobile;
  const activeGroup = menu.path === path ? menu.group : null;
  const close = () => setMenu({ path, mobile: false, group: null });

  return <header className="portal-header" onKeyDown={(event) => {
    if (event.key !== "Escape") return;
    if (activeGroup !== null) {
      document.getElementById("portal-group-trigger-" + activeGroup)?.focus();
      setMenu({ path, mobile: open, group: null });
    } else if (open) {
      document.getElementById("portal-menu-trigger")?.focus();
      close();
    }
  }}>
    <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3">Đến nội dung chính</a>
    <div className="tvn-wrap portal-header-inner">
      <Logo />
      <button id="portal-menu-trigger" type="button" aria-label={open ? "Đóng menu" : "Mở menu"} aria-expanded={open} aria-controls="main-nav" onClick={() => setMenu({ path, mobile: !open, group: null })} className="tvn-secondary xl:hidden">
        {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
      </button>
      <nav id="main-nav" aria-label="Điều hướng chính" className={open ? "portal-nav portal-nav-open" : "portal-nav"}>
        {portalGroups.map(([label, links], index) => <div className="portal-nav-group" key={label} onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget) && activeGroup === index) setMenu({ path, mobile: open, group: null });
        }}>
          <button id={"portal-group-trigger-" + index} type="button" aria-expanded={activeGroup === index} aria-controls={"portal-group-" + index} className="portal-nav-link" onClick={() => setMenu({ path, mobile: open, group: activeGroup === index ? null : index })}>
            {label}<ChevronDown className="size-3.5" aria-hidden />
          </button>
          <ul id={"portal-group-" + index} className="portal-dropdown" hidden={activeGroup !== index}>
            {links.map(([href, title, description]) => <li key={href}><Link href={href} aria-current={path === href ? "page" : undefined} onClick={close}><strong>{title}</strong><span>{description}</span></Link></li>)}
          </ul>
        </div>)}
        <Link href="/employers" className="portal-nav-link" onClick={close}>Nhà tuyển dụng <ArrowUpRight className="size-3.5" aria-hidden /></Link>
        <div className="portal-nav-account">
          {session ? <>
            {session.role !== "CANDIDATE" && <Link href={homeOf(session.role)} onClick={close} className="portal-nav-link">Khu vực làm việc</Link>}
            <Link href="/profile" className="portal-button portal-button-outline" onClick={close}>{session.fullName}</Link>
            <button type="button" className="portal-nav-link" onClick={() => { logout(); close(); }}>Đăng xuất</button>
          </> : <>
            <Link href="/login" className="portal-button portal-button-outline" onClick={close}>Đăng nhập</Link>
            <Link href="/register" className="portal-button" onClick={close}>Đăng ký</Link>
          </>}
          {!ready && <span className="sr-only" role="status">Đang xác thực phiên</span>}
        </div>
      </nav>
    </div>
  </header>;
}
