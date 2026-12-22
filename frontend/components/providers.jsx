"use client";
import { useEffect } from "react";
import { getState, hydrateSession } from "@/lib/store";
import { ToastHost } from "@/components/ui";

export function Providers({ children }) {
  useEffect(() => {
    if (!getState().ready) hydrateSession();
  }, []);
  return (
    <>
      {children}
      <ToastHost />
    </>
  );
}
