"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  ArrowRight,
  Award,
  Bell,
  BriefcaseBusiness,
  CalendarClock,
  Check,
  CheckCheck,
  CheckCircle2,
  Loader2,
  Mail,
  RefreshCw,
  X,
} from "lucide-react";
import {
  formatRelativeTimeVi,
  getNotificationTypeMeta,
  resolveNotificationRoute,
} from "@/lib/notification-helpers";

const GROUP_ICONS = {
  application: BriefcaseBusiness,
  invitation: Mail,
  interview: CalendarClock,
  offer: Award,
  hired: CheckCircle2,
  system: Bell,
};

const TONE_ICON_BG = {
  primary: "bg-sky-50 text-[#0284C7]",
  success: "bg-emerald-50 text-emerald-600",
  warning: "bg-amber-50 text-amber-600",
  danger: "bg-red-50 text-red-600",
  neutral: "bg-slate-100 text-slate-600",
};

export default function NotificationPopover({
  open,
  onClose,
  role,
  unreadCount,
  items,
  loading,
  error,
  onFilterChange,
  onRetry,
  onMarkOneRead,
  onMarkAllRead,
}) {
  const router = useRouter();
  const [filterMode, setFilterMode] = useState("ALL"); // "ALL" | "UNREAD"
  const [markingAll, setMarkingAll] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const centerHref = role === "RECRUITER" ? "/recruiter/notifications" : "/notifications";

  const switchFilter = (mode) => {
    setFilterMode(mode);
    onFilterChange(mode === "UNREAD" ? false : undefined);
  };

  const handleMarkAll = async () => {
    if (markingAll || unreadCount <= 0) return;
    setMarkingAll(true);
    try {
      await onMarkAllRead();
      if (filterMode === "UNREAD") {
        onFilterChange(false);
      }
    } catch {
      // Handled silently; list stays consistent
    } finally {
      setMarkingAll(false);
    }
  };

  const handleItemClick = async (item) => {
    const dest = resolveNotificationRoute(item, role);
    if (!item.readAt) {
      onMarkOneRead(item).catch(() => {});
    }
    onClose();
    router.push(dest);
  };

  const panelBody = (
    <div className="flex max-h-[min(520px,calc(100vh-6rem))] flex-col overflow-hidden rounded-2xl border border-slate-200/95 bg-white shadow-2xl shadow-slate-900/15">
      {/* Header */}
      <div className="border-b border-slate-100 px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-extrabold text-[#12263F]">Thông báo</h2>
            {unreadCount > 0 && (
              <span className="inline-flex items-center rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-bold text-[#0369A1]">
                {unreadCount > 99 ? "99+" : unreadCount} chưa đọc
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {unreadCount > 0 && (
              <button
                type="button"
                disabled={markingAll}
                onClick={handleMarkAll}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-[#0284C7] hover:bg-sky-50 disabled:opacity-50 cursor-pointer"
              >
                {markingAll ? (
                  <Loader2 size={12} className="animate-spin" aria-hidden="true" />
                ) : (
                  <CheckCheck size={13} aria-hidden="true" />
                )}
                <span>Đọc tất cả</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng thông báo"
              className="inline-flex size-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer sm:hidden"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Filter tabs */}
        <div className="mt-2.5 flex items-center gap-1.5" role="tablist" aria-label="Lọc nhanh thông báo">
          {[
            { id: "ALL", label: "Tất cả" },
            { id: "UNREAD", label: "Chưa đọc" },
          ].map((tab) => {
            const active = filterMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => switchFilter(tab.id)}
                className={`rounded-full px-3 py-1 text-xs font-bold transition-colors cursor-pointer ${
                  active ? "bg-[#12263F] text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto overscroll-contain">
        {loading && (
          <div className="space-y-2 p-3" aria-busy="true" aria-label="Đang tải thông báo">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 animate-pulse rounded-xl bg-slate-100" />
            ))}
          </div>
        )}

        {!loading && error && (
          <div className="p-5 text-center">
            <AlertCircle size={22} className="mx-auto text-red-500" aria-hidden="true" />
            <p className="mt-2 text-xs font-medium text-slate-700">{error}</p>
            <button
              type="button"
              onClick={() => onRetry(filterMode === "UNREAD" ? false : undefined)}
              className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#0284C7] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#0369A1] cursor-pointer"
            >
              <RefreshCw size={12} aria-hidden="true" />
              Thử lại
            </button>
          </div>
        )}

        {!loading && !error && items.length === 0 && (
          <div className="px-5 py-10 text-center">
            <div className="mx-auto flex size-10 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <Bell size={18} aria-hidden="true" />
            </div>
            <p className="mt-2.5 text-xs font-bold text-[#12263F]">
              {filterMode === "UNREAD" ? "Không có thông báo chưa đọc" : "Chưa có thông báo nào"}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              {filterMode === "UNREAD"
                ? "Bạn đã xem hết các cập nhật mới nhất."
                : "Các cập nhật về hồ sơ, lịch phỏng vấn và thư mời sẽ hiển thị tại đây."}
            </p>
          </div>
        )}

        {!loading && !error && items.length > 0 && (
          <ul className="divide-y divide-slate-100">
            {items.map((item) => {
              const meta = getNotificationTypeMeta(item.type);
              const Icon = GROUP_ICONS[meta.group] || Bell;
              const unread = !item.readAt;
              return (
                <li key={item.id} className={unread ? "bg-sky-50/45" : "bg-white"}>
                  <div className="flex items-start gap-2.5 px-3.5 py-3 transition-colors hover:bg-slate-50">
                    <button
                      type="button"
                      onClick={() => handleItemClick(item)}
                      className="flex min-w-0 flex-1 items-start gap-2.5 text-left cursor-pointer"
                    >
                      <span
                        className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl ${
                          TONE_ICON_BG[meta.tone] || TONE_ICON_BG.neutral
                        }`}
                      >
                        <Icon size={15} aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-start justify-between gap-2">
                          <span className="line-clamp-1 text-xs font-bold text-[#12263F]">
                            {item.title || meta.label}
                          </span>
                          {unread && (
                            <span
                              className="mt-1 size-2 shrink-0 rounded-full bg-[#0284C7]"
                              aria-label="Chưa đọc"
                            />
                          )}
                        </span>
                        {item.message && (
                          <span className="mt-0.5 line-clamp-2 block text-[11px] leading-relaxed text-slate-600">
                            {item.message}
                          </span>
                        )}
                        <span className="mt-1 block text-[10px] font-semibold text-slate-400">
                          {formatRelativeTimeVi(item.createdAt)}
                        </span>
                      </span>
                    </button>

                    {unread && (
                      <button
                        type="button"
                        title="Đánh dấu đã đọc"
                        aria-label={`Đánh dấu đã đọc: ${item.title || meta.label}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onMarkOneRead(item).catch(() => {});
                        }}
                        className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-sky-100 hover:text-[#0284C7] cursor-pointer"
                      >
                        <Check size={14} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Footer */}
      <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom,0px))] sm:pb-2.5">
        <Link
          href={centerHref}
          onClick={onClose}
          className="flex items-center justify-center gap-1.5 text-xs font-bold text-[#0284C7] hover:text-[#0369A1]"
        >
          <span>Xem tất cả thông báo</span>
          <ArrowRight size={13} aria-hidden="true" />
        </Link>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Popover */}
      <div
        role="dialog"
        aria-label="Danh sách thông báo gần đây"
        className="tvn-dropdown-in absolute right-0 top-12 z-50 hidden w-[390px] sm:block"
      >
        {panelBody}
      </div>

      {/* Mobile Bottom Sheet rendered into document.body so Navbar backdrop-filter never traps fixed positioning */}
      {typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Danh sách thông báo gần đây"
            className="fixed inset-0 z-[70] flex items-end sm:hidden"
          >
            <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px]" onClick={onClose} />
            <div className="relative z-10 w-full px-2 pb-2">{panelBody}</div>
          </div>,
          document.body
        )}
    </>
  );
}
