import { Suspense } from "react";
import CandidateOffers from "@/components/CandidateOffers";

export const metadata = {
  title: "Thư mời nhận việc — Tìm Việc Nhanh",
};

export default function CandidateOffersPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-12 text-sm text-slate-500">
          Đang tải thư mời nhận việc…
        </main>
      }
    >
      <CandidateOffers />
    </Suspense>
  );
}
