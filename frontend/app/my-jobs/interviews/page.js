import { Suspense } from "react";
import CandidateInterviews from "@/components/CandidateInterviews";

export const metadata = {
  title: "Lịch phỏng vấn — Tìm Việc Nhanh",
};

export default function CandidateInterviewsPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-12 text-sm text-slate-500">
          Đang tải lịch phỏng vấn…
        </main>
      }
    >
      <CandidateInterviews />
    </Suspense>
  );
}
