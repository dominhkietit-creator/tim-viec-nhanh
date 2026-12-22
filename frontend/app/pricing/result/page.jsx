import { Suspense } from "react";
import PaymentResult from "@/components/PaymentResult";

export const metadata = { title: "Trạng thái thanh toán", robots: { index: false, follow: false } };

export default function Page() {
  return <Suspense fallback={<p className="tvn-wrap py-9">Đang tải đơn…</p>}><PaymentResult /></Suspense>;
}

