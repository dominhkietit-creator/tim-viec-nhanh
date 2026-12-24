import { Suspense } from "react";
import CandidateWorkspace from "@/components/CandidateWorkspace";

export const metadata = {
  title: "Việc của tôi & CV — Tìm Việc Nhanh",
};

export default function MyJobsPage() {
  return (
    <Suspense fallback={<main className="mx-auto w-full max-w-7xl flex-1 px-4 py-12 text-sm text-slate-500">Đang tải hồ sơ…</main>}>
      <CandidateWorkspace />
    </Suspense>
  );
}
