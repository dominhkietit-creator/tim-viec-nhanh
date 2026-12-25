import { PortalShell } from "@/components/portal-shell";
export const metadata = { robots: { index: false, follow: false } };

export default function Layout({ children }) {
  return (
    <PortalShell role="RECRUITER">{children}</PortalShell>
  );
}
