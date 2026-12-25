"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiRequest } from "./apiClient.js";
import { buildAdminQueryString } from "./portal-helpers.js";
import { useStore } from "./store.js";

export { buildAdminQueryString };

/**
 * Lean, reusable server-side pagination hook for Admin data tables.
 * Uses AbortController + monotonic sequence guard to prevent stale responses
 * from overwriting newer filter/page selections, and derives loading state
 * from the active request key (zero synchronous setState inside effects).
 */
export function useAdminPage(endpoint, queryParams = {}, { mapItem } = {}) {
  const accessToken = useStore((s) => s.session?.accessToken);
  const [tick, setTick] = useState(0);
  const seqRef = useRef(0);

  const qs = buildAdminQueryString(queryParams);

  const requestKey = accessToken && endpoint ? `${endpoint}?${qs}#${tick}` : "";

  const [state, setState] = useState({
    loadedKey: "",
    rows: [],
    totalElements: 0,
    totalPages: 0,
    page: 0,
    size: 20,
    error: "",
  });

  const reload = useCallback(() => setTick((n) => n + 1), []);

  useEffect(() => {
    if (!accessToken || !endpoint) return undefined;
    const controller = new AbortController();
    const seq = ++seqRef.current;
    const url = qs ? `${endpoint}?${qs}` : endpoint;

    apiRequest(url, { session: { accessToken }, signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted || seq !== seqRef.current) return;
        const raw = Array.isArray(res?.content) ? res.content : Array.isArray(res) ? res : [];
        const rows = typeof mapItem === "function" ? raw.map(mapItem) : raw;
        setState({
          loadedKey: requestKey,
          rows,
          totalElements: Number(res?.totalElements ?? rows.length),
          totalPages: Number(res?.totalPages ?? (rows.length > 0 ? 1 : 0)),
          page: Number(res?.page ?? res?.number ?? 0),
          size: Number(res?.size ?? 20),
          error: "",
        });
      })
      .catch((err) => {
        if (controller.signal.aborted || seq !== seqRef.current) return;
        setState((prev) => ({
          ...prev,
          loadedKey: requestKey,
          error: err?.message || "Không thể tải dữ liệu từ máy chủ.",
        }));
      });

    return () => controller.abort();
  }, [accessToken, endpoint, qs, requestKey, mapItem]);

  return {
    rows: state.rows,
    totalElements: state.totalElements,
    totalPages: state.totalPages,
    page: state.page,
    size: state.size,
    loading: Boolean(requestKey) && state.loadedKey !== requestKey,
    error: state.loadedKey === requestKey ? state.error : "",
    reload,
  };
}
