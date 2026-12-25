import { NextResponse } from "next/server";
import { extractBearerToken, isRefreshJwt } from "@/lib/server-auth";

const UNTRUSTED_HEADERS = ["x-user-id", "x-user-role", "x-internal-token"];

function isBlockedInternalPath(rawPathname) {
  const candidates = [String(rawPathname || "")];
  try {
    candidates.push(decodeURIComponent(rawPathname || ""));
  } catch {
    // Malformed percent-encoding on /api/** should be blocked
    return true;
  }
  return candidates.some((p) => {
    const normalized = p.replace(/\\/g, "/").toLowerCase();
    return (
      normalized === "/api/internal" ||
      normalized.startsWith("/api/internal/") ||
      normalized.includes("/internal/") ||
      normalized.endsWith("/internal") ||
      normalized.includes("/../") ||
      normalized.endsWith("/..")
    );
  });
}

export async function proxy(request) {
  const pathname = request.nextUrl?.pathname || "";
  if (isBlockedInternalPath(pathname)) {
    return NextResponse.json(
      { message: "Không được phép truy cập endpoint nội bộ." },
      { status: 403, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } }
    );
  }

  const headers = new Headers(request.headers);
  // Always strip client-supplied identity & internal trust headers at the edge.
  for (const name of UNTRUSTED_HEADERS) {
    headers.delete(name);
  }

  const authorization = headers.get("authorization");
  if (authorization && !pathname.startsWith("/api/auth/")) {
    const token = extractBearerToken(authorization);
    if (!token || isRefreshJwt(token)) {
      return NextResponse.json(
        { message: "Token xác thực không hợp lệ hoặc không phải access token." },
        { status: 401, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } }
      );
    }
    // Forward canonical Bearer access JWT to backend microservices (Backend Phase 1 JWT trust boundary).
    headers.set("authorization", `Bearer ${token}`);
  }

  const response = NextResponse.next({ request: { headers } });
  if (authorization) {
    response.headers.set("Cache-Control", "no-store");
  }
  response.headers.set("X-Content-Type-Options", "nosniff");
  return response;
}

export const config = { matcher: "/api/:path*" };
