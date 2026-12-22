import Link from "next/link";
import { ArrowRight, Bookmark, FileText, Mail, Sparkles, UserRound } from "lucide-react";

const destinations = [
  ["/my-jobs", "CV và ứng tuyển", FileText],
  ["/saved", "Việc đã lưu", Bookmark],
  ["/notifications", "Lời mời", Mail],
  ["/profile", "Hồ sơ cá nhân", UserRound],
  ["/ai-studio", "Trợ lý AI", Sparkles],
];

export default function CandidatePage({ title, current, description, name, navigation = true, children }) {
  const Icon = destinations.find(([href]) => href === current)?.[2] ?? UserRound;
  return <main id="main" className="candidate-workspace">
    <div className="candidate-frame" data-navigation={navigation}>
      {navigation && <aside className="candidate-sidebar">
        <div className="candidate-sidebar-label">Khu vực ứng viên</div>
        <nav className="candidate-destinations" aria-label="Khu vực ứng viên">
          {destinations.map(([href, label, DestinationIcon]) => <Link key={href} href={href} aria-current={current === href ? "page" : undefined}>
            <DestinationIcon size={18} aria-hidden="true" />{label}
          </Link>)}
        </nav>
        <Link href="/jobs" className="candidate-sidebar-search">Khám phá việc làm <ArrowRight size={16} aria-hidden="true" /></Link>
      </aside>}
      <div className="candidate-body">
      <header className="candidate-heading">
        <span className="career-icon"><Icon size={24} aria-hidden="true" /></span>
        <div>
          <h1>{title}</h1>
          {(name || description) && <p>{name ? `Xin chào, ${name}` : description}</p>}
        </div>
      </header>
      <div className="candidate-content">{children}</div>
      </div>
    </div>
  </main>;
}

export function CandidateState({ icon: Icon, title, detail, href, action }) {
  return <section className="candidate-panel career-state">
    <span className="career-icon"><Icon size={24} aria-hidden="true" /></span>
    <h2>{title}</h2>
    {detail && <p>{detail}</p>}
    {href && <Link href={href} className="tvn-primary">{action}<ArrowRight size={16} aria-hidden="true" /></Link>}
  </section>;
}
