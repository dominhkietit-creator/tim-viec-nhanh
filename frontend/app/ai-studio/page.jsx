import { Suspense } from "react";
import BackendAiStudio from "@/components/BackendAiStudio";

export const metadata = { title: "Trợ lý AI", robots: { index: false, follow: false } };

export default function AiStudioPage() {
  return <Suspense fallback={<p className="tvn-wrap py-10">Đang tải trợ lý AI…</p>}><BackendAiStudio /></Suspense>;
}

