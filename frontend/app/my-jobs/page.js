import { Suspense } from "react";
import CandidateWorkspace from "@/components/CandidateWorkspace";

export const metadata = { title: "Hồ sơ và đơn ứng tuyển", robots: { index: false, follow: false } };

export default function MyJobsPage() {
  return <Suspense fallback={<main id="main" className="candidate-workspace"><div className="candidate-frame"><p role="status">Đang tải hồ sơ…</p></div></main>}><CandidateWorkspace /></Suspense>;
}
