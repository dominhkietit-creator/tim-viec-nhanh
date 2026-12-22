import { Suspense } from "react";
import BackendAiStudio from "@/components/BackendAiStudio";
import "../stitch.css";
import "../my-jobs/candidate-workspace.css";
import "../candidate-design.css";
import styles from "./studio.module.css";

export const metadata = {
  title: "Trợ lý AI — Tìm Việc Nhanh",
};

export default function AiStudioPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-10 sm:px-6 lg:px-8">
          <div className="h-48 animate-pulse rounded-3xl border border-line bg-surface" />
        </main>
      }
    >
      <div className={styles.studio}>
        <BackendAiStudio />
      </div>
    </Suspense>
  );
}
