import HelpCenterClient from "@/components/HelpCenterClient";

export const metadata = {
  title: "Trung tâm hỗ trợ — Tìm Việc Nhanh",
  description:
    "Tìm kiếm nhanh hướng dẫn về tài khoản, hồ sơ ứng viên, CV Builder, ứng tuyển, quyền riêng tư, nhà tuyển dụng và gói dịch vụ.",
  alternates: { canonical: "/help" },
};

export default function HelpPage() {
  return <HelpCenterClient />;
}
