import { NextResponse } from "next/server";
import { extractBearerToken, isRefreshJwt } from "@/lib/server-auth";

const UNTRUSTED_HEADERS = ["x-user-id", "x-user-role", "x-internal-token"];

export async function proxy(request) {
  const pathname = request.nextUrl?.pathname || "";
  if (pathname.startsWith("/api/internal/") || pathname === "/api/internal") {
    return NextResponse.json({ message: "Không được phép truy cập endpoint nội bộ." }, { status: 403 });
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
        { status: 401 }
      );
    }
    // Forward canonical Bearer access JWT to backend microservices (Backend Phase 1 JWT trust boundary).
    headers.set("authorization", `Bearer ${token}`);
  }

  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: "/api/:path*" };
