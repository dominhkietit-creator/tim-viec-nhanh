import { Suspense } from "react";
import CvBuilderWorkspace from "@/components/cv-builder/CvBuilderWorkspace";

export const metadata = {
  title: "CV Builder V2 — Tạo & Chỉnh sửa CV chuyên nghiệp",
  description: "Trình xây dựng CV trực quan khổ A4 với 12 mẫu chuyên nghiệp, kéo thả mục, hoàn tác/làm lại và xuất PDF sắc nét.",
};

export default function CvBuilderPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[70vh] items-center justify-center text-sm text-slate-500" role="status">
          Đang khởi tạo CV Builder V2…
        </div>
      }
    >
      <CvBuilderWorkspace />
    </Suspense>
  );
}
