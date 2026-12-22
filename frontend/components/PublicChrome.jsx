"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import CandidateHeader, { CandidateBrand } from "./StitchHeader";

const candidateRoutes = new Set([
  "/", "/jobs", "/companies", "/cv-templates", "/ai-studio", "/tools", "/career", "/help",
  "/my-jobs", "/saved", "/notifications", "/profile", "/pricing", "/pricing/result",
  "/register", "/forgot-password",
]);

const footerGroups = [
  ["Khám phá", [["/jobs", "Việc làm"], ["/companies", "Công ty"], ["/career", "Cẩm nang nghề nghiệp"]]],
  ["Chuẩn bị ứng tuyển", [["/cv-templates", "Mẫu CV"], ["/tools", "Công cụ ứng tuyển"], ["/ai-studio", "Trợ lý AI"]]],
  ["Tìm Việc Nhanh", [["/help", "Trung tâm hỗ trợ"], ["/pricing", "Gói dịch vụ"], ["/employers", "Nhà tuyển dụng"]]],
];

export default function PublicChrome({ position, children }) {
  const path = usePathname();
  if (!candidateRoutes.has(path) && !path.startsWith("/jobs/")) return children;
  if (["/register", "/forgot-password"].includes(path)) return null;
  if (position === "header") return <CandidateHeader key={path} path={path} />;
  if (path.endsWith("/apply")) return null;

  return <footer className="career-footer">
    <div className="career-wrap career-footer-grid">
      <CandidateBrand />
      <nav aria-label="Liên kết cuối trang">
        {footerGroups.map(([title, links]) => <div key={title}>
          <h2>{title}</h2>
          {links.map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}
        </div>)}
      </nav>
    </div>
  </footer>;
}
