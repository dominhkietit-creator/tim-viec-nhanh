/**
 * Validates user-supplied external URLs (company websites, meeting links, portfolios, credentials)
 * to prevent javascript:, data:, vbscript:, and protocol-relative XSS / open-redirect vectors.
 * Only http:// and https:// URLs are permitted.
 */
export function toSafeExternalUrl(raw) {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return null;
  // Block control characters, whitespace injection, and protocol-relative URLs
  if (/[\u0000-\u001F\u007F]/.test(trimmed) || trimmed.startsWith("//")) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}
