"use client";

import { usePathname } from "next/navigation";

export default function HideOnRoutes({ prefixes = [], children }) {
  const pathname = usePathname();
  if (prefixes.some((p) => pathname === p || pathname.startsWith(p + "/"))) return null;
  return children;
}