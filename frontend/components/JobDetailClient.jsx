"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Check, CheckCircle2, Share2, Sparkles } from "lucide-react";
import { resolveJobApplyCtaState } from "@/lib/candidate-search";
import { toast, useStore } from "@/lib/store";
import JobBookmark from "./JobBookmark";

export function JobShareButton({ title }) {
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    try {
      const url = window.location.href;
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      }
      setCopied(true);
      toast(`Đã sao chép liên kết "${title}".`, "success");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast("Không thể sao chép liên kết.", "warning");
    }
  };

  return (
    <button
      type="button"
      onClick={handleShare}
      aria-label="Chia sẻ tin tuyển dụng"
      className="inline-flex size-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors duration-150 hover:border-brand-blue-border hover:bg-brand-blue-soft/60 hover:text-brand-blue-dark active:scale-95 cursor-pointer"
      title="Sao chép liên kết"
    >
      {copied ? <Check className="size-4 text-emerald-600" aria-hidden="true" /> : <Share2 className="size-4" aria-hidden="true" />}
    </button>
  );
}

export function JobApplyCta({ job, fullWidth = false }) {
  const session = useStore((s) => s.session);
  const applied = useStore((s) =>
    s.applications.some((item) => item.jobId === job.id && item.status !== "WITHDRAWN")
  );
  const [nowMs] = useState(() => Date.now());
  const cta = resolveJobApplyCtaState({ job, session, hasApplied: applied, nowMs });

  if (cta.disabled) {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-full border border-slate-200 bg-slate-100 px-5 py-2.5 text-sm font-semibold text-slate-500 ${
          fullWidth ? "w-full" : ""
        }`}
      >
        {cta.label}
      </span>
    );
  }

  if (cta.kind === "APPLIED") {
    return (
      <Link
        href={cta.href}
        className={`inline-flex items-center justify-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-5 py-2.5 text-sm font-bold text-emerald-700 transition-colors hover:bg-emerald-100 ${
          fullWidth ? "w-full" : ""
        }`}
      >
        <CheckCircle2 className="size-4" aria-hidden="true" />
        Đã ứng tuyển · Xem hồ sơ
      </Link>
    );
  }

  return (
    <Link
      href={cta.href}
      className={`inline-flex items-center justify-center gap-2 rounded-full bg-brand-red px-5 py-2.5 text-sm font-bold text-white shadow-sm shadow-brand-red/25 transition-[background-color,transform] duration-150 hover:bg-brand-red-hover active:scale-[0.98] ${
        fullWidth ? "w-full" : ""
      }`}
    >
      <span>{cta.label}</span>
      <ArrowRight className="size-4" aria-hidden="true" />
    </Link>
  );
}

export function MobileStickyApplyBar({ job }) {
  return (
    <div
      className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-md lg:hidden"
      style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
    >
      <div className="mx-auto flex max-w-lg items-center gap-2.5">
        <JobBookmark job={job} />
        <Link
          href={`/ai-studio?jobId=${job.id}`}
          aria-label="So khớp AI"
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-violet-200 bg-violet-50 text-violet-700"
        >
          <Sparkles className="size-4" aria-hidden="true" />
        </Link>
        <div className="flex-1">
          <JobApplyCta job={job} fullWidth />
        </div>
      </div>
    </div>
  );
}
