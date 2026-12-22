import { Suspense } from "react";
import Link from "next/link";
import { ArrowUpRight, LayoutTemplate, LockKeyhole } from "lucide-react";
import CareerPage from "@/components/CareerPage";
import { publicCvTemplates } from "@/lib/public-data";

export const metadata = {
  title: "Mẫu CV và tạo CV trực tuyến",
  description: "Khám phá các mẫu CV đang hoạt động và tạo hồ sơ ứng tuyển trên Tìm Việc Nhanh.",
  alternates: { canonical: "/cv-templates" },
};

async function Templates() {
  let templates;
  try { templates = await publicCvTemplates(); }
  catch { return <p role="status">Chưa thể tải mẫu CV. Vui lòng thử lại sau.</p>; }
  if (!templates.length) return <p>Chưa có mẫu CV đang hoạt động.</p>;
  return <ul className="portal-shortcuts">
    {templates.map((template) => {
      const { accent, layout } = template.layoutConfig ?? {};
      return <li className="portal-shortcut career-template" key={template.id}>
        <div className="career-template-preview" data-layout={layout} style={/^#[\da-f]{6}$/i.test(accent) ? { "--template-accent": accent } : undefined} aria-hidden="true">
          <span><i /><i /><i /><i /><i /><i /></span>
        </div>
        <h2>{template.name}</h2>
        {template.isPremium ? <p className="flex items-center gap-2"><LockKeyhole className="size-4" aria-hidden /> Mẫu Premium</p> :
          <Link className="portal-text-link mt-3" href={template.slug === "lap-trinh-vien-tieng-viet" ? "/cv-templates/lap-trinh-vien" : "/my-jobs?template=" + template.id + "&section=cv#cv"}>Dùng mẫu này <ArrowUpRight size={16} aria-hidden="true" /></Link>}
      </li>;
    })}
  </ul>;
}

export default function TemplatesPage() {
  return <CareerPage icon={LayoutTemplate} title="Mẫu CV" description={<>Chọn mẫu để tạo CV trực tuyến hoặc <Link href="/my-jobs?section=cv#cv" className="portal-text-link">tải CV của bạn lên</Link>.</>}>
    <Suspense fallback={<p role="status">Đang tải mẫu CV…</p>}><Templates /></Suspense>
  </CareerPage>;
}
