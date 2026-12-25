"use client";

import { useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { formatUnreadBadge } from "@/lib/notification-helpers";
import { useNotifications } from "@/lib/useNotifications";
import NotificationPopover from "./NotificationPopover";
import styles from "./NotificationBell.module.css";

export default function NotificationBell() {
  const {
    eligible,
    role,
    unreadCount,
    justIncreased,
    recentItems,
    recentLoading,
    recentError,
    refreshUnreadCount,
    loadRecent,
    markOneRead,
    markAllRead,
  } = useNotifications();

  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const btnRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, [open]);

  if (!eligible) return null;

  const badgeText = formatUnreadBadge(unreadCount);
  const ariaLabel = unreadCount > 0 ? `Thông báo (${badgeText} chưa đọc)` : "Thông báo";

  const handleToggle = () => {
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        loadRecent({ size: 8 });
        refreshUnreadCount({ silent: true });
      }
      return next;
    });
  };

  const handleClose = () => {
    setOpen(false);
    btnRef.current?.focus();
  };

  return (
    <div ref={wrapRef} className="relative shrink-0">
      <button
        ref={btnRef}
        type="button"
        onClick={handleToggle}
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={`${styles.bellBtn} ${open ? styles.bellBtnOpen : ""}`}
      >
        <Bell
          size={17}
          aria-hidden="true"
          className={justIncreased ? styles.bellIconRing : undefined}
        />
        {badgeText && (
          <span className={styles.badge} aria-hidden="true">
            {badgeText}
          </span>
        )}
      </button>

      <NotificationPopover
        open={open}
        onClose={handleClose}
        role={role}
        unreadCount={unreadCount}
        items={recentItems}
        loading={recentLoading}
        error={recentError}
        onFilterChange={(read) => loadRecent({ read, size: 8 })}
        onRetry={(read) => loadRecent({ read, size: 8 })}
        onMarkOneRead={markOneRead}
        onMarkAllRead={markAllRead}
      />
    </div>
  );
}
