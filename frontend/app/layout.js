import "./globals.css";
import "./stitch.css";
import PublicChrome from "@/components/PublicChrome";
import "./my-jobs/candidate-workspace.css";
import "./candidate-design.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import HideOnRoutes from "@/components/HideOnRoutes";
import { Providers } from "@/components/providers";
import { siteUrl } from "@/lib/public-data";

export const metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Tìm Việc Nhanh | Việc làm và luyện phỏng vấn AI", template: "%s | Tìm Việc Nhanh" },
  description:
    "Tìm việc làm, quản lý CV, ứng tuyển và luyện phỏng vấn theo tin tuyển dụng với trợ lý AI.",
  openGraph: { type: "website", locale: "vi_VN", siteName: "Tìm Việc Nhanh" },
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="vi"
      className="h-full antialiased"
    >
      <body className="min-h-full flex flex-col bg-canvas text-ink selection:bg-brand-blue/20 selection:text-brand-blue-dark">
        <Providers>
          <HideOnRoutes prefixes={["/admin", "/login", "/recruiter"]}>
            <PublicChrome position="header"><Navbar /></PublicChrome>
          </HideOnRoutes>

          <div className="flex-1 flex flex-col">{children}</div>
          <HideOnRoutes prefixes={["/admin", "/login", "/recruiter"]}>
            <PublicChrome position="footer"><Footer /></PublicChrome>
          </HideOnRoutes>
        </Providers>
      </body>
    </html>
  );
}
