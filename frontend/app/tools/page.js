import Link from "next/link";
import { ArrowUpRight, FileText, GitCompare, MessagesSquare, ScanLine, Sparkles } from "lucide-react";
import CareerPage from "@/components/CareerPage";
import { portalGroups } from "@/lib/portal-navigation";

export const metadata = {
  title: "Công cụ ứng tuyển",
  description: "Công cụ tạo CV, phân tích CV, đối sánh việc làm và luyện phỏng vấn.",
  alternates: { canonical: "/tools" },
};

export default function ToolsPage() {
  const tools = [portalGroups[1][1][1], ...portalGroups[2][1].slice(1)];
  const icons = [FileText, ScanLine, GitCompare, MessagesSquare];
  return <CareerPage icon={Sparkles} title="Công cụ ứng tuyển">
    <div className="portal-shortcuts career-tool-grid">
      {tools.map(([href, title, description], index) => {
        const Icon = icons[index];
        return <Link href={href} className="portal-shortcut" key={href}>
          <span className="career-icon"><Icon size={23} aria-hidden="true" /></span>
          <ArrowUpRight className="career-tile-arrow" size={19} aria-hidden="true" />
          <h2>{title}</h2><p>{description}</p>
        </Link>;
      })}
    </div>
  </CareerPage>;
}
