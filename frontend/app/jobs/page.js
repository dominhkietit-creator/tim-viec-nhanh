import { Suspense } from "react";
import JobsExplorer from "@/components/JobsExplorer";

export const metadata = {
  title: "Tìm việc làm — Tìm Việc Nhanh",
};

export default function JobsPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-12 sm:px-6 lg:px-8">
          <div className="h-40 animate-pulse rounded-3xl bg-surface border border-line" />
        </main>
      }
    >
      <JobsExplorer />
    </Suspense>
  );
}
