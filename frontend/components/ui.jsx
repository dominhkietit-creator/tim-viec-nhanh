"use client";

import Link from "next/link";
import { useEffect, useId } from "react";
import { X, CheckCircle2, AlertTriangle, Info, XCircle, Lock, Crown } from "lucide-react";
import { cx, initials, scoreTone } from "@/lib/format";
import { useStore } from "@/lib/store";

/* ------------------------------ Badge ------------------------------ */
const TONES = {
  primary: "bg-primary-50 text-primary-700 ring-primary-200",
  danger: "bg-danger-50 text-danger-700 ring-danger-200",
  success: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  warning: "bg-amber-50 text-amber-700 ring-amber-200",
  neutral: "bg-slate-100 text-slate-600 ring-slate-200",
};
export function Badge({ tone = "neutral", icon: Icon, children, className }) {
  return (
    <span className={cx("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset", TONES[tone], className)}>
      {Icon && <Icon className="size-3.5" aria-hidden />}
      {children}
    </span>
  );
}
export const StatusBadge = ({ map, value, icon }) => {
  const m = map[value] || { label: value, tone: "neutral" };
  return <Badge tone={m.tone} icon={icon}>{m.label}</Badge>;
};

/* ------------------------------ Button ------------------------------ */
const VARIANTS = {
  primary: "bg-primary-500 text-white shadow-sm hover:bg-primary-600 active:bg-primary-700",
  secondary: "bg-white text-slate-700 ring-1 ring-inset ring-slate-200 hover:bg-slate-50",
  danger: "bg-danger-500 text-white shadow-sm hover:bg-danger-600",
  dangerSoft: "bg-danger-50 text-danger-700 hover:bg-danger-100",
  soft: "bg-primary-50 text-primary-700 hover:bg-primary-100",
  ghost: "text-slate-600 hover:bg-slate-100",
};
const SIZES = { sm: "h-8 px-3 text-xs gap-1.5", md: "h-10 px-4 text-sm gap-2", lg: "h-12 px-6 text-base gap-2" };
export function Button({ variant = "primary", size = "md", href, icon: Icon, iconRight: IconR, className, children, ...rest }) {
  const cls = cx(
    "inline-flex items-center justify-center rounded-xl font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
    VARIANTS[variant], SIZES[size], className
  );
  const inner = (
    <>
      {Icon && <Icon className={size === "sm" ? "size-3.5" : "size-4"} aria-hidden />}
      {children}
      {IconR && <IconR className={size === "sm" ? "size-3.5" : "size-4"} aria-hidden />}
    </>
  );
  if (href) return <Link href={href} className={cls} {...rest}>{inner}</Link>;
  return <button type="button" className={cls} {...rest}>{inner}</button>;
}

/* ------------------------------ Card ------------------------------ */
export function Card({ className, children, as: Tag = "div", ...rest }) {
  return <Tag className={cx("rounded-2xl bg-white shadow-card ring-1 ring-slate-200/70", className)} {...rest}>{children}</Tag>;
}
export function CardHeader({ title, description, action, className }) {
  return (
    <div className={cx("flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4", className)}>
      <div className="min-w-0">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        {description && <p className="mt-0.5 text-xs text-slate-500">{description}</p>}
      </div>
      {action}
    </div>
  );
}

/* ------------------------------ Form ------------------------------ */
export const inputCls =
  "w-full rounded-xl border-0 bg-white px-3.5 py-2.5 text-sm text-slate-900 ring-1 ring-inset ring-slate-300 placeholder:text-slate-400 focus:ring-2 focus:ring-primary-500 focus-visible:outline-none disabled:bg-slate-50 disabled:text-slate-500";

export function Field({ label, hint, error, required, children, className }) {
  const id = useId();
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-slate-700">
          {label} {required && <span className="text-danger-500">*</span>}
        </label>
      )}
      {typeof children === "function" ? children(id) : children}
      {hint && !error && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
      {error && <p className="mt-1 text-xs text-danger-600">{error}</p>}
    </div>
  );
}
export const Input = ({ label, hint, error, required, className, wrapperClassName, ...p }) => (
  <Field label={label} hint={hint} error={error} required={required} className={wrapperClassName}>
    {(id) => <input id={id} className={cx(inputCls, className)} {...p} />}
  </Field>
);
export const Textarea = ({ label, hint, error, required, className, wrapperClassName, rows = 4, ...p }) => (
  <Field label={label} hint={hint} error={error} required={required} className={wrapperClassName}>
    {(id) => <textarea id={id} rows={rows} className={cx(inputCls, "resize-y", className)} {...p} />}
  </Field>
);
export const Select = ({ label, hint, error, required, className, wrapperClassName, children, ...p }) => (
  <Field label={label} hint={hint} error={error} required={required} className={wrapperClassName}>
    {(id) => <select id={id} className={cx(inputCls, "pr-8", className)} {...p}>{children}</select>}
  </Field>
);

export function Toggle({ checked, onChange, label, disabled }) {
  return (
    <button
      type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cx("relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-50", checked ? "bg-primary-500" : "bg-slate-300")}
    >
      <span className={cx("inline-block size-5 rounded-full bg-white shadow transition-transform", checked ? "translate-x-[22px]" : "translate-x-0.5")} />
    </button>
  );
}

/* ------------------------------ Alert ------------------------------ */
const ALERT = {
  info: { cls: "bg-primary-50 text-primary-900 ring-primary-200", icon: Info, ic: "text-primary-600" },
  warning: { cls: "bg-amber-50 text-amber-900 ring-amber-200", icon: AlertTriangle, ic: "text-amber-600" },
  danger: { cls: "bg-danger-50 text-danger-700 ring-danger-200", icon: XCircle, ic: "text-danger-500" },
  success: { cls: "bg-emerald-50 text-emerald-900 ring-emerald-200", icon: CheckCircle2, ic: "text-emerald-600" },
};
export function Alert({ tone = "info", title, children, action, className }) {
  const a = ALERT[tone]; const Icon = a.icon;
  return (
    <div role="status" className={cx("flex items-start gap-3 rounded-xl p-4 text-sm ring-1 ring-inset", a.cls, className)}>
      <Icon className={cx("mt-0.5 size-5 shrink-0", a.ic)} aria-hidden />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cx(title && "mt-0.5", "leading-relaxed opacity-90")}>{children}</div>}
      </div>
      {action}
    </div>
  );
}

/* ------------------------------ Modal ------------------------------ */
export function Modal({ open, onClose, title, description, children, footer, size = "md" }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose?.();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [open, onClose]);
  if (!open) return null;
  const w = { sm: "max-w-md", md: "max-w-lg", lg: "max-w-2xl", xl: "max-w-4xl" }[size];
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <button aria-label="Đóng" className="absolute inset-0 bg-slate-900/50 backdrop-blur-[2px]" onClick={onClose} />
      <div className={cx("animate-pop-in relative flex max-h-[92vh] w-full flex-col rounded-t-2xl bg-white shadow-pop sm:rounded-2xl", w)}>
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">{title}</h2>
            {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
          </div>
          <button onClick={onClose} aria-label="Đóng" className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"><X className="size-5" /></button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-6 py-3.5 sm:rounded-b-2xl">{footer}</div>}
      </div>
    </div>
  );
}

/* ------------------------------ Layout bits ------------------------------ */
export function PageHeader({ title, description, actions, eyebrow }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-primary-600">{eyebrow}</p>}
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-slate-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

const STAT_TONE = { primary: "bg-primary-50 text-primary-600", danger: "bg-danger-50 text-danger-500", success: "bg-emerald-50 text-emerald-600", warning: "bg-amber-50 text-amber-600", neutral: "bg-slate-100 text-slate-600" };
export function StatCard({ icon: Icon, label, value, hint, tone = "primary", href }) {
  const body = (
    <Card className={cx("flex items-center gap-4 p-5", href && "transition hover:-translate-y-0.5 hover:shadow-pop")}>
      <div className={cx("grid size-12 shrink-0 place-items-center rounded-xl", STAT_TONE[tone])}><Icon className="size-6" aria-hidden /></div>
      <div className="min-w-0">
        <p className="text-sm text-slate-500">{label}</p>
        <p className="text-2xl font-bold tracking-tight text-slate-900">{value}</p>
        {hint && <p className="truncate text-xs text-slate-500">{hint}</p>}
      </div>
    </Card>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white/60 px-6 py-14 text-center">
      {Icon && <div className="mb-3 grid size-12 place-items-center rounded-full bg-slate-100 text-slate-500"><Icon className="size-6" /></div>}
      <h3 className="font-semibold text-slate-900">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Tabs({ tabs, value, onChange, className }) {
  return (
    <div role="tablist" className={cx("inline-flex max-w-full gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1", className)}>
      {tabs.map((t) => (
        <button
          key={t.key} role="tab" aria-selected={value === t.key} onClick={() => onChange(t.key)}
          className={cx("flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition", value === t.key ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800")}
        >
          {t.label}
          {t.count !== undefined && <span className={cx("rounded-full px-1.5 text-xs", value === t.key ? "bg-primary-50 text-primary-700" : "bg-slate-200 text-slate-600")}>{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Table({ children, className }) {
  return <div className={cx("overflow-x-auto", className)}><table className="w-full min-w-[640px] text-left text-sm">{children}</table></div>;
}
export const Th = ({ children, className }) => <th className={cx("whitespace-nowrap border-b border-slate-200 bg-slate-50/70 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500", className)}>{children}</th>;
export const Td = ({ children, className }) => <td className={cx("border-b border-slate-100 px-4 py-3 align-middle text-slate-700", className)}>{children}</td>;

export function Avatar({ name, size = "md", tone = "primary" }) {
  const s = { sm: "size-8 text-xs", md: "size-10 text-sm", lg: "size-14 text-lg" }[size];
  const t = tone === "danger" ? "bg-danger-50 text-danger-600" : tone === "neutral" ? "bg-slate-100 text-slate-600" : "bg-primary-100 text-primary-700";
  return <span className={cx("grid shrink-0 place-items-center rounded-full font-semibold", s, t)} aria-hidden>{initials(name) || "?"}</span>;
}

/* ------------------------------ Progress & score ------------------------------ */
const BAR = { primary: "bg-primary-500", success: "bg-emerald-500", warning: "bg-amber-500", danger: "bg-danger-500", neutral: "bg-slate-400" };
export function ProgressBar({ value, max = 100, tone = "primary", className, label }) {
  const pct = Math.max(0, Math.min(100, (value / (max || 1)) * 100));
  return (
    <div className={cx("h-2 w-full overflow-hidden rounded-full bg-slate-100", className)} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className={cx("h-full rounded-full transition-all", BAR[tone])} style={{ width: `${pct}%` }} />
    </div>
  );
}

const RING = { success: "#10b981", primary: "#329dd2", warning: "#f59e0b", danger: "#eb2f33" };
export function ScoreRing({ score, size = 64, stroke = 6 }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, off = c * (1 - Math.min(100, score) / 100);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`Điểm phù hợp ${score} trên 100`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="#e2e8f0" strokeWidth={stroke} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={RING[scoreTone(score)]} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={off} />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-sm font-bold text-slate-900">{Math.round(score)}</span>
    </div>
  );
}

export function SkillChip({ name, kind = "neutral" }) {
  const k = {
    match: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    missing: "bg-danger-50 text-danger-700 ring-danger-200",
    neutral: "bg-slate-100 text-slate-700 ring-slate-200",
    primary: "bg-primary-50 text-primary-700 ring-primary-200",
  }[kind];
  return <span className={cx("inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset", k)}>{kind === "match" && <CheckCircle2 className="size-3" />}{kind === "missing" && <XCircle className="size-3" />}{name}</span>;
}

/* ------------------------------ Pro gate ------------------------------ */
export function ProBadge({ className }) {
  return <span className={cx("inline-flex items-center gap-1 rounded-full bg-danger-50 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-danger-600 ring-1 ring-inset ring-danger-200", className)}><Crown className="size-3" />Pro</span>;
}
export function LockedBlock({ title = "Tính năng dành cho gói Pro", children, href = "/candidate/subscription" }) {
  return (
    <div className="relative overflow-hidden rounded-xl">
      <div className="pointer-events-none select-none blur-[5px]" aria-hidden>{children}</div>
      <div className="absolute inset-0 grid place-items-center bg-white/60 p-4 text-center">
        <div>
          <Lock className="mx-auto mb-2 size-6 text-slate-500" />
          <p className="text-sm font-semibold text-slate-800">{title}</p>
          <Button href={href} size="sm" className="mt-3" icon={Crown}>Nâng cấp Pro</Button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ Mini chart ------------------------------ */
export function BarChart({ data, height = 140, tone = "primary", unit = "" }) {
  const max = Math.max(...data.map((d) => d.v), 1);
  return (
    <div className="flex items-end gap-2" style={{ height }} role="img" aria-label="Biểu đồ cột">
      {data.map((d) => (
        <div key={d.d} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
          <span className="text-[11px] font-medium text-slate-500">{d.v}{unit}</span>
          <div className={cx("w-full rounded-t-md", BAR[tone])} style={{ height: `${(d.v / max) * 100}%`, minHeight: 4, opacity: 0.9 }} />
          <span className="text-[11px] text-slate-400">{d.d}</span>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------ Toast host ------------------------------ */
export function ToastHost() {
  const toasts = useStore((s) => s.toasts);
  const IC = { success: CheckCircle2, danger: XCircle, info: Info, warning: AlertTriangle };
  const CL = { success: "text-emerald-500", danger: "text-danger-500", info: "text-primary-500", warning: "text-amber-500" };
  return (
    <div
      data-print-hide="true"
      className="cv-no-print print:hidden pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4"
      aria-live="polite"
    >
      {toasts.map((t) => {
        const Icon = IC[t.tone] || Info;
        return (
          <div key={t.id} className="animate-pop-in pointer-events-auto flex max-w-md items-start gap-3 rounded-xl bg-slate-900 px-4 py-3 text-sm text-white shadow-pop">
            <Icon className={cx("mt-0.5 size-5 shrink-0", CL[t.tone])} />
            <span className="leading-relaxed">{t.message}</span>
          </div>
        );
      })}
    </div>
  );
}

/* ------------------------------ Status steps ------------------------------ */
const STEPS = [["PENDING", "Đã nộp"], ["REVIEWED", "Đã xem"], ["INTERVIEWING", "Phỏng vấn"], ["OFFERED", "Offer"]];
export function StatusSteps({ status }) {
  if (status === "REJECTED" || status === "WITHDRAWN")
    return <p className={cx("text-xs font-medium", status === "REJECTED" ? "text-danger-600" : "text-slate-500")}>{status === "REJECTED" ? "Hồ sơ không được chọn" : "Bạn đã rút đơn"}</p>;
  const cur = STEPS.findIndex(([k]) => k === status);
  return (
    <ol className="flex items-center gap-1.5" aria-label="Tiến trình ứng tuyển">
      {STEPS.map(([k, l], i) => (
        <li key={k} className="flex items-center gap-1.5">
          <span className={cx("grid size-5 place-items-center rounded-full text-[10px] font-bold", i <= cur ? "bg-primary-500 text-white" : "bg-slate-200 text-slate-500")}>{i + 1}</span>
          <span className={cx("hidden text-xs sm:inline", i <= cur ? "font-medium text-slate-800" : "text-slate-400")}>{l}</span>
          {i < STEPS.length - 1 && <span className={cx("h-px w-4 sm:w-6", i < cur ? "bg-primary-500" : "bg-slate-200")} />}
        </li>
      ))}
    </ol>
  );
}
