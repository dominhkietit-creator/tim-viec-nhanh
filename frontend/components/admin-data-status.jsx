"use client";

import { Card, PortalErrorState, PortalSkeleton } from "@/components/portal-ui";

export function AdminDataStatus({ status, onRetry }) {
  if (status && !status.loading && !status.error) return null;
  if (status?.error) {
    return (
      <div className="mb-5">
        <PortalErrorState title="Không tải được dữ liệu" description={status.error} onRetry={onRetry} />
      </div>
    );
  }
  return (
    <Card className="mb-5 p-5" role="status" aria-live="polite" aria-label="Đang tải dữ liệu">
      <PortalSkeleton lines={5} />
    </Card>
  );
}
