"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Building2,
  ChevronDown,
  ChevronUp,
  Flag,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import {
  categorizeRiskSignals,
  getRiskMeta,
  resolveJobRisk,
  RISK_ADVISORY_DISCLAIMER,
  SAFETY_GUIDE_HREF,
  TRUST_CENTER_HREF,
} from "@/lib/risk";

const BADGE_STYLES = {
  LOW: "border-emerald-200/90 bg-emerald-50/80 text-emerald-800",
  NEEDS_VERIFICATION: "border-amber-200 bg-amber-50 text-amber-900",
  NEEDS_VERIFICATION_UNVERIFIED_ONLY: "border-slate-200/90 bg-slate-50 text-slate-700",
  HIGH_CAUTION: "border-red-200 bg-red-50 text-red-800",
};

const PANEL_STYLES = {
  LOW: {
    wrap: "border-slate-200 bg-white",
    headBg: "bg-emerald-50/50 border-emerald-100",
    iconColor: "text-emerald-600",
    title: "Lưu ý khi ứng tuyển",
  },
  NEEDS_VERIFICATION: {
    wrap: "border-amber-200/90 bg-white",
    headBg: "bg-amber-50/70 border-amber-100",
    iconColor: "text-amber-600",
    title: "Thông tin cần xác minh thêm",
  },
  HIGH_CAUTION: {
    wrap: "border-red-200 bg-white",
    headBg: "bg-red-50/80 border-red-100",
    iconColor: "text-red-600",
    title: "Lưu ý quan trọng trước khi ứng tuyển",
  },
};

/**
 * Candidate-facing Risk Badge.
 * - Never defaults missing riskLevel to LOW.
 * - On cards (compact=true, showLow=false), only highlights NEEDS_VERIFICATION and HIGH_CAUTION
 *   so job lists stay calm and readable.
 */
export function JobRiskBadge({ level, signals, compact = false, showLow = false }) {
  const meta = getRiskMeta(level);
  if (!meta) return null;
  if (compact && !showLow && meta.code === "LOW") return null;

  const { onlyUnverifiedCompany } = categorizeRiskSignals(signals);
  const calmUnverified = compact && meta.code === "NEEDS_VERIFICATION" && onlyUnverifiedCompany;

  const Icon =
    meta.code === "LOW"
      ? ShieldCheck
      : meta.code === "HIGH_CAUTION"
      ? ShieldAlert
      : calmUnverified
      ? Building2
      : AlertTriangle;

  const tooltip = calmUnverified
    ? "Doanh nghiệp chưa hoàn tất xác minh pháp nhân trên hệ thống. Chưa ghi nhận dấu hiệu bất thường trong nội dung tin tuyển dụng."
    : meta.tooltip;

  const badgeTone = calmUnverified
    ? BADGE_STYLES.NEEDS_VERIFICATION_UNVERIFIED_ONLY
    : BADGE_STYLES[meta.code];

  const badgeText = calmUnverified ? "DN chưa xác minh" : compact ? meta.short : meta.label;

  return (
    <span
      tabIndex={0}
      title={tooltip}
      aria-label={`Mức độ lưu ý: ${meta.label}. ${tooltip}`}
      className={`inline-flex items-center gap-1 rounded-full border font-bold focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0284C7] ${
        compact ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs"
      } ${badgeTone}`}
    >
      <Icon className={compact ? "size-3 shrink-0" : "size-3.5 shrink-0"} aria-hidden="true" />
      <span>{badgeText}</span>
    </span>
  );
}

/**
 * Job Detail & Application Safety Panel driven strictly by backend riskLevel + riskSignals.
 * Never blocks application CTA and never invents unverified warning reasons.
 */
export default function JobSafetyPanel({ job, mode = "detail" }) {
  const {
    level,
    meta,
    signals,
    verificationSignals,
    contentSignals,
    onlyUnverifiedCompany,
    findings,
  } = resolveJobRisk(job);
  const [expanded, setExpanded] = useState(() => level === "HIGH_CAUTION");

  if (!level || !meta) return null;

  // In Application flow, only show prominent advisory panel for HIGH_CAUTION (and subtle note for NEEDS_VERIFICATION)
  if (mode === "apply" && level === "LOW") return null;

  const style = PANEL_STYLES[level] || PANEL_STYLES.LOW;
  const Icon =
    level === "LOW" ? ShieldCheck : level === "HIGH_CAUTION" ? ShieldAlert : AlertTriangle;

  if (mode === "apply") {
    return (
      <section
        aria-label={style.title}
        className={`rounded-2xl border p-4 sm:p-5 ${
          level === "HIGH_CAUTION"
            ? "border-red-200 bg-red-50/70 text-red-950"
            : "border-amber-200 bg-amber-50/70 text-amber-950"
        }`}
      >
        <div className="flex items-start gap-3">
          <Icon className={`mt-0.5 size-5 shrink-0 ${style.iconColor}`} aria-hidden="true" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-extrabold">{style.title}</h2>
              <JobRiskBadge level={level} compact showLow />
            </div>

            {signals.length > 0 ? (
              <ul className="list-disc space-y-1 pl-4 text-xs leading-relaxed">
                {signals.map((sig) => (
                  <li key={sig}>{sig}</li>
                ))}
              </ul>
            ) : (
              <p className="text-xs leading-relaxed">{meta.tooltip}</p>
            )}

            <p className="text-[11px] opacity-80">{RISK_ADVISORY_DISCLAIMER}</p>

            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-bold">
              {job?.slug && (
                <Link href={`/jobs/${job.slug}`} className="underline underline-offset-2 hover:opacity-80">
                  Quay lại xem tin
                </Link>
              )}
              <Link href={SAFETY_GUIDE_HREF} className="inline-flex items-center gap-1 underline underline-offset-2 hover:opacity-80">
                <BookOpen className="size-3.5" aria-hidden="true" />
                Hướng dẫn kiểm chứng tin
              </Link>
              <Link href="/help" className="inline-flex items-center gap-1 underline underline-offset-2 hover:opacity-80">
                <Flag className="size-3.5" aria-hidden="true" />
                Báo cáo tin tuyển dụng
              </Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // mode === "detail"
  return (
    <section
      aria-label={style.title}
      className={`overflow-hidden rounded-2xl border shadow-xs ${style.wrap}`}
    >
      <div className={`flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3.5 ${style.headBg}`}>
        <div className="flex items-center gap-2">
          <Icon className={`size-4 shrink-0 ${style.iconColor}`} aria-hidden="true" />
          <h2 className="text-xs font-extrabold uppercase tracking-wide text-[#12263F]">{style.title}</h2>
        </div>
        <JobRiskBadge level={level} compact showLow />
      </div>

      <div className="space-y-3 p-5 text-xs text-slate-600">
        <p className="leading-relaxed text-slate-700">
          {onlyUnverifiedCompany && level === "NEEDS_VERIFICATION"
            ? "Tin tuyển dụng chưa ghi nhận dấu hiệu bất thường trong nội dung công việc; hệ thống lưu ý vì doanh nghiệp chưa hoàn tất xác minh pháp nhân."
            : meta.tooltip}
        </p>

        {signals.length > 0 && (
          <div>
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-expanded={expanded}
              className="inline-flex items-center gap-1.5 font-bold text-[#0369A1] hover:underline cursor-pointer"
            >
              <span>
                {expanded
                  ? `Ẩn chi tiết (${signals.length} dấu hiệu)`
                  : `Xem chi tiết (${signals.length} dấu hiệu cần lưu ý)`}
              </span>
              {expanded ? <ChevronUp className="size-3.5" aria-hidden="true" /> : <ChevronDown className="size-3.5" aria-hidden="true" />}
            </button>

            {expanded && (
              <div className="mt-2.5 space-y-2.5 rounded-xl border border-slate-200/80 bg-slate-50/80 p-3.5 text-xs leading-relaxed text-slate-700">
                {findings?.hasStructuredFindings ? (
                  <>
                    {[
                      ["COMPANY_VERIFICATION", "Xác minh doanh nghiệp"],
                      ["CONTENT_RISK", "Dấu hiệu trong nội dung tuyển dụng"],
                      ["JOB_QUALITY", "Chất lượng thông tin tuyển dụng"],
                    ].map(([key, label]) =>
                      findings.groups[key]?.length > 0 ? (
                        <div key={key}>
                          <p className="font-bold text-[#12263F]">{label}</p>
                          <ul className="mt-1 list-disc space-y-1 pl-5">
                            {findings.groups[key].map((f, idx) => (
                              <li key={f.signalCode || idx}>
                                {f.title ? <strong>{f.title}: </strong> : null}
                                {f.explanation}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null
                    )}
                    {findings.recommendations?.length > 0 && (
                      <div className="border-t border-slate-200/80 pt-2">
                        <p className="font-bold text-[#12263F]">Khuyến nghị dành cho ứng viên</p>
                        <ul className="mt-1 list-disc space-y-1 pl-5">
                          {findings.recommendations.map((rec) => (
                            <li key={rec}>{rec}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    {verificationSignals.length > 0 && (
                      <div>
                        <p className="font-bold text-[#12263F]">Trạng thái xác minh doanh nghiệp</p>
                        <ul className="mt-1 list-disc space-y-1 pl-5">
                          {verificationSignals.map((sig) => (
                            <li key={sig}>{sig}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {contentSignals.length > 0 && (
                      <div>
                        <p className="font-bold text-[#12263F]">Dấu hiệu từ nội dung tin tuyển dụng</p>
                        <ul className="mt-1 list-disc space-y-1 pl-5">
                          {contentSignals.map((sig) => (
                            <li key={sig}>{sig}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        )}

        <p className="text-[11px] leading-relaxed text-slate-500">{RISK_ADVISORY_DISCLAIMER}</p>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-100 pt-3 text-xs font-bold">
          <Link
            href={TRUST_CENTER_HREF}
            className="inline-flex items-center gap-1.5 text-[#0369A1] hover:underline"
          >
            <BookOpen className="size-3.5" aria-hidden="true" />
            Trung tâm An toàn Tuyển dụng
          </Link>
          <Link
            href="/help#trust-center-report"
            className="inline-flex items-center gap-1.5 text-slate-600 hover:text-red-700 hover:underline"
          >
            <Flag className="size-3.5" aria-hidden="true" />
            Cách báo cáo tin đáng ngờ
          </Link>
        </div>
      </div>
    </section>
  );
}
