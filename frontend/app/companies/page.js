import { Suspense } from "react";
import CompaniesDirectoryClient from "@/components/CompaniesDirectoryClient";

export const metadata = {
  title: "Doanh nghiệp đang tuyển dụng — Tìm Việc Nhanh",
};

export default function CompaniesPage() {
  return (
    <Suspense fallback={<main className="mx-auto w-full max-w-7xl flex-1 px-4 py-12 text-sm text-slate-500">Đang tải danh bạ doanh nghiệp…</main>}>
      <CompaniesDirectoryClient />
    </Suspense>
  );
}
