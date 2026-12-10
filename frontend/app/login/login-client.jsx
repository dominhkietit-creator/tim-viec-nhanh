"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { LogIn, Sparkles, ChevronRight } from "lucide-react";
import { Logo } from "@/components/logo";
import { Alert, Avatar, Button, Input, Card } from "@/components/ui";
import { loginAs, loginWithCredentials, homeOf, useStore } from "@/lib/store";
import { ROLE_LABEL } from "@/lib/format";

export default function LoginClient() {
  const router = useRouter();
  const next = useSearchParams().get("next");
  const demos = useStore((s) => s.demoAccounts);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const go = (acc) => router.push(next && next.startsWith(`/${acc.role.toLowerCase()}`) ? next : homeOf(acc.role));

  const submit = (e) => {
    e.preventDefault();
    const r = loginWithCredentials(email, password);
    if (!r.ok) return setError(r.error);
    go(r.user);
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="flex flex-col px-4 py-8 sm:px-10">
        <Logo />
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Chào mừng trở lại</h1>
          <p className="mt-2 text-slate-600">Đăng nhập để tiếp tục hành trình tìm việc của bạn.</p>
          <form onSubmit={submit} className="mt-8 space-y-4" noValidate>
            {error && <Alert tone="danger">{error}</Alert>}
            <Input label="Email" type="email" autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); setError(""); }} placeholder="ten@truong.edu.vn" />
            <Input label="Mật khẩu" type="password" autoComplete="current-password" value={password} onChange={(e) => { setPassword(e.target.value); setError(""); }} placeholder="••••••••" />
            <Button type="submit" className="w-full" size="lg" icon={LogIn}>Đăng nhập</Button>
          </form>
          <p className="mt-6 text-center text-sm text-slate-600">Chưa có tài khoản? <Link href="/register" className="font-semibold text-primary-600 hover:underline">Đăng ký miễn phí</Link></p>
        </div>
      </div>

      <div className="bg-slate-900 px-4 py-10 text-white sm:px-10 lg:flex lg:flex-col lg:justify-center">
        <div className="mx-auto w-full max-w-md">
          <p className="flex items-center gap-2 text-sm font-semibold text-primary-300"><Sparkles className="size-4" /> Chế độ demo – không cần mật khẩu</p>
          <h2 className="mt-2 text-2xl font-bold">Chọn một tài khoản mẫu</h2>
          <p className="mt-1 text-sm text-slate-300">Mỗi tài khoản minh họa một vai trò/gói khác nhau theo ma trận phân quyền trong tài liệu thiết kế.</p>
          <div className="mt-6 space-y-2.5">
            {demos.map((d) => (
              <button key={d.key} onClick={() => { loginAs(d.key); go(d); }} className="group flex w-full items-center gap-3 rounded-2xl bg-white/5 p-3.5 text-left ring-1 ring-white/10 transition hover:bg-white/10">
                <Avatar name={d.fullName} tone={d.role === "ADMIN" ? "danger" : "primary"} />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{d.label}</span>
                  <span className="block truncate text-xs text-slate-300">{d.fullName} · {d.desc}</span>
                </span>
                <ChevronRight className="size-5 text-slate-400 transition group-hover:translate-x-0.5" />
              </button>
            ))}
          </div>
          <p className="mt-5 text-xs text-slate-400">Vai trò: {Object.values(ROLE_LABEL).join(" · ")}. Dữ liệu chỉ lưu trong bộ nhớ trình duyệt.</p>
        </div>
      </div>
    </div>
  );
}
