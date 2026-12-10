import { Suspense } from "react";
import LoginClient from "./login-client";

export const metadata = { title: "Đăng nhập" };

export default function LoginPage() {
  return (
    <Suspense>
      <LoginClient />
    </Suspense>
  );
}

export const instant = false;
