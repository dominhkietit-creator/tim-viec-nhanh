import { Suspense } from "react";
import RecruiterInterviewsClient from "./page-client";

export const metadata = {
  title: "Lịch phỏng vấn | Nhà tuyển dụng | Tìm Việc Nhanh",
};

export default function RecruiterInterviewsPage() {
  return (
    <Suspense fallback={null}>
      <RecruiterInterviewsClient />
    </Suspense>
  );
}
