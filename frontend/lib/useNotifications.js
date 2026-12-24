"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import {
  applyMarkReadLocally,
  computeUnreadAfterMarkRead,
  fetchNotifications,
  fetchUnreadCount,
  isNotificationRoleSupported,
  markAllNotificationsRead,
  markNotificationRead,
} from "./notification-helpers";
import { useStore } from "./store";

const BASE_POLL_MS = 75_000;
const MAX_BACKOFF_MS = 300_000;
const CHANNEL_NAME = "tvn_notifications_sync";

let state = {
  userId: null,
  unreadCount: 0,
  initialized: false,
  justIncreased: false,
  recentItems: [],
  recentLoading: false,
  recentError: "",
};

const listeners = new Set();
let activeSession = null;
let subscriberCount = 0;
let pollTimer = null;
let pollAbort = null;
let inFlightCount = null;
let errorStreak = 0;
let channel = null;
let listenersBound = false;
const busyMarkIds = new Set();

function emit() {
  listeners.forEach((fn) => fn());
}

function setStoreState(patch) {
  state = { ...state, ...patch };
  emit();
}

function stopPolling() {
  if (pollTimer) {
    clearTimeout(pollTimer);
    pollTimer = null;
  }
  if (pollAbort) {
    pollAbort.abort();
    pollAbort = null;
  }
  inFlightCount = null;
}

function resetForUser(nextUserId) {
  stopPolling();
  busyMarkIds.clear();
  errorStreak = 0;
  state = {
    userId: nextUserId,
    unreadCount: 0,
    initialized: false,
    justIncreased: false,
    recentItems: [],
    recentLoading: false,
    recentError: "",
  };
  emit();
}

function broadcastSync(userId) {
  if (!channel || !userId) return;
  try {
    // Only send non-sensitive userId signal; NEVER send JWT or notification content.
    channel.postMessage({ type: "sync", userId });
  } catch {
    // Ignore BroadcastChannel restrictions
  }
}

function scheduleNextPoll() {
  if (pollTimer) {
    clearTimeout(pollTimer);
    pollTimer = null;
  }
  if (!activeSession || subscriberCount <= 0) return;
  if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
  const delay = Math.min(MAX_BACKOFF_MS, BASE_POLL_MS * Math.pow(2, Math.min(errorStreak, 2)));
  pollTimer = setTimeout(() => {
    pollTimer = null;
    refreshUnreadCount({ silent: true });
  }, delay);
}

export async function refreshUnreadCount({ silent = true } = {}) {
  const sess = activeSession;
  if (!sess?.accessToken || !isNotificationRoleSupported(sess.role)) return 0;
  if (inFlightCount) return inFlightCount;

  const targetUserId = sess.id;
  const controller = new AbortController();
  pollAbort = controller;

  inFlightCount = fetchUnreadCount(sess, controller.signal)
    .then((nextCount) => {
      if (controller.signal.aborted || activeSession?.id !== targetUserId) return state.unreadCount;
      errorStreak = 0;
      const increased = state.initialized && nextCount > state.unreadCount;
      setStoreState({
        userId: targetUserId,
        unreadCount: nextCount,
        initialized: true,
        justIncreased: increased,
      });
      if (increased) {
        setTimeout(() => {
          if (state.userId === targetUserId && state.justIncreased) {
            setStoreState({ justIncreased: false });
          }
        }, 1200);
      }
      return nextCount;
    })
    .catch(() => {
      if (!controller.signal.aborted && activeSession?.id === targetUserId) {
        errorStreak = Math.min(errorStreak + 1, 4);
      }
      return state.unreadCount;
    })
    .finally(() => {
      if (pollAbort === controller) pollAbort = null;
      inFlightCount = null;
      if (silent) scheduleNextPoll();
    });

  return inFlightCount;
}

function handleVisibilityChange() {
  if (typeof document === "undefined") return;
  if (document.visibilityState === "hidden") {
    if (pollTimer) {
      clearTimeout(pollTimer);
      pollTimer = null;
    }
  } else if (document.visibilityState === "visible" && activeSession && subscriberCount > 0) {
    refreshUnreadCount({ silent: true });
  }
}

function bindGlobalListeners() {
  if (listenersBound || typeof window === "undefined") return;
  listenersBound = true;
  document.addEventListener("visibilitychange", handleVisibilityChange);
  if (typeof BroadcastChannel !== "undefined") {
    try {
      channel = new BroadcastChannel(CHANNEL_NAME);
      channel.onmessage = (ev) => {
        if (ev?.data?.type === "sync" && activeSession?.id && ev.data.userId === activeSession.id) {
          refreshUnreadCount({ silent: true });
        }
      };
    } catch {
      channel = null;
    }
  }
}

function unbindGlobalListenersIfIdle() {
  if (!listenersBound || subscriberCount > 0 || typeof window === "undefined") return;
  listenersBound = false;
  document.removeEventListener("visibilitychange", handleVisibilityChange);
  stopPolling();
  if (channel) {
    try {
      channel.close();
    } catch {}
    channel = null;
  }
}

function subscribe(listener) {
  listeners.add(listener);
  subscriberCount += 1;
  bindGlobalListeners();
  return () => {
    listeners.delete(listener);
    subscriberCount = Math.max(0, subscriberCount - 1);
    unbindGlobalListenersIfIdle();
  };
}

function getSnapshot() {
  return state;
}

export function useNotifications() {
  const session = useStore((s) => s.session);
  const ready = useStore((s) => s.ready);
  const eligible = Boolean(ready && session?.accessToken && isNotificationRoleSupported(session?.role));
  const snap = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  useEffect(() => {
    if (!eligible) {
      activeSession = null;
      if (state.userId !== null || state.unreadCount !== 0 || state.recentItems.length > 0) {
        resetForUser(null);
      }
      return;
    }

    const userChanged = activeSession?.id !== session.id || state.userId !== session.id;
    activeSession = session;
    if (userChanged) {
      resetForUser(session.id);
      refreshUnreadCount({ silent: true });
    } else if (!state.initialized && !inFlightCount) {
      refreshUnreadCount({ silent: true });
    }
  }, [eligible, session]);

  const loadRecent = useCallback(
    async ({ read = undefined, size = 8 } = {}) => {
      if (!eligible || !activeSession) return [];
      const targetUserId = activeSession.id;
      setStoreState({ recentLoading: true, recentError: "" });
      try {
        const res = await fetchNotifications({ read, page: 0, size }, activeSession);
        if (activeSession?.id !== targetUserId) return [];
        const items = Array.isArray(res?.content) ? res.content : Array.isArray(res) ? res : [];
        setStoreState({ recentItems: items, recentLoading: false, recentError: "" });
        return items;
      } catch (err) {
        if (activeSession?.id !== targetUserId) return [];
        setStoreState({
          recentLoading: false,
          recentError:
            err?.status === 401
              ? "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."
              : err?.message || "Không thể tải danh sách thông báo.",
        });
        return [];
      }
    },
    [eligible]
  );

  const markOneRead = useCallback(
    async (notification) => {
      if (!eligible || !activeSession || !notification?.id) return null;
      if (notification.readAt || busyMarkIds.has(notification.id)) return notification;
      const targetUserId = activeSession.id;
      busyMarkIds.add(notification.id);

      const prevItems = state.recentItems;
      const prevCount = state.unreadCount;
      const optimisticTs = new Date().toISOString();
      setStoreState({
        recentItems: applyMarkReadLocally(prevItems, notification.id, optimisticTs),
        unreadCount: computeUnreadAfterMarkRead(prevCount, true),
      });

      try {
        const updated = await markNotificationRead(notification.id, activeSession);
        if (activeSession?.id !== targetUserId) return null;
        setStoreState({
          recentItems: applyMarkReadLocally(state.recentItems, notification.id, updated?.readAt || optimisticTs),
        });
        broadcastSync(targetUserId);
        return updated;
      } catch (err) {
        if (activeSession?.id === targetUserId) {
          setStoreState({ recentItems: prevItems, unreadCount: prevCount });
          refreshUnreadCount({ silent: true });
        }
        throw err;
      } finally {
        busyMarkIds.delete(notification.id);
      }
    },
    [eligible]
  );

  const markAllRead = useCallback(async () => {
    if (!eligible || !activeSession) return 0;
    const targetUserId = activeSession.id;
    const snapshotIds = new Set(state.recentItems.filter((i) => !i.readAt).map((i) => i.id));
    const updatedCount = await markAllNotificationsRead(activeSession);
    if (activeSession?.id !== targetUserId) return 0;

    // Mark only items we already saw; then sync authoritative unreadCount from server
    // so any notification arriving concurrently is never falsely cleared.
    const nowTs = new Date().toISOString();
    setStoreState({
      recentItems: state.recentItems.map((i) => (snapshotIds.has(i.id) ? { ...i, readAt: i.readAt || nowTs } : i)),
    });
    await refreshUnreadCount({ silent: true });
    broadcastSync(targetUserId);
    return Number(updatedCount || 0);
  }, [eligible]);

  return {
    eligible,
    role: session?.role || null,
    unreadCount: eligible && snap.userId === session?.id ? snap.unreadCount : 0,
    justIncreased: eligible && snap.userId === session?.id ? snap.justIncreased : false,
    recentItems: eligible && snap.userId === session?.id ? snap.recentItems : [],
    recentLoading: snap.recentLoading,
    recentError: snap.recentError,
    refreshUnreadCount,
    loadRecent,
    markOneRead,
    markAllRead,
  };
}
