import { PortalForbidden } from "@/components/portal-shell";

export const metadata = { title: "403 · Không có quyền | Tìm Việc Nhanh", robots: { index: false, follow: false } };

export default function ForbiddenPage() {
  return <PortalForbidden />;
}
