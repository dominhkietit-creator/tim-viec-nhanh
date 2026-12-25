"use client";

import { PortalFailure } from "@/components/portal-shell";

export default function RecruiterError({ retry }) {
  return <PortalFailure retry={retry} />;
}
