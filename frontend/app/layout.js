import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import HideOnRoutes from "@/components/HideOnRoutes";

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700", "800"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
});

export const metadata = {
  title: "JobConnect — Tìm Việc Nhanh | Trợ lý nghề nghiệp AI cho sinh viên",
  description:
    "Phân tích CV, đối sánh việc làm có giải thích, luyện phỏng vấn theo JD và kết nối doanh nghiệp hai chiều an toàn.",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="vi"
      className={`${plusJakartaSans.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-canvas text-ink selection:bg-brand-blue/20 selection:text-brand-blue-dark">
        <HideOnRoutes prefixes={["/admin", "/login", "/recruiter"]}>
          <Navbar />
        </HideOnRoutes>

        <div className="flex-1 flex flex-col">{children}</div>
        <HideOnRoutes prefixes={["/admin", "/login", "/recruiter"]}>
          <Footer />
        </HideOnRoutes>
      </body>
    </html>
  );
}
