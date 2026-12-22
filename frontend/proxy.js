import { NextResponse } from "next/server";

export async function proxy(request) {
  const headers = new Headers(request.headers);
  for (const name of ["x-user-id", "x-user-role", "x-internal-token"]) headers.delete(name);
  const authorization = headers.get("authorization");
  if (authorization && !request.nextUrl.pathname.startsWith("/api/auth/")) {
    const authUrl = process.env.AUTH_USER_SERVICE_URL || "http://localhost:8081";
    try {
      const result = await fetch(new URL("/api/auth/session", authUrl), {
        headers: { authorization },
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      });
      if (!result.ok) {
        const status = result.status === 401 ? 401 : 502;
        return NextResponse.json({ message: "Không thể xác thực phiên đăng nhập." }, { status });
      }
      const user = await result.json();
      headers.set("x-user-id", String(user.id));
      headers.set("x-user-role", user.role);
      headers.delete("authorization");
    } catch {
      return NextResponse.json({ message: "Dịch vụ xác thực chưa sẵn sàng." }, { status: 502 });
    }
  }
  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: "/api/:path*" };
