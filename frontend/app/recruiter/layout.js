import { Providers } from "@/components/providers";
import { AppShell } from "@/components/app-shell";

export default function Layout({ children }) {
  return (
    <Providers>
      <AppShell role="RECRUITER">{children}</AppShell>
    </Providers>
  );
}