import { Suspense } from "react";
import Profile from "@/components/Profile";

export const metadata = {
  title: "Hồ sơ cá nhân — Tìm Việc Nhanh",
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-12 text-sm text-slate-500">
          Đang tải hồ sơ cá nhân…
        </main>
      }
    >
      <Profile />
    </Suspense>
  );
}
