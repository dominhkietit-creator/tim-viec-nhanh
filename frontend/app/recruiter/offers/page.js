import { Suspense } from "react";
import RecruiterOffersClient from "./page-client";

export const metadata = {
  title: "Quản lý Offer | Nhà tuyển dụng | Tìm Việc Nhanh",
};

export default function RecruiterOffersPage() {
  return (
    <Suspense fallback={null}>
      <RecruiterOffersClient />
    </Suspense>
  );
}
