"use client";

import { LoaderCircle } from "lucide-react";
import { Alert, Button } from "@/components/ui";

export function AdminDataStatus({ status, onRetry }) {
  if (status && !status.loading && !status.error) return null;
  if (status?.error) return <Alert tone="danger" title="Không tải được dữ liệu">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <span>{status.error}</span>
      <Button size="sm" variant="secondary" onClick={onRetry}>Thử tải lại</Button>
    </div>
  </Alert>;
  return <div role="status" aria-live="polite" className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600 shadow-sm">
    <LoaderCircle className="size-4 animate-spin text-primary-700" aria-hidden="true" /> Đang tải dữ liệu…
  </div>;
}
