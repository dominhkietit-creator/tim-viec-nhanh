"use client";

import { useSyncExternalStore } from "react";

const STORAGE_KEY = "jobconnect_saved_jobs";
const DEFAULT_SAVED = ["job-fpt"];
const listeners = new Set();
let cachedRaw = null;
let cachedList = DEFAULT_SAVED;

function subscribe(callback) {
  listeners.add(callback);
  const handleStorage = (e) => {
    if (e.key === STORAGE_KEY) callback();
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", handleStorage);
  }
  return () => {
    listeners.delete(callback);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", handleStorage);
    }
  };
}

function getSnapshot() {
  if (typeof window === "undefined") return DEFAULT_SAVED;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedList;
    cachedRaw = raw;
    if (!raw) {
      cachedList = DEFAULT_SAVED;
      return cachedList;
    }
    const parsed = JSON.parse(raw);
    cachedList = Array.isArray(parsed) ? parsed : DEFAULT_SAVED;
    return cachedList;
  } catch {
    return DEFAULT_SAVED;
  }
}

function getServerSnapshot() {
  return DEFAULT_SAVED;
}

export function useSavedJobs() {
  const savedIds = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const toggleSave = (id) => {
    const current = getSnapshot();
    const next = current.includes(id)
      ? current.filter((item) => item !== id)
      : [...current, id];
    const serialized = JSON.stringify(next);
    cachedRaw = serialized;
    cachedList = next;
    try {
      window.localStorage.setItem(STORAGE_KEY, serialized);
    } catch {
      // ignore storage errors
    }
    listeners.forEach((cb) => cb());
  };

  return { savedIds, toggleSave };
}
