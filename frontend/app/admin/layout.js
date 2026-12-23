// app/admin/layout.jsx
import { PortalShell } from "@/components/portal-shell";
export const metadata = { robots: { index: false, follow: false } };

export default function Layout({ children }) {
  return (
    <PortalShell role="ADMIN">{children}</PortalShell>
  );
}
