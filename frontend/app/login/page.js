import { Suspense } from "react";
import AuthForm from "@/components/AuthForm";

export const metadata = { title: "Đăng nhập", robots: { index: false, follow: false } };

export default function LoginPage() {
  return <Suspense fallback={<p className="tvn-wrap py-10">Đang tải…</p>}><AuthForm /></Suspense>;
}
