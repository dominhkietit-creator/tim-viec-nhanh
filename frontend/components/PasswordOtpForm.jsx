"use client";
import Link from "next/link";
import { useState } from "react";
import { apiRequest } from "@/lib/apiClient";
import { logout } from "@/lib/store";

export default function PasswordOtpForm({ session, onComplete }) {
  const changing = Boolean(session);
  const [email, setEmail] = useState("");
  const [step, setStep] = useState("request");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function requestCode(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = changing ? "" : String(data.get("email")).trim();
    setError("");
    setBusy(true);
    try {
      await apiRequest(changing ? "/api/users/me/password/otp" : "/api/auth/forgot-password", {
        session, method: "POST", body: changing ? { currentPassword: data.get("currentPassword") } : { email: value },
      });
      if (!changing) setEmail(value);
      setStep("confirm");
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }

  async function confirm(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const newPassword = data.get("newPassword");
    setError("");
    if (newPassword !== data.get("confirmation")) {
      setError("Hai mật khẩu mới không khớp.");
      return;
    }
    if (new TextEncoder().encode(newPassword).length > 72) {
      setError("Mật khẩu mới vượt quá 72 byte.");
      return;
    }
    setBusy(true);
    const body = { otp: data.get("otp"), newPassword };
    try {
      await apiRequest(changing ? "/api/users/me/password" : "/api/auth/reset-password", {
        session, method: changing ? "PUT" : "POST", body: changing ? body : { ...body, email },
      });
      setStep("done");
      if (changing) {
        logout();
        onComplete?.();
      }
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }

  return <div className="space-y-3">
    {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
    {step === "request" && <form className="grid gap-3" onSubmit={requestCode}>
      {changing ? <label className="grid gap-1 text-sm font-medium">Mật khẩu hiện tại
        <input className="tvn-input" type="password" name="currentPassword" autoComplete="current-password" maxLength={256} required />
      </label> : <label className="grid gap-1 text-sm font-medium">Email tài khoản
        <input className="tvn-input" type="email" name="email" defaultValue={email} autoComplete="email" maxLength={150} required />
      </label>}
      <button className="tvn-primary justify-self-start" disabled={busy}>{busy ? "Đang gửi…" : "Gửi mã OTP"}</button>
    </form>}
    {step === "confirm" && <form className="grid gap-3" onSubmit={confirm}>
      <p role="status" className="text-sm text-slate-600">{changing
        ? `Mã xác nhận đã gửi tới ${session.email}.`
        : `Nếu tài khoản có thể đặt lại mật khẩu, mã sẽ được gửi tới ${email}.`} Mã có hiệu lực 10 phút.</p>
      <label className="grid gap-1 text-sm font-medium">Mã OTP
        <input className="tvn-input" name="otp" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required />
      </label>
      <label className="grid gap-1 text-sm font-medium">Mật khẩu mới
        <input className="tvn-input" type="password" name="newPassword" autoComplete="new-password" minLength={8} maxLength={72} required />
      </label>
      <label className="grid gap-1 text-sm font-medium">Nhập lại mật khẩu mới
        <input className="tvn-input" type="password" name="confirmation" autoComplete="new-password" minLength={8} maxLength={72} required />
      </label>
      <div className="flex flex-wrap gap-2">
        <button className="tvn-primary" disabled={busy}>{busy ? "Đang xác nhận…" : "Xác nhận mật khẩu mới"}</button>
        <button type="button" className="tvn-secondary" disabled={busy} onClick={() => { setError(""); setStep("request"); }}>Yêu cầu mã khác</button>
      </div>
    </form>}
    {step === "done" && <p role="status" className="text-emerald-800">Đã cập nhật mật khẩu. <Link className="underline" href="/login">Đăng nhập bằng mật khẩu mới</Link></p>}
  </div>;
}
