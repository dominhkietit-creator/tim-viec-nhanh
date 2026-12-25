"use client";

import Link from "next/link";
import { createPortal } from "react-dom";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Info,
  RefreshCw,
  RotateCcw,
  Search,
  X,
  XCircle,
} from "lucide-react";
import {
  Alert,
  Avatar,
  Badge,
  Card as BaseCard,
  CardHeader,
  EmptyState,
  Field as BaseField,
  Input as BaseInput,
  PageHeader,
  ProgressBar,
  ScoreRing,
  Select as BaseSelect,
  SkillChip,
  StatusBadge,
  Tabs as BaseTabs,
  Textarea as BaseTextarea,
  Toggle as BaseToggle,
} from "@/components/ui";
import { cx } from "@/lib/format";
import { resolveTabsList } from "@/lib/portal-helpers";
import { useStore } from "@/lib/store";
import motion from "./portal-motion.module.css";

export {
  Alert,
  Avatar,
  Badge,
  CardHeader,
  EmptyState as PortalEmptyState,
  PageHeader,
  ProgressBar,
  ScoreRing,
  SkillChip,
  StatusBadge,
};

/* ------------------------------ Helpers ------------------------------ */
const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

function usePresence(open, exitMs = 130) {
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) {
    setMounted(true);
  }
  useEffect(() => {
    if (open || !mounted) return undefined;
    const timer = window.setTimeout(() => setMounted(false), exitMs);
    return () => window.clearTimeout(timer);
  }, [open, mounted, exitMs]);
  return { mounted, exiting: !open && mounted };
}

function lockBodyScroll() {
  const prevOverflow = document.body.style.overflow;
  const prevPaddingRight = document.body.style.paddingRight;
  const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
  document.body.style.overflow = "hidden";
  if (scrollbarWidth > 0) {
    document.body.style.paddingRight = `${scrollbarWidth}px`;
  }
  return () => {
    document.body.style.overflow = prevOverflow;
    document.body.style.paddingRight = prevPaddingRight;
  };
}

function useDialogFocusTrap(active, containerRef, onClose) {
  useEffect(() => {
    if (!active) return undefined;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const node = containerRef.current;

    const focusTimer = window.setTimeout(() => {
      if (!node) return;
      const focusables = node.querySelectorAll(FOCUSABLE_SELECTOR);
      const first = focusables[0];
      if (first instanceof HTMLElement) {
        first.focus({ preventScroll: true });
      } else {
        node.focus({ preventScroll: true });
      }
    }, 10);

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose?.();
        return;
      }
      if (event.key !== "Tab" || !node) return;
      const focusables = Array.from(node.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
        (el) => el instanceof HTMLElement && el.offsetParent !== null
      );
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("keydown", handleKeyDown);
      if (previousFocus && document.contains(previousFocus)) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, [active, containerRef, onClose]);
}

/* ------------------------------ Button ------------------------------ */
const BUTTON_VARIANTS = {
  primary: cx("bg-primary-600 text-white shadow-sm hover:bg-primary-700 active:bg-primary-800 focus-visible:outline-primary-600", motion.btnPrimaryHover),
  secondary: "bg-white text-slate-700 ring-1 ring-inset ring-slate-200 hover:bg-slate-50 hover:ring-slate-300 focus-visible:outline-primary-600",
  danger: "bg-danger-600 text-white shadow-sm hover:bg-danger-700 active:bg-danger-800 focus-visible:outline-danger-600",
  dangerSoft: "bg-danger-50 text-danger-700 ring-1 ring-inset ring-danger-200/70 hover:bg-danger-100 focus-visible:outline-danger-600",
  soft: "bg-primary-50 text-primary-700 ring-1 ring-inset ring-primary-200/70 hover:bg-primary-100 focus-visible:outline-primary-600",
  ghost: "text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-primary-600",
};

const BUTTON_SIZES = {
  sm: "h-8 px-3 text-xs gap-1.5",
  md: "h-10 px-4 text-sm gap-2",
  lg: "h-12 px-6 text-base gap-2",
};

export function Button({
  variant = "primary",
  size = "md",
  href,
  icon: Icon,
  iconRight: IconR,
  loading = false,
  feedback = "idle", // "idle" | "success" | "error"
  disabled = false,
  className,
  children,
  ...rest
}) {
  const isDisabled = disabled || loading;
  const iconCls = size === "sm" ? "size-3.5 shrink-0" : "size-4 shrink-0";
  const feedbackCls =
    feedback === "success"
      ? "bg-emerald-600 text-white hover:bg-emerald-600 ring-emerald-600"
      : feedback === "error"
      ? "bg-danger-600 text-white hover:bg-danger-600 ring-danger-600"
      : BUTTON_VARIANTS[variant] || BUTTON_VARIANTS.primary;

  const cls = cx(
    motion.btnBase,
    "inline-flex items-center justify-center rounded-xl font-medium focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-55",
    feedbackCls,
    BUTTON_SIZES[size] || BUTTON_SIZES.md,
    className
  );

  const inner = (
    <>
      {loading && (
        <span className="absolute inset-0 grid place-items-center" aria-hidden="true">
          <span className={motion.btnSpinner} />
        </span>
      )}
      <span className={cx("inline-flex items-center justify-center gap-inherit", size === "sm" ? "gap-1.5" : "gap-2", loading && "invisible")}>
        {feedback === "success" ? (
          <Check className={iconCls} aria-hidden="true" />
        ) : feedback === "error" ? (
          <X className={iconCls} aria-hidden="true" />
        ) : (
          Icon && <Icon className={iconCls} aria-hidden="true" />
        )}
        {children}
        {IconR && feedback === "idle" && <IconR className={iconCls} aria-hidden="true" />}
      </span>
    </>
  );

  if (href && !isDisabled) {
    return (
      <Link href={href} className={cls} {...rest}>
        {inner}
      </Link>
    );
  }
  return (
    <button
      type="button"
      className={cls}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      {...rest}
    >
      {inner}
    </button>
  );
}

/* ------------------------------ Form Primitives ------------------------------ */
export function Field({ error, ...rest }) {
  return (
    <BaseField
      error={error ? <span className={cx("inline-block", motion.fieldErrorEnter)}>{error}</span> : undefined}
      {...rest}
    />
  );
}

export function Input({ className, ...rest }) {
  return (
    <BaseInput
      className={cx("transition-[box-shadow,border-color,background-color] duration-150", className)}
      {...rest}
    />
  );
}

export function Textarea({ className, ...rest }) {
  return (
    <BaseTextarea
      className={cx("transition-[box-shadow,border-color,background-color] duration-150", className)}
      {...rest}
    />
  );
}

export function Select({ className, ...rest }) {
  return (
    <BaseSelect
      className={cx("transition-[box-shadow,border-color,background-color] duration-150", className)}
      {...rest}
    />
  );
}

export function Toggle({ checked, onChange, label, disabled }) {
  return (
    <BaseToggle
      checked={checked}
      onChange={onChange}
      label={label}
      disabled={disabled}
    />
  );
}

/* ------------------------------ Card ------------------------------ */
export function Card({ className, ...rest }) {
  return <BaseCard className={cx("min-w-0", className)} {...rest} />;
}

/* ------------------------------ Tabs ------------------------------ */
export function Tabs({ tabs, items, value, onChange, className, ...rest }) {
  return (
    <div className="max-w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <BaseTabs
        tabs={resolveTabsList(tabs, items)}
        value={value}
        onChange={onChange}
        className={cx(motion.tabular, className)}
        {...rest}
      />
    </div>
  );
}

/* ------------------------------ StatCard ------------------------------ */
export function PortalStatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "primary",
  trend,
  href,
  onClick,
  refreshing = false,
  className,
}) {
  const toneBg = {
    primary: "bg-primary-50 text-primary-600",
    success: "bg-emerald-50 text-emerald-600",
    warning: "bg-amber-50 text-amber-600",
    danger: "bg-danger-50 text-danger-600",
    neutral: "bg-slate-100 text-slate-600",
  }[tone] || "bg-primary-50 text-primary-600";

  const interactive = Boolean(href || onClick);
  const body = (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        <p className={cx("mt-1.5 text-2xl font-bold tracking-tight text-slate-900", motion.tabular, refreshing && "opacity-70 transition-opacity")}>
          {value}
        </p>
        {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
        {trend && <p className="mt-1 text-xs font-medium text-emerald-600">{trend}</p>}
      </div>
      {Icon && (
        <span className={cx("grid size-10 shrink-0 place-items-center rounded-xl", toneBg)}>
          <Icon className="size-5" aria-hidden="true" />
        </span>
      )}
    </div>
  );

  const cardCls = cx(
    "block w-full rounded-2xl border border-slate-200/80 bg-white p-4 text-left shadow-xs",
    interactive && cx(motion.kpiCardInteractive, "cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"),
    className
  );

  if (href) {
    return (
      <Link href={href} className={cardCls}>
        {body}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={cardCls}>
        {body}
      </button>
    );
  }
  return <div className={cardCls}>{body}</div>;
}

/* ------------------------------ BarChart ------------------------------ */
const CHART_BAR_TONE = {
  primary: "bg-primary-500 group-hover/bar:bg-primary-600",
  success: "bg-emerald-500 group-hover/bar:bg-emerald-600",
  warning: "bg-amber-500 group-hover/bar:bg-amber-600",
  danger: "bg-danger-500 group-hover/bar:bg-danger-600",
  neutral: "bg-slate-400 group-hover/bar:bg-slate-500",
};

export function PortalBarChart({ data = [], height = 160, tone = "primary", unit = "" }) {
  const max = Math.max(...data.map((d) => Number(d.v) || 0), 1);
  const barCls = CHART_BAR_TONE[tone] || CHART_BAR_TONE.primary;
  const dense = data.length > 14;
  const tickStep = dense ? Math.max(4, Math.ceil(data.length / 5)) : 1;
  return (
    <div className="min-w-0 w-full overflow-x-auto">
      <div
        className={cx("flex w-full items-end px-2.5 pt-7", dense ? "min-w-[300px] gap-0.5 sm:gap-1" : "gap-2")}
        style={{ height: height + 28 }}
        role="img"
        aria-label="Biểu đồ xu hướng theo cột"
      >
        {data.map((d, idx) => {
          const val = Number(d.v) || 0;
          const pct = val > 0 ? Math.max(8, Math.round((val / max) * 100)) : 0;
          const hasPrev = typeof d.previous === "number";
          const showLabel = !dense || idx === 0 || idx === data.length - 1 || idx % tickStep === 0;
          return (
            <div
              key={`${d.d}-${idx}`}
              tabIndex={0}
              className={cx(
                "group/bar relative flex h-full flex-1 flex-col items-center justify-end gap-1 rounded-sm focus-visible:outline-2 focus-visible:outline-primary-600",
                dense ? "min-w-0" : "min-w-[46px]"
              )}
            >
              <div
                role="tooltip"
                className="pointer-events-none absolute -top-7 left-1/2 z-20 hidden -translate-x-1/2 whitespace-nowrap rounded-lg bg-slate-900 px-2 py-1 text-[11px] font-medium text-white shadow-lg group-hover/bar:block group-focus-visible/bar:block"
              >
                <span className={motion.tabular}>
                  {d.d}: <strong>{val}{unit}</strong>
                  {hasPrev ? ` (kỳ trước: ${d.previous}${unit})` : ""}
                </span>
              </div>
              <span className={cx("h-3.5 text-[10px] font-medium text-slate-500", motion.tabular, dense && val === 0 && "invisible")}>
                {val}{unit}
              </span>
              <div className="flex w-full flex-1 items-end border-b border-slate-200/70">
                {val > 0 ? (
                  <div
                    className={cx("w-full rounded-t-sm transition-[height,background-color] duration-200 ease-out", barCls)}
                    style={{ height: `${pct}%`, minHeight: 4 }}
                  />
                ) : (
                  <div className="w-full" style={{ height: 0 }} aria-hidden="true" />
                )}
              </div>
              <span className={cx("h-4 whitespace-nowrap text-[10px] text-slate-400", motion.tabular)}>
                {showLabel ? d.d : ""}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------ Table ------------------------------ */
export function Table({ children, className, wrapperClassName, stickyHeader = false }) {
  return (
    <div className={cx("w-full overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-xs", wrapperClassName)}>
      <table className={cx("w-full border-collapse text-left text-sm", stickyHeader && "[&_thead]:sticky [&_thead]:top-0 [&_thead]:z-10", className)}>
        {children}
      </table>
    </div>
  );
}

export const Th = ({ children, className }) => (
  <th className={cx("border-b border-slate-200/80 bg-slate-50/95 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 backdrop-blur-xs", className)}>
    {children}
  </th>
);

export const Td = ({ children, className }) => (
  <td className={cx("border-b border-slate-100 px-4 py-3 align-middle text-slate-700", className)}>
    {children}
  </td>
);

/* ------------------------------ Modal ------------------------------ */
const MODAL_SIZES = {
  sm: "max-w-sm",
  md: "max-w-lg",
  lg: "max-w-2xl",
  xl: "max-w-4xl",
};

export function Modal({ open, onClose, title, description, children, footer, size = "md" }) {
  const { mounted, exiting } = usePresence(open, 130);
  const dialogRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    if (!mounted) return undefined;
    return lockBodyScroll();
  }, [mounted]);

  useDialogFocusTrap(open, dialogRef, onClose);

  if (!mounted || typeof document === "undefined") return null;

  return createPortal(
    <div
      className={cx("fixed inset-0 z-[55] flex items-center justify-center p-4", exiting && "pointer-events-none")}
      role="presentation"
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label="Đóng hộp thoại"
        className={cx(
          "absolute inset-0 bg-slate-950/45 backdrop-blur-[1.5px]",
          exiting ? motion.backdropExit : motion.backdropEnter
        )}
        onClick={onClose}
      />
      <section
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        className={cx(
          "relative z-10 flex max-h-[90vh] w-full flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xl focus:outline-none",
          MODAL_SIZES[size] || MODAL_SIZES.md,
          exiting ? motion.modalExit : motion.modalEnter
        )}
      >
        {(title || onClose) && (
          <header className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
            <div className="min-w-0">
              {title && (
                <h2 id={titleId} className="text-base font-semibold text-slate-900">
                  {title}
                </h2>
              )}
              {description && <p className="mt-1 text-xs text-slate-500">{description}</p>}
            </div>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng"
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-primary-600"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            )}
          </header>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && (
          <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/75 px-5 py-3.5">
            {footer}
          </footer>
        )}
      </section>
    </div>,
    document.body
  );
}

/* ------------------------------ Search & Filter Bar ------------------------------ */
export function PortalSearchInput({
  value,
  onChange,
  placeholder = "Tìm kiếm…",
  ariaLabel = "Tìm kiếm",
  className,
  inputClassName,
}) {
  return (
    <div className={cx("relative", className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
      <input
        type="text"
        inputMode="search"
        aria-label={ariaLabel}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className={cx(
          "h-10 w-full rounded-xl border-0 bg-white pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 ring-1 ring-inset ring-slate-300 transition-[box-shadow,ring-color] duration-150 focus:outline-none focus:ring-2 focus:ring-primary-500",
          inputClassName
        )}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Xóa từ khóa tìm kiếm"
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-2 focus-visible:outline-primary-600"
        >
          <X className="size-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export function PortalFilterBar({ children, onReset, hasActiveFilters = false, className }) {
  return (
    <div className={cx("mb-5 flex flex-wrap items-center justify-between gap-3", className)}>
      {children}
      {onReset && hasActiveFilters && (
        <Button size="sm" variant="ghost" icon={RotateCcw} onClick={onReset}>
          Đặt lại bộ lọc
        </Button>
      )}
    </div>
  );
}

export function PortalRefreshingBadge({ active, label = "Đang cập nhật…" }) {
  if (!active) return null;
  return (
    <span
      role="status"
      aria-live="polite"
      className="inline-flex items-center gap-1.5 rounded-full bg-primary-50 px-2.5 py-1 text-xs font-medium text-primary-700 ring-1 ring-inset ring-primary-200/70"
    >
      <RefreshCw className="size-3 animate-spin" aria-hidden="true" />
      {label}
    </span>
  );
}

/* ------------------------------ Timeline ------------------------------ */
export function PortalTimeline({ items = [], emptyText = "Chưa có lịch sử hoạt động." }) {
  if (!items.length) {
    return <p className="text-xs text-slate-400">{emptyText}</p>;
  }
  return (
    <ol className="space-y-3 border-l-2 border-slate-200 pl-4">
      {items.map((item, idx) => (
        <li key={item.id ?? idx} className="relative text-xs">
          <span
            aria-hidden="true"
            className="absolute -left-[1.3rem] top-1 size-2 rounded-full border-2 border-white bg-primary-500 ring-1 ring-slate-200"
          />
          <p className="font-semibold text-slate-800">{item.title}</p>
          {item.subtitle && <p className="text-slate-500">{item.subtitle}</p>}
          {item.note && (
            <p className="mt-1 rounded-md bg-slate-50 p-2 text-slate-700">{item.note}</p>
          )}
          {item.meta && <p className="mt-0.5 text-[11px] text-slate-400">{item.meta}</p>}
        </li>
      ))}
    </ol>
  );
}

/* ------------------------------ Dropdown ------------------------------ */
export function PortalDropdown({ label, icon: Icon, children, align = "end" }) {
  const [open, setOpen] = useState(false);
  const { mounted, exiting } = usePresence(open, 90);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);

  const close = useCallback((restoreFocus = false) => {
    setOpen(false);
    if (restoreFocus) {
      triggerRef.current?.focus();
    }
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        close(false);
      }
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        close(true);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, close]);

  return (
    <div ref={rootRef} className="relative inline-block">
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((prev) => !prev)}
        className={cx(
          motion.btnBase,
          "flex min-h-9 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"
        )}
      >
        {Icon && <Icon className="size-4" aria-hidden="true" />}
        {label}
        <ChevronDown
          className={cx("size-4 text-slate-400 transition-transform duration-150", open && "rotate-180")}
          aria-hidden="true"
        />
      </button>
      {mounted && (
        <div
          role="menu"
          onClick={() => close(false)}
          className={cx(
            "absolute top-[calc(100%+0.4rem)] z-40 min-w-48 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl",
            align === "start" ? "left-0 origin-top-left" : "right-0 origin-top-right",
            exiting ? cx(motion.popoverExit, "pointer-events-none") : motion.popoverEnter
          )}
        >
          {children}
        </div>
      )}
    </div>
  );
}

/* ------------------------------ Tooltip ------------------------------ */
export function PortalTooltip({ content, children }) {
  const tipId = useId();
  return (
    <span className={cx("relative inline-flex", motion.tooltipTrigger)} tabIndex={0} aria-describedby={tipId}>
      {children}
      <span
        id={tipId}
        role="tooltip"
        className={cx(
          "pointer-events-none absolute bottom-[calc(100%+0.45rem)] left-1/2 z-50 whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-white opacity-0 shadow-lg",
          motion.tooltipBubble
        )}
      >
        {content}
      </span>
    </span>
  );
}

/* ------------------------------ Drawer ------------------------------ */
export function PortalDrawer({
  open,
  onClose,
  title,
  description,
  headerActions,
  children,
  footer,
  side = "right",
  width = "max-w-md",
}) {
  const { mounted, exiting } = usePresence(open, 140);
  const drawerRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    if (!mounted) return undefined;
    return lockBodyScroll();
  }, [mounted]);

  useDialogFocusTrap(open, drawerRef, onClose);

  if (!mounted || typeof document === "undefined") return null;

  const slideCls =
    side === "right"
      ? exiting
        ? motion.drawerRightExit
        : motion.drawerRightEnter
      : exiting
      ? motion.drawerLeftExit
      : motion.drawerLeftEnter;

  return createPortal(
    <div className={cx("fixed inset-0 z-[55]", exiting && "pointer-events-none")} role="presentation">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Đóng bảng bên"
        className={cx(
          "absolute inset-0 bg-slate-950/42 backdrop-blur-[1.5px]",
          exiting ? motion.backdropExit : motion.backdropEnter
        )}
        onClick={onClose}
      />
      <section
        ref={drawerRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        className={cx(
          "absolute inset-y-0 flex w-full flex-col bg-white shadow-2xl focus:outline-none",
          width,
          side === "right" ? "right-0" : "left-0",
          motion.drawerResponsiveSheet,
          slideCls
        )}
      >
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-slate-200 sm:hidden" aria-hidden="true" />
        <header className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="truncate text-base font-semibold text-slate-900">
              {title}
            </h2>
            {description && <p className="mt-1 text-xs text-slate-500">{description}</p>}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {headerActions}
            <button
              type="button"
              className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-primary-600"
              onClick={onClose}
              aria-label="Đóng"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto p-5">{children}</div>
        {footer && (
          <footer className="flex flex-wrap justify-end gap-2 border-t border-slate-100 bg-slate-50/75 p-4">
            {footer}
          </footer>
        )}
      </section>
    </div>,
    document.body
  );
}

/* ------------------------------ Toast Host ------------------------------ */
export function PortalToastHost() {
  const toasts = useStore((s) => s.toasts);
  const [exitingIds, setExitingIds] = useState([]);
  const [dismissedIds, setDismissedIds] = useState([]);
  const timersRef = useRef(new Map());

  const IC = { success: CheckCircle2, danger: XCircle, info: Info, warning: AlertTriangle };
  const CL = {
    success: "text-emerald-400",
    danger: "text-rose-400",
    info: "text-sky-400",
    warning: "text-amber-400",
  };

  useEffect(() => {
    const map = timersRef.current;
    return () => {
      for (const timer of map.values()) window.clearTimeout(timer);
      map.clear();
    };
  }, []);

  const dismissToast = useCallback((id) => {
    setExitingIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    if (timersRef.current.has(id)) return;
    const timer = window.setTimeout(() => {
      timersRef.current.delete(id);
      setDismissedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
      setExitingIds((prev) => prev.filter((x) => x !== id));
    }, 110);
    timersRef.current.set(id, timer);
  }, []);

  // Deduplicate identical messages while preserving order
  const seen = new Set();
  const visible = toasts.filter((t) => {
    if (dismissedIds.includes(t.id)) return false;
    const key = `${t.tone}:${t.message}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  if (!visible.length) return null;

  return (
    <div
      className="pointer-events-none fixed bottom-4 right-4 z-[65] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2"
      aria-live="polite"
      aria-atomic="false"
    >
      {visible.map((t) => {
        const Icon = IC[t.tone] || Info;
        const isExiting = exitingIds.includes(t.id);
        return (
          <div
            key={t.id}
            role={t.tone === "danger" ? "alert" : "status"}
            onKeyDown={(event) => {
              if (event.key === "Escape") dismissToast(t.id);
            }}
            className={cx(
              "pointer-events-auto flex items-start gap-3 rounded-xl border border-slate-800 bg-slate-900/95 px-4 py-3 text-sm text-white shadow-xl backdrop-blur-sm transition-transform duration-150",
              isExiting ? cx(motion.popoverExit, "pointer-events-none") : motion.popoverEnter
            )}
          >
            <Icon className={cx("mt-0.5 size-4 shrink-0", CL[t.tone] || CL.info)} aria-hidden="true" />
            <span className="min-w-0 flex-1 leading-relaxed">{t.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Đóng thông báo"
              className="rounded-md p-0.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-white"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

/* ------------------------------ Pagination ------------------------------ */
export function PortalPagination({ page, totalPages, onPageChange, className }) {
  const current = Math.max(0, Math.min(page, Math.max(0, totalPages - 1)));
  if (totalPages <= 1) return null;
  return (
    <nav className={cx("flex flex-wrap items-center justify-between gap-3", className)} aria-label="Phân trang">
      <span className={cx("text-sm text-slate-500", motion.tabular)}>
        Trang <strong className="text-slate-800">{current + 1}</strong> / {totalPages}
      </span>
      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          size="sm"
          variant="secondary"
          aria-label="Trang đầu"
          disabled={current === 0}
          onClick={() => onPageChange(0)}
        >
          Đầu
        </Button>
        <Button
          size="sm"
          variant="secondary"
          icon={ChevronLeft}
          aria-label="Trang trước"
          disabled={current === 0}
          onClick={() => onPageChange(current - 1)}
        >
          Trước
        </Button>
        <Button
          size="sm"
          variant="secondary"
          iconRight={ChevronRight}
          aria-label="Trang sau"
          disabled={current >= totalPages - 1}
          onClick={() => onPageChange(current + 1)}
        >
          Sau
        </Button>
        <Button
          size="sm"
          variant="secondary"
          aria-label="Trang cuối"
          disabled={current >= totalPages - 1}
          onClick={() => onPageChange(totalPages - 1)}
        >
          Cuối
        </Button>
      </div>
    </nav>
  );
}

/* ------------------------------ Skeleton & Error & Confirm ------------------------------ */
export function PortalSkeleton({ className, lines = 1 }) {
  return (
    <div className={cx("animate-pulse space-y-3", className)} aria-hidden="true">
      {Array.from({ length: lines }, (_, index) => (
        <div
          key={index}
          className={cx("h-4 rounded-md bg-slate-200/80", index === lines - 1 && lines > 1 ? "w-2/3" : "w-full")}
        />
      ))}
    </div>
  );
}

export function PortalErrorState({ title = "Không thể tải dữ liệu", description, onRetry }) {
  return (
    <Alert
      tone="danger"
      title={title}
      action={
        onRetry ? (
          <Button size="sm" variant="secondary" onClick={onRetry}>
            Thử lại
          </Button>
        ) : undefined
      }
    >
      {description || "Đã xảy ra sự cố khi xử lý yêu cầu."}
    </Alert>
  );
}

export function PortalConfirmModal({
  open,
  onClose,
  onConfirm,
  title = "Xác nhận thao tác",
  description,
  confirmLabel = "Xác nhận",
  cancelLabel = "Hủy",
  tone = "danger",
  busy = false,
}) {
  return (
    <Modal
      open={open}
      onClose={busy ? undefined : onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            {cancelLabel}
          </Button>
          <Button variant={tone === "danger" ? "danger" : "primary"} onClick={onConfirm} loading={busy}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-sm leading-relaxed text-slate-600">{description}</p>
    </Modal>
  );
}
