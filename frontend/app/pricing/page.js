import { Suspense } from "react";
import Pricing from "@/components/Pricing";
export const metadata = {
  title: "Gói dịch vụ", description: "Xem giá, thời hạn và quyền lợi các gói dành cho ứng viên và nhà tuyển dụng.",
  alternates: { canonical: "/pricing" },
};
export default function Page() {
  return <Suspense fallback={<p className="tvn-wrap py-10">Đang tải các gói…</p>}><Pricing /></Suspense>;
}
