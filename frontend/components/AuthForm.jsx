"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import CareerAuthLayout from "./CareerAuthLayout";
import { homeOf, loginWithCredentials, registerAccount } from "@/lib/store";

function returnPath(value) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return "";
  const url = new URL(value, "http://localhost");
  return /^(\/profile|\/ai-studio|\/my-jobs|\/notifications|\/saved|\/pricing(?:\/result)?|\/jobs(?:\/[a-z0-9-]+(?:\/apply)?)?|\/recruiter(?:\/[a-z-]+)*|\/admin(?:\/[a-z-]+)?)$/.test(url.pathname) ? url.pathname + url.search + url.hash : "";
}

export default function AuthForm({ register = false }) {
  const router = useRouter();
  const search = useSearchParams();
  const next = returnPath(search.get("next"));
  const link = (path) => next ? `${path}?next=${encodeURIComponent(next)}` : path;
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    setPending(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email")).trim();
    const password = String(form.get("password"));
    const result = register
      ? await registerAccount({ email, password, fullName: String(form.get("fullName")).trim(), role: form.get("role") })
      : await loginWithCredentials(email, password);
    setPending(false);
    if (!result.ok) return setError(result.error);
    router.push(next || homeOf(result.user.role));
  }

  return <CareerAuthLayout title={register ? "Tạo tài khoản" : "Đăng nhập"} description={register ? "Chọn loại tài khoản và điền thông tin để bắt đầu." : "Nhập email và mật khẩu để mở tài khoản của bạn."}>
      {!register && search.get("password") === "changed" && <p role="status" className="mt-3 text-sm text-emerald-800">Đã đổi mật khẩu. Hãy đăng nhập bằng mật khẩu mới.</p>}
      <form onSubmit={submit} className="mt-5 grid gap-4">
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        {register && <>
          <label className="grid gap-1 text-sm font-semibold">Họ và tên<input className="tvn-input" name="fullName" autoComplete="name" required /></label>
          <label className="grid gap-1 text-sm font-semibold">Loại tài khoản<select name="role" defaultValue={next.startsWith("/recruiter") ? "RECRUITER" : "CANDIDATE"} className="tvn-input"><option value="CANDIDATE">Ứng viên</option><option value="RECRUITER">Nhà tuyển dụng</option></select></label>
        </>}
        <label className="grid gap-1 text-sm font-semibold">Email<input className="tvn-input" type="email" name="email" autoComplete="email" required /></label>
        <label className="grid gap-1 text-sm font-semibold">Mật khẩu<input className="tvn-input" type="password" name="password" autoComplete={register ? "new-password" : "current-password"} minLength={register ? 8 : undefined} required /></label>
        {!register && <Link href="/forgot-password" className="justify-self-end text-sm font-semibold text-blue-800 underline">Quên mật khẩu?</Link>}
        <button className="tvn-primary justify-center" disabled={pending}>{pending ? "Đang xử lý…" : register ? "Đăng ký" : "Đăng nhập"}</button>
      </form>
      <p className="mt-5 text-sm text-slate-600">{register ? "Đã có tài khoản?" : "Chưa có tài khoản?"} <Link className="font-semibold text-blue-800 underline" href={link(register ? "/login" : "/register")}>{register ? "Đăng nhập" : "Đăng ký"}</Link></p>
  </CareerAuthLayout>;
}

