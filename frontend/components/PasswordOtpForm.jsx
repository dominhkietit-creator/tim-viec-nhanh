"use client";
import Link from "next/link";
import { useState } from "react";
import { AlertTriangle, CheckCircle2, Eye, EyeOff } from "lucide-react";
import { apiRequest } from "@/lib/apiClient";
import { logout } from "@/lib/store";
import PasswordStrengthMeter from "./PasswordStrengthMeter";

export default function PasswordOtpForm({ session, onComplete }) {
  const changing = Boolean(session);
  const [email, setEmail] = useState("");
  const [step, setStep] = useState("request");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);

  const handlePasswordKey = (e) => {
    if (typeof e.getModifierState === "function") {
      setCapsLockOn(Boolean(e.getModifierState("CapsLock")));
    }
  };

  async function requestCode(event) {
    event.preventDefault();
    if (busy) return;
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
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const pw = String(data.get("newPassword") || newPassword);
    const conf = String(data.get("confirmation") || confirmation);
    setError("");
    if (pw !== conf) {
      setError("Hai mật khẩu mới không khớp.");
      return;
    }
    if (new TextEncoder().encode(pw).length > 72) {
      setError("Mật khẩu mới vượt quá 72 byte.");
      return;
    }
    setBusy(true);
    const body = { otp: data.get("otp"), newPassword: pw };
    try {
      await apiRequest(changing ? "/api/users/me/password" : "/api/auth/reset-password", {
        session, method: changing ? "PUT" : "POST", body: changing ? body : { ...body, email },
      });
      setNewPassword("");
      setConfirmation("");
      setStep("done");
      if (changing) {
        logout();
        onComplete?.();
      }
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }

  return (
    <div className="space-y-3">
      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
          {error}
        </p>
      )}
      {step === "request" && (
        <form className="grid gap-3" onSubmit={requestCode}>
          {changing ? (
            <label className="grid gap-1 text-xs font-semibold text-slate-700">
              Mật khẩu hiện tại
              <input
                className="tvn-input"
                type="password"
                name="currentPassword"
                autoComplete="current-password"
                maxLength={256}
                onKeyDown={handlePasswordKey}
                onKeyUp={handlePasswordKey}
                required
              />
            </label>
          ) : (
            <label className="grid gap-1 text-xs font-semibold text-slate-700">
              Email tài khoản
              <input className="tvn-input" type="email" name="email" defaultValue={email} autoComplete="email" maxLength={150} required />
            </label>
          )}
          <button className="tvn-primary justify-self-start" disabled={busy}>
            {busy ? "Đang gửi…" : "Gửi mã OTP"}
          </button>
        </form>
      )}
      {step === "confirm" && (
        <form className="grid gap-3" onSubmit={confirm}>
          <p role="status" className="text-xs leading-relaxed text-slate-600">
            {changing
              ? `Mã xác nhận đã gửi tới ${session.email}.`
              : `Nếu tài khoản có thể đặt lại mật khẩu, mã sẽ được gửi tới ${email}.`}{" "}
            Mã có hiệu lực 10 phút.
          </p>
          <label className="grid gap-1 text-xs font-semibold text-slate-700">
            Mã OTP (6 chữ số)
            <input className="tvn-input" name="otp" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required />
          </label>
          <label className="grid gap-1 text-xs font-semibold text-slate-700">
            Mật khẩu mới
            <div className="relative">
              <input
                className="tvn-input w-full pr-10"
                type={showNew ? "text" : "password"}
                name="newPassword"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                onKeyDown={handlePasswordKey}
                onKeyUp={handlePasswordKey}
                autoComplete="new-password"
                minLength={8}
                maxLength={72}
                required
              />
              <button
                type="button"
                onClick={() => setShowNew((v) => !v)}
                aria-label={showNew ? "Ẩn mật khẩu mới" : "Hiện mật khẩu mới"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                {showNew ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
              </button>
            </div>
            {capsLockOn && (
              <span role="status" className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700">
                <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
                Đang bật phím Caps Lock
              </span>
            )}
            <PasswordStrengthMeter password={newPassword} />
          </label>
          <label className="grid gap-1 text-xs font-semibold text-slate-700">
            Nhập lại mật khẩu mới
            <div className="relative">
              <input
                className="tvn-input w-full pr-10"
                type={showConfirm ? "text" : "password"}
                name="confirmation"
                value={confirmation}
                onChange={(e) => setConfirmation(e.target.value)}
                onKeyDown={handlePasswordKey}
                onKeyUp={handlePasswordKey}
                autoComplete="new-password"
                minLength={8}
                maxLength={72}
                required
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                aria-label={showConfirm ? "Ẩn mật khẩu xác nhận" : "Hiện mật khẩu xác nhận"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                {showConfirm ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
              </button>
            </div>
            {confirmation && (
              <span
                role="status"
                className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                  confirmation === newPassword ? "text-emerald-700" : "text-red-600"
                }`}
              >
                {confirmation === newPassword ? (
                  <>
                    <CheckCircle2 className="size-3.5 shrink-0" aria-hidden="true" />
                    Mật khẩu xác nhận khớp
                  </>
                ) : (
                  "Mật khẩu xác nhận chưa khớp"
                )}
              </span>
            )}
          </label>
          <div className="flex flex-wrap gap-2">
            <button className="tvn-primary" disabled={busy}>
              {busy ? "Đang xác nhận…" : "Xác nhận mật khẩu mới"}
            </button>
            <button type="button" className="tvn-secondary" disabled={busy} onClick={() => { setError(""); setStep("request"); }}>
              Yêu cầu mã khác
            </button>
          </div>
        </form>
      )}
      {step === "done" && (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm font-medium text-emerald-800">
          Đã cập nhật mật khẩu.{" "}
          <Link className="font-bold underline" href="/login">
            Đăng nhập bằng mật khẩu mới
          </Link>
        </p>
      )}
    </div>
  );
}
