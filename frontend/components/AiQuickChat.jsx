"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { SparklesIcon } from "./Icons";

const AiQuickChatPanel = dynamic(() => import("./AiQuickChatPanel"), {
  ssr: false,
  loading: () => (
    <div
      role="status"
      aria-label="Đang mở Trợ lý AI"
      className="fixed bottom-4 right-4 z-50 flex w-[calc(100vw-2rem)] max-w-[430px] items-center gap-2.5 rounded-3xl border border-brand-blue-border bg-surface px-4 py-3.5 text-xs font-semibold text-ink-secondary shadow-2xl"
    >
      <SparklesIcon className="h-4 w-4 shrink-0 animate-pulse text-brand-blue" />
      <span>Đang mở Trợ lý AI Copilot…</span>
    </div>
  ),
});

export default function AiQuickChat() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);
  const [mode, setMode] = useState("copilot");
  const isInsideAiStudio = Boolean(pathname && pathname.startsWith("/ai-studio"));

  // Listen to global open events from Home hero / 24-7 support buttons
  useEffect(() => {
    const onOpenEvent = (e) => {
      setHasOpened(true);
      setOpen(true);
      if (e?.detail?.mode === "negotiate") {
        setMode("negotiate");
      }
    };
    window.addEventListener("tim-viec-nhanh:open-chat", onOpenEvent);
    return () => window.removeEventListener("tim-viec-nhanh:open-chat", onOpenEvent);
  }, []);

  const handleOpen = () => {
    setHasOpened(true);
    setOpen(true);
  };

  return (
    <>
      {!open && !isInsideAiStudio && (
        <button
          type="button"
          onClick={handleOpen}
          aria-label="Mở Trợ lý AI Copilot"
          title="Trợ lý AI Copilot"
          className="cv-no-print print:hidden fixed bottom-5 right-5 z-30 hidden lg:inline-flex items-center gap-2 rounded-full border border-brand-blue-border/60 bg-brand-blue px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-slate-900/15 transition-[background-color,transform] duration-150 hover:bg-brand-blue-hover hover:scale-[1.03] active:scale-[0.97] cursor-pointer"
        >
          <SparklesIcon className="h-4 w-4 shrink-0" />
          <span>Trợ lý AI</span>
        </button>
      )}
      {hasOpened && (
        <AiQuickChatPanel
          open={open}
          mode={mode}
          onModeChange={setMode}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
