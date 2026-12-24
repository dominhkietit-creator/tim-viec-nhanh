/**
 * Safe internal return-URL validator for Login/Register redirects (FE5.3B).
 * Preserves full Candidate, CV Builder, AI Studio, Jobs, Companies, Recruiter & Admin paths
 * while blocking open redirects (//, \, external origins, javascript:).
 */
const ALLOWED_RETURN_PATH =
  /^(\/profile|\/ai-studio|\/my-jobs(?:\/(?:overview|interviews|offers))?|\/notifications|\/saved|\/pricing(?:\/result)?|\/cv-templates(?:\/builder)?|\/jobs(?:\/[a-z0-9-]+(?:\/apply)?)?|\/companies(?:\/[0-9]+)?|\/recruiter(?:\/[a-z-]+)*|\/admin(?:\/[a-z-]+)?)$/;

export function resolveSafeReturnPath(value) {
  if (!value || typeof value !== "string") return "";
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return "";
  try {
    const url = new URL(value, "http://localhost");
    if (url.origin !== "http://localhost") return "";
    return ALLOWED_RETURN_PATH.test(url.pathname)
      ? url.pathname + url.search + url.hash
      : "";
  } catch {
    return "";
  }
}

export function isJobClosedOrExpired(job, nowMs = Date.now()) {
  if (!job || typeof job !== "object") return false;
  if (job.status && String(job.status).toUpperCase() !== "PUBLISHED") return true;
  if (job.expiresAt) {
    const exp = new Date(job.expiresAt).getTime();
    if (Number.isFinite(exp) && exp < nowMs) return true;
  }
  return false;
}
