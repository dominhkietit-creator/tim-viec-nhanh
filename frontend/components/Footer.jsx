import Link from "next/link";
import { Logo } from "./logo";
import { portalGroups } from "@/lib/portal-navigation";

export default function Footer() {
  return <footer className="portal-footer">
    <div className="tvn-wrap portal-footer-grid">
      <div><Logo /><p>Tìm việc, chuẩn bị CV và luyện phỏng vấn theo vị trí bạn quan tâm.</p><Link href="/employers">Dành cho nhà tuyển dụng</Link></div>
      {portalGroups.map(([title, links]) => <nav aria-label={title} key={title}>
        <h2>{title}</h2>
        <ul>{links.map(([href, label]) => <li key={href}><Link href={href}>{label}</Link></li>)}</ul>
      </nav>)}
    </div>
  </footer>;
}
