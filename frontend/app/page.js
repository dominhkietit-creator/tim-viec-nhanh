import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, BookOpen, BriefcaseBusiness, Building2, FileText, Sparkles } from "lucide-react";
import { JobSearch, PublicJobList } from "@/components/PublicJobs";
import { publicJobs } from "@/lib/public-data";

export const metadata = { alternates: { canonical: "/" } };

const shortcuts = [
  ["/companies", "Khám phá công ty", "Xem doanh nghiệp đang tuyển", Building2],
  ["/cv-templates", "Mẫu CV", "Tạo hồ sơ ứng tuyển", FileText],
  ["/ai-studio?tool=interview#interview", "Luyện phỏng vấn AI", "Thực hành theo vị trí", Sparkles],
  ["/career", "Cẩm nang nghề nghiệp", "Chuẩn bị cho bước tiếp theo", BookOpen],
];

async function HomeJobs() {
  let jobs;
  try { jobs = (await publicJobs({ size: "6" })).content; }
  catch { return <div className="st-card st-empty" role="status"><BriefcaseBusiness size={24} aria-hidden="true" /><p>Chưa thể tải việc làm. Vui lòng thử lại sau.</p></div>; }
  if (!jobs.length) return <div className="st-card st-empty"><BriefcaseBusiness size={24} aria-hidden="true" /><p>Chưa có tin tuyển dụng đã xuất bản.</p></div>;
  return <PublicJobList jobs={jobs} />;
}

export default function HomePage() {
  return <main id="main" className="st-root career-home">
    <div className="career-wrap">
      <section className="career-hero" aria-labelledby="home-title">
        <div className="career-hero-copy">
          <h1 id="home-title">Tìm công việc <em>phù hợp với bạn.</em></h1>
          <p>Khám phá cơ hội mới, chuẩn bị CV và tự tin hơn khi bước vào buổi phỏng vấn.</p>
          <JobSearch />
          <div className="st-chips career-popular">
            <span>Tìm nhanh</span>
            <Link href="/jobs?q=Frontend">Frontend</Link>
            <Link href="/jobs?q=Marketing">Marketing</Link>
            <Link href="/jobs?type=REMOTE">Làm việc từ xa</Link>
          </div>
        </div>
        <div className="career-hero-photo">
          <Image src="/images/candidate-career-hero.webp" alt="" fill preload sizes="(max-width: 700px) 92vw, (max-width: 1250px) 38vw, 460px" />
        </div>
      </section>
      <nav className="career-shortcuts" aria-label="Khám phá các công cụ ứng viên">
        {shortcuts.map(([href, title, description, Icon]) => <Link href={href} key={href}>
          <span className="career-icon"><Icon size={21} aria-hidden="true" /></span>
          <span><strong>{title}</strong><small>{description}</small></span>
          <ArrowUpRight className="career-shortcut-arrow" size={17} aria-hidden="true" />
        </Link>)}
      </nav>
      <section className="career-home-jobs" aria-labelledby="home-jobs">
        <div className="career-section-heading">
          <h2 id="home-jobs">Việc làm nổi bật</h2>
          <Link className="st-outline" href="/jobs">Xem tất cả <ArrowRight size={17} aria-hidden="true" /></Link>
        </div>
        <Suspense fallback={<p className="st-card" role="status">Đang tải việc làm…</p>}><HomeJobs /></Suspense>
      </section>
    </div>
  </main>;
}
