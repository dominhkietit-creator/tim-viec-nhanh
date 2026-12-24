"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Plus, Search, X } from "lucide-react";
import { NAV } from "@/lib/nav";
import { cx } from "@/lib/format";
import { filterCommands } from "@/lib/portal-helpers";
import motion from "./portal-motion.module.css";

export function buildPortalCommands(role) {
  const navItems = (NAV[role] || []).map((item) => ({
    id: `nav:${item.href}`,
    label: item.label,
    href: item.href,
    group: role === "ADMIN" ? "Quản trị" : "Không gian tuyển dụng",
    keywords: `${item.label} ${item.href}`,
    icon: item.icon,
  }));

  if (role === "RECRUITER") {
    return [
      {
        id: "action:new-job",
        label: "Đăng tin tuyển dụng mới",
        href: "/recruiter/jobs/new",
        group: "Thao tác nhanh",
        keywords: "dang tin tao tin moi job editor",
        icon: Plus,
      },
      ...navItems,
    ];
  }
  return navItems;
}

export function filterPortalCommands(role, query) {
  return filterCommands(buildPortalCommands(role), query);
}

export function PortalCommandPalette({ role, open, onClose }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef(null);
  const previousFocusRef = useRef(null);

  const results = useMemo(() => filterPortalCommands(role, query), [role, query]);
  const safeIndex = Math.min(selectedIndex, Math.max(0, results.length - 1));

  useEffect(() => {
    if (!open) return undefined;
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const t = window.setTimeout(() => inputRef.current?.focus(), 10);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.clearTimeout(t);
      document.body.style.overflow = prevOverflow;
      if (previousFocusRef.current && document.contains(previousFocusRef.current)) {
        previousFocusRef.current.focus({ preventScroll: true });
      }
    };
  }, [open]);

  if (!open) return null;

  const execute = (item) => {
    if (!item) return;
    setQuery("");
    setSelectedIndex(0);
    onClose();
    router.push(item.href);
  };

  const handleKeyDown = (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      setQuery("");
      onClose();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setSelectedIndex((prev) => (results.length ? (prev + 1) % results.length : 0));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setSelectedIndex((prev) => (results.length ? (prev - 1 + results.length) % results.length : 0));
    } else if (event.key === "Enter" && results[safeIndex]) {
      event.preventDefault();
      execute(results[safeIndex]);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center p-4 pt-[12vh]" role="presentation">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Đóng bảng lệnh"
        className={cx("absolute inset-0 bg-slate-950/45 backdrop-blur-[1.5px]", motion.backdropEnter)}
        onClick={() => { setQuery(""); onClose(); }}
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Tìm nhanh điều hướng"
        onKeyDown={handleKeyDown}
        className={cx(
          "relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl",
          motion.modalEnter
        )}
      >
        <div className="flex items-center gap-2.5 border-b border-slate-100 px-4 py-3">
          <Search className="size-4 shrink-0 text-slate-400" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setSelectedIndex(0); }}
            placeholder="Tìm trang hoặc thao tác nhanh (hỗ trợ tiếng Việt không dấu)…"
            aria-label="Từ khóa điều hướng"
            className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => { setQuery(""); onClose(); }}
            aria-label="Đóng"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2" role="listbox" aria-label="Kết quả điều hướng">
          {results.length === 0 ? (
            <p className="px-3 py-8 text-center text-sm text-slate-500">Không tìm thấy trang hoặc thao tác phù hợp.</p>
          ) : (
            results.map((item, idx) => {
              const Icon = item.icon;
              const active = idx === safeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => execute(item)}
                  className={cx(
                    "flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors",
                    active ? "bg-primary-50 text-primary-800" : "text-slate-700 hover:bg-slate-50"
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    {Icon && <Icon className={cx("size-4 shrink-0", active ? "text-primary-600" : "text-slate-400")} aria-hidden="true" />}
                    <span className="truncate font-medium">{item.label}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5 text-[11px] text-slate-400">
                    <span>{item.group}</span>
                    {active && <ArrowRight className="size-3.5 text-primary-600" aria-hidden="true" />}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <footer className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-4 py-2 text-[11px] text-slate-400">
          <span>↑↓ di chuyển · Enter mở · Esc đóng</span>
          <span>Ctrl + K</span>
        </footer>
      </section>
    </div>
  );
}
