import EmployersLandingClient from "@/components/EmployersLandingClient";

export const metadata = {
  title: "Dành cho Nhà tuyển dụng — Tìm Việc Nhanh",
  description:
    "Quản lý tin tuyển dụng, sàng lọc ứng viên với ATS Kanban, đặt lịch phỏng vấn và theo dõi thư mời nhận việc tập trung.",
  alternates: { canonical: "/employers" },
};

export default function EmployersPage() {
  return <EmployersLandingClient />;
}
