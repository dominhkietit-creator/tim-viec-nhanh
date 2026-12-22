"use client";

import Link from "next/link";
import { ArrowUpRight, Bookmark, BriefcaseBusiness, ChevronDown, Compass, Menu, UserRound } from "lucide-react";
import { homeOf, logout, useStore } from "@/lib/store";

const links = [
  ["/jobs", "Việc làm"], ["/companies", "Công ty"], ["/cv-templates", "Mẫu CV"], ["/ai-studio", "Trợ lý AI"],
];
const account = [
  ["/my-jobs", "CV và ứng tuyển"], ["/saved", "Việc đã lưu"],
  ["/notifications", "Lời mời tuyển dụng"], ["/profile", "Hồ sơ cá nhân"],
];

export function CandidateBrand() {
  return <Link className="career-brand" href="/">
    <span><Compass size={22} aria-hidden="true" /></span>Tìm Việc Nhanh
  </Link>;
}

export default function CandidateHeader({ path }) {
  const session = useStore((state) => state.session);
  const current = (href) => path === href || path.startsWith(href + "/") ? "page" : undefined;
  const primaryLinks = links.map(([href, label]) => <Link key={href} href={href} aria-current={current(href)}>{label}</Link>);

  return <header className="career-header">
    <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3">Đến nội dung chính</a>
    <div className="career-wrap career-header-inner">
      <CandidateBrand />
      <nav className="career-main-nav" aria-label="Điều hướng chính">{primaryLinks}</nav>
      <div className="career-header-actions">
        <Link className="career-employer" href="/employers">Nhà tuyển dụng <ArrowUpRight size={15} aria-hidden="true" /></Link>
        {!session && <Link className="career-signin" href="/login">Đăng nhập</Link>}
        <details className="career-menu" data-session={Boolean(session)} onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.currentTarget.open = false;
            event.currentTarget.querySelector("summary").focus();
          }
        }}>
          <summary aria-label="Điều hướng và tài khoản">
            <Menu className="career-menu-mobile" size={22} aria-hidden="true" />
            <UserRound className="career-menu-desktop" size={17} aria-hidden="true" />
            <ChevronDown className="career-menu-desktop" size={14} aria-hidden="true" />
          </summary>
          <nav aria-label="Điều hướng và tài khoản" onClick={(event) => {
            if (event.target.closest("a,button")) event.currentTarget.parentElement.open = false;
          }}>
            <div className="career-menu-mobile career-menu-links">
              {primaryLinks}
              <Link href="/employers"><BriefcaseBusiness size={16} aria-hidden="true" />Nhà tuyển dụng</Link>
            </div>
            {session ? <>
              {session.role === "CANDIDATE" ? account.map(([href, label]) => <Link key={href} href={href} aria-current={current(href)}>{label}</Link>) :
                <Link href={homeOf(session.role)}>Khu vực làm việc</Link>}
              <button type="button" onClick={() => logout()}>Đăng xuất</button>
            </> : <>
              <Link href="/saved"><Bookmark size={16} aria-hidden="true" />Việc đã lưu</Link>
              <Link href="/login">Đăng nhập</Link><Link href="/register">Đăng ký</Link>
            </>}
          </nav>
        </details>
      </div>
    </div>
  </header>;
}
