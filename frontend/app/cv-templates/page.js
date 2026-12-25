import { Suspense } from "react";
import CvTemplateGallery from "@/components/cv-builder/CvTemplateGallery";
import { publicCvTemplates } from "@/lib/public-data";

export const metadata = {
  title: "Thư viện mẫu CV chuyên nghiệp — Tìm Việc Nhanh",
  description: "Khám phá 12 mẫu CV khổ A4 chuẩn thương mại, chỉnh sửa trực tiếp, kéo thả mục và xuất PDF sắc nét trên Tìm Việc Nhanh.",
  alternates: { canonical: "/cv-templates" },
};

async function GalleryLoader() {
  let templates = [];
  try {
    templates = await publicCvTemplates();
  } catch {
    templates = [];
  }
  return <CvTemplateGallery backendTemplates={Array.isArray(templates) ? templates : []} />;
}

export default function TemplatesPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-12 text-sm text-slate-500" role="status">
          Đang tải thư viện mẫu CV…
        </div>
      }
    >
      <GalleryLoader />
    </Suspense>
  );
}
