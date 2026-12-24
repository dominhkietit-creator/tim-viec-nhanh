import { Suspense } from "react";
import CandidateOverview from "@/components/CandidateOverview";

export const metadata = {
  title: "Tổng quan ứng viên — Tìm Việc Nhanh",
};

export default function CandidateOverviewPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-12 text-sm text-slate-500">
          Đang tải tổng quan…
        </main>
      }
    >
      <CandidateOverview />
    </Suspense>
  );
}
