"use client";
import { useEffect } from "react";
import { hydrateSession } from "@/lib/store";
import { ToastHost } from "@/components/ui";

export function Providers({ children }) {
  useEffect(() => {
    hydrateSession();
  }, []);
  return (
    <>
      {children}
      <ToastHost />
    </>
  );
}
