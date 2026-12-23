"use client";

import { PortalFailure } from "@/components/portal-shell";

export default function AdminError({ retry }) {
  return <PortalFailure retry={retry} />;
}
