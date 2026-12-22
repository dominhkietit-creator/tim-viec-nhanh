import { Suspense } from "react";
import AuthForm from "@/components/AuthForm";

export const metadata = { title: "Đăng ký", robots: { index: false, follow: false } };

export default function RegisterPage() {
  return <Suspense fallback={<p className="tvn-wrap py-10">Đang tải…</p>}><AuthForm register /></Suspense>;
}

