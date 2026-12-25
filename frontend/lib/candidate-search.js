/**
 * Pure domain helpers for Candidate public search, URL state sync,
 * recent searches, saved jobs, and Job Detail Apply CTA state (FE4.9A).
 * Zero React/store dependencies so every rule is directly unit-testable.
 */

export const RECENT_SEARCHES_STORAGE_KEY = "tvn_recent_job_searches_v1";
export const MAX_RECENT_SEARCHES = 5;

export function parseJobSearchParams(searchParams) {
  const get = (k) => (typeof searchParams?.get === "function" ? searchParams.get(k) : searchParams?.[k]) || "";
  const pageRaw = Number(get("page") || 0);
  const postedRaw = Number(get("postedWithinDays") || 0);
  const salaryMinRaw = Number(get("salaryMin") || 0);
  return {
    q: String(get("q") || get("keyword") || "").trim(),
    loc: String(get("loc") || get("location") || "").trim(),
    workType: String(get("workType") || "").trim(),
    level: String(get("level") || "").trim(),
    postedWithinDays: Number.isFinite(postedRaw) && postedRaw > 0 ? Math.min(365, Math.floor(postedRaw)) : "",
    salaryMin: Number.isFinite(salaryMinRaw) && salaryMinRaw > 0 ? Math.floor(salaryMinRaw) : "",
    sort: String(get("sort") || get("sortBy") || "latest").trim() || "latest",
    page: Number.isFinite(pageRaw) && pageRaw > 0 ? Math.floor(pageRaw) : 0,
  };
}

export function serializeJobSearchParams(state = {}) {
  const sp = new URLSearchParams();
  if (state.q && String(state.q).trim()) sp.set("q", String(state.q).trim());
  if (state.loc && String(state.loc).trim()) sp.set("loc", String(state.loc).trim());
  if (state.workType) sp.set("workType", String(state.workType));
  if (state.level) sp.set("level", String(state.level));
  if (state.postedWithinDays) sp.set("postedWithinDays", String(state.postedWithinDays));
  if (state.salaryMin) sp.set("salaryMin", String(state.salaryMin));
  if (state.sort && state.sort !== "latest") sp.set("sort", String(state.sort));
  if (Number(state.page) > 0) sp.set("page", String(Math.floor(Number(state.page))));
  return sp.toString();
}

export function buildPublicJobsApiQuery(state = {}, pageSize = 12) {
  const sp = new URLSearchParams();
  sp.set("page", String(Math.max(0, Number(state.page) || 0)));
  sp.set("size", String(Math.min(50, Math.max(1, Number(pageSize) || 12))));
  if (state.q && String(state.q).trim()) sp.set("keyword", String(state.q).trim().slice(0, 200));
  if (state.loc && String(state.loc).trim()) sp.set("location", String(state.loc).trim().slice(0, 200));
  if (state.workType) sp.set("workType", String(state.workType));
  if (state.level) sp.set("level", String(state.level));
  if (state.postedWithinDays) sp.set("postedWithinDays", String(state.postedWithinDays));
  if (state.salaryMin) sp.set("salaryMin", String(state.salaryMin));
  if (state.sort) sp.set("sortBy", String(state.sort));
  return sp.toString();
}

export function isJobExpired(job, nowMs = Date.now()) {
  if (!job?.expiresAt) return false;
  const ts = new Date(job.expiresAt).getTime();
  return Number.isFinite(ts) && ts < nowMs;
}

export function resolveJobApplyCtaState({ job, session = null, hasApplied = false, nowMs = Date.now() } = {}) {
  if (!job) {
    return { kind: "UNAVAILABLE", label: "Tin không còn khả dụng", disabled: true };
  }
  const status = String(job.status || "PUBLISHED").toUpperCase();
  if (status === "CLOSED") {
    return { kind: "CLOSED", label: "Tin đã đóng tuyển", disabled: true };
  }
  if (status !== "PUBLISHED") {
    return { kind: "UNAVAILABLE", label: "Tin chưa mở tuyển", disabled: true };
  }
  if (isJobExpired(job, nowMs)) {
    return { kind: "EXPIRED", label: "Đã hết hạn ứng tuyển", disabled: true };
  }
  if (!session?.id) {
    const nextPath = job.slug ? `/jobs/${job.slug}` : "/jobs";
    return {
      kind: "GUEST",
      label: "Đăng nhập để ứng tuyển",
      href: `/login?next=${encodeURIComponent(nextPath)}`,
      disabled: false,
    };
  }
  if (session.role === "RECRUITER" || session.role === "ADMIN") {
    return {
      kind: "WRONG_ROLE",
      label: "Chỉ dành cho tài khoản Ứng viên",
      disabled: true,
    };
  }
  if (hasApplied) {
    return {
      kind: "APPLIED",
      label: "Đã ứng tuyển vị trí này",
      href: "/my-jobs",
      disabled: false,
    };
  }
  return {
    kind: "CAN_APPLY",
    label: "Ứng tuyển ngay",
    href: job.slug ? `/jobs/${job.slug}/apply` : "/jobs",
    disabled: false,
  };
}

export function toggleSavedJobIds(currentIds = [], jobId) {
  const id = Number(jobId);
  if (!Number.isFinite(id)) return [...currentIds];
  const exists = currentIds.some((x) => Number(x) === id);
  return exists ? currentIds.filter((x) => Number(x) !== id) : [id, ...currentIds];
}

export function readRecentSearches(storage = typeof window !== "undefined" ? window.localStorage : null) {
  if (!storage) return [];
  try {
    const raw = storage.getItem(RECENT_SEARCHES_STORAGE_KEY);
    const arr = JSON.parse(raw || "[]");
    if (!Array.isArray(arr)) return [];
    return arr.filter((x) => typeof x === "string" && x.trim()).slice(0, MAX_RECENT_SEARCHES);
  } catch {
    return [];
  }
}

export function saveRecentSearch(term, storage = typeof window !== "undefined" ? window.localStorage : null) {
  const clean = String(term || "").trim().slice(0, 120);
  if (!clean || !storage) return readRecentSearches(storage);
  const prev = readRecentSearches(storage).filter((x) => x.toLowerCase() !== clean.toLowerCase());
  const next = [clean, ...prev].slice(0, MAX_RECENT_SEARCHES);
  try {
    storage.setItem(RECENT_SEARCHES_STORAGE_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export function removeRecentSearch(term, storage = typeof window !== "undefined" ? window.localStorage : null) {
  if (!storage) return [];
  const next = readRecentSearches(storage).filter((x) => x !== term);
  try {
    storage.setItem(RECENT_SEARCHES_STORAGE_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export function clearRecentSearches(storage = typeof window !== "undefined" ? window.localStorage : null) {
  if (!storage) return [];
  try {
    storage.removeItem(RECENT_SEARCHES_STORAGE_KEY);
  } catch {}
  return [];
}
