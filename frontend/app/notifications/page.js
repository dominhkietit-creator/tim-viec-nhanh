import { Suspense } from "react";
import CandidateNotificationsHub from "@/components/CandidateNotificationsHub";

export const metadata = {
  title: "Thông báo & Lời mời — Tìm Việc Nhanh",
};

export default function NotificationsPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-12 text-sm text-slate-500">
          Đang tải thông báo…
        </main>
      }
    >
      <CandidateNotificationsHub />
    </Suspense>
  );
}
