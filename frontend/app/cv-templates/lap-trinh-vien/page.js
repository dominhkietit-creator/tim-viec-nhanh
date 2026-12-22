import { Suspense } from "react";
import { FileText } from "lucide-react";
import CareerPage from "@/components/CareerPage";
import DeveloperCvBuilder from "@/components/DeveloperCvBuilder";
import { publicCvTemplates } from "@/lib/public-data";

export const metadata = { title: "Mẫu CV Lập trình viên tiếng Việt" };

async function Builder() {
  let templates;
  try {
    templates = await publicCvTemplates();
  } catch {
    return <p role="status">Chưa thể tải mẫu CV. Vui lòng tải lại trang.</p>;
  }
  const template = templates.find(({ slug, isPremium }) => slug === "lap-trinh-vien-tieng-viet" && !isPremium);
  return template ? <DeveloperCvBuilder template={template} /> : <p>Mẫu CV hiện chưa khả dụng.</p>;
}

export default function DeveloperCvPage() {
  return <CareerPage icon={FileText} title="CV Lập trình viên tiếng Việt">
    <Suspense fallback={<p role="status">Đang tải mẫu CV…</p>}><Builder /></Suspense>
  </CareerPage>;
}
