const AUTH_TIMEOUT_MS = 5000;

export function extractBearerToken(authorization) {
  if (typeof authorization !== "string") return null;
  const match = authorization.match(/^Bearer\s+(\S+)$/i);
  return match ? match[1] : null;
}

export function decodeJwtPayloadUnsafe(token) {
  try {
    const parts = String(token || "").split(".");
    if (parts.length !== 3) return null;
    const base64 = parts[1].replaceAll("-", "+").replaceAll("_", "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const json =
      typeof atob === "function"
        ? atob(padded)
        : Buffer.from(padded, "base64").toString("utf8");
    return JSON.parse(json);
  } catch {
    return null;
  }
}

export function isRefreshJwt(token) {
  const payload = decodeJwtPayloadUnsafe(token);
  return payload?.type === "refresh";
}

/**
 * Server-side authentication helper for Next.js Route Handlers.
 * Validates the Bearer access token against auth-user-service and never
 * trusts client-supplied X-User-Id or X-User-Role headers.
 */
export async function authenticateServerRequest(request, { fetchImpl = fetch } = {}) {
  const rawAuth = request.headers.get("authorization");
  const token = extractBearerToken(rawAuth);
  if (!token || isRefreshJwt(token)) {
    return { ok: false, status: 401, message: "Chưa đăng nhập hoặc phiên không hợp lệ." };
  }

  const authorization = `Bearer ${token}`;
  const authUrl = process.env.AUTH_USER_SERVICE_URL || "http://localhost:8081";
  try {
    const result = await fetchImpl(new URL("/api/auth/session", authUrl), {
      headers: { Authorization: authorization },
      cache: "no-store",
      signal: AbortSignal.timeout(AUTH_TIMEOUT_MS),
    });
    if (!result.ok) {
      const status = result.status === 401 ? 401 : 502;
      return { ok: false, status, message: "Không thể xác thực phiên đăng nhập." };
    }
    const user = await result.json();
    if (!user?.id || !user?.role) {
      return { ok: false, status: 401, message: "Phiên đăng nhập không hợp lệ." };
    }
    return { ok: true, user, authorization };
  } catch {
    return { ok: false, status: 502, message: "Dịch vụ xác thực chưa sẵn sàng." };
  }
}

export async function requireCandidateSession(request, options) {
  const auth = await authenticateServerRequest(request, options);
  if (!auth.ok) return auth;
  if (auth.user.role !== "CANDIDATE") {
    return { ok: false, status: 403, message: "Hãy đăng nhập bằng tài khoản ứng viên để dùng tính năng này." };
  }
  return auth;
}
