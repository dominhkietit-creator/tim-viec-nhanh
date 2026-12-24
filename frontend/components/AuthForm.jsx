"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState, useSyncExternalStore } from "react";
import { AlertTriangle, BriefcaseBusiness, CheckCircle2, Eye, EyeOff, Loader2, ShieldCheck, UserRound } from "lucide-react";
import CareerAuthLayout from "./CareerAuthLayout";
import PasswordStrengthMeter from "./PasswordStrengthMeter";
import { resolveSafeReturnPath } from "@/lib/auth-return-path";
import { homeOf, loginWithCredentials, registerAccount } from "@/lib/store";

const subscribeNoop = () => () => {};
const getIsLocalHost = () =>
  typeof window !== "undefined" &&
  (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");
const getServerIsLocalHost = () => false;

const LOCAL_DEMO_ACCOUNTS = [
  {
    key: "candidate",
    roleLabel: "Ứng viên",
    email: "candidate01@tvn.example.test",
    envHint: "DEMO_SEED_PASSWORD",
    icon: UserRound,
  },
  {
    key: "recruiter",
    roleLabel: "Nhà tuyển dụng",
    email: "recruiter01@tvn.example.test",
    envHint: "DEMO_SEED_PASSWORD",
    icon: BriefcaseBusiness,
  },
  {
    key: "admin",
    roleLabel: "Quản trị viên",
    email: "admin@tvn.vn",
    envHint: "ADMIN_PASSWORD",
    icon: ShieldCheck,
  },
];

export default function AuthForm({ register = false }) {
  const router = useRouter();
  const search = useSearchParams();
  const next = resolveSafeReturnPath(search.get("next"));
  const link = (path) => (next ? `${path}?next=${encodeURIComponent(next)}` : path);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [email, setEmail] = useState("");
  const [passwordValue, setPasswordValue] = useState("");
  const [confirmValue, setConfirmValue] = useState("");
  const [selectedDemoKey, setSelectedDemoKey] = useState("");
  const isLocalEnv = useSyncExternalStore(subscribeNoop, getIsLocalHost, getServerIsLocalHost);
  const passwordInputRef = useRef(null);

  const handlePasswordKey = (e) => {
    if (typeof e.getModifierState === "function") {
      setCapsLockOn(Boolean(e.getModifierState("CapsLock")));
    }
  };

  const handleSelectDemoAccount = (account) => {
    setEmail(account.email);
    setSelectedDemoKey(account.key);
    setError("");
    passwordInputRef.current?.focus();
  };

  async function submit(event) {
    event.preventDefault();
    if (pending) return;
    setError("");
    const form = new FormData(event.currentTarget);
    const submittedEmail = String(form.get("email") || email).trim();
    const password = String(form.get("password") || passwordValue);
    if (register) {
      if (new TextEncoder().encode(password).length > 72) {
        return setError("Mật khẩu quá dài, vui lòng rút ngắn lại.");
      }
      if (password !== confirmValue) {
        return setError("Mật khẩu xác nhận chưa khớp.");
      }
    }
    const rawRole = String(form.get("role") || "CANDIDATE").toUpperCase();
    const safeRole = rawRole === "RECRUITER" ? "RECRUITER" : "CANDIDATE";
    setPending(true);
    const result = register
      ? await registerAccount({
          email: submittedEmail,
          password,
          fullName: String(form.get("fullName")).trim(),
          role: safeRole,
        })
      : await loginWithCredentials(submittedEmail, password);
    setPending(false);
    if (!result.ok) return setError(result.error);
    router.push(next || homeOf(result.user.role));
  }

  return (
    <CareerAuthLayout
      title={register ? "Tạo tài khoản mới" : "Đăng nhập"}
      description={
        register
          ? "Chọn vai trò phù hợp và hoàn tất thông tin để bắt đầu trải nghiệm."
          : "Nhập email và mật khẩu để truy cập tài khoản Tìm Việc Nhanh của bạn."
      }
    >
      {!register && search.get("password") === "changed" && (
        <p role="status" className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
          Đã đổi mật khẩu thành công. Vui lòng đăng nhập lại bằng mật khẩu mới.
        </p>
      )}

      <form onSubmit={submit} className="mt-6 space-y-4">
        {error && (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            {error}
          </p>
        )}

        {register && (
          <>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">Họ và tên</span>
              <input
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-[border-color,background-color,box-shadow] duration-150 focus:border-brand-blue focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-blue/20"
                name="fullName"
                placeholder="Nguyễn Văn A"
                autoComplete="name"
                required
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">Loại tài khoản</span>
              <select
                name="role"
                defaultValue={
                  String(search.get("role") || "").toUpperCase() === "RECRUITER" || next.startsWith("/recruiter")
                    ? "RECRUITER"
                    : "CANDIDATE"
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-medium text-slate-900 transition-[border-color,background-color] duration-150 focus:border-brand-blue focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-blue/20"
              >
                <option value="CANDIDATE">Ứng viên tìm việc</option>
                <option value="RECRUITER">Nhà tuyển dụng</option>
              </select>
            </label>
          </>
        )}

        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold text-slate-700">Email</span>
          <input
            className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-[border-color,background-color,box-shadow] duration-150 focus:border-brand-blue focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-blue/20"
            type="email"
            name="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (selectedDemoKey) setSelectedDemoKey("");
            }}
            placeholder="you@example.com"
            autoComplete="email"
            required
          />
        </label>

        <label className="block">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700">Mật khẩu</span>
            {!register && (
              <Link
                href="/forgot-password"
                className="text-xs font-semibold text-brand-blue-dark transition-colors hover:text-brand-blue hover:underline"
              >
                Quên mật khẩu?
              </Link>
            )}
          </div>
          <div className="relative">
            <input
              ref={passwordInputRef}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pl-3.5 pr-10 text-sm text-slate-900 placeholder:text-slate-400 transition-[border-color,background-color,box-shadow] duration-150 focus:border-brand-blue focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-blue/20"
              type={showPassword ? "text" : "password"}
              name="password"
              value={passwordValue}
              onChange={(e) => setPasswordValue(e.target.value)}
              onKeyDown={handlePasswordKey}
              onKeyUp={handlePasswordKey}
              placeholder={register ? "Tối thiểu 8 ký tự" : "Nhập mật khẩu"}
              autoComplete={register ? "new-password" : "current-password"}
              minLength={register ? 8 : undefined}
              maxLength={register ? 72 : 256}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-[#329DD2] cursor-pointer"
            >
              {showPassword ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
            </button>
          </div>
          {capsLockOn && (
            <p role="status" className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700">
              <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
              Đang bật phím Caps Lock
            </p>
          )}
          {register && <PasswordStrengthMeter password={passwordValue} />}
        </label>

        {register && (
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-700">Xác nhận mật khẩu</span>
            <div className="relative">
              <input
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pl-3.5 pr-10 text-sm text-slate-900 placeholder:text-slate-400 transition-[border-color,background-color,box-shadow] duration-150 focus:border-brand-blue focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-blue/20"
                type={showConfirmPassword ? "text" : "password"}
                name="confirmPassword"
                value={confirmValue}
                onChange={(e) => setConfirmValue(e.target.value)}
                onKeyDown={handlePasswordKey}
                onKeyUp={handlePasswordKey}
                placeholder="Nhập lại mật khẩu"
                autoComplete="new-password"
                minLength={8}
                maxLength={72}
                required
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((v) => !v)}
                aria-label={showConfirmPassword ? "Ẩn mật khẩu xác nhận" : "Hiện mật khẩu xác nhận"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-[#329DD2] cursor-pointer"
              >
                {showConfirmPassword ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
              </button>
            </div>
            {confirmValue && (
              <p
                role="status"
                className={`mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold ${
                  confirmValue === passwordValue ? "text-emerald-700" : "text-red-600"
                }`}
              >
                {confirmValue === passwordValue ? (
                  <>
                    <CheckCircle2 className="size-3.5 shrink-0" aria-hidden="true" />
                    Mật khẩu xác nhận khớp
                  </>
                ) : (
                  "Mật khẩu xác nhận chưa khớp"
                )}
              </p>
            )}
          </label>
        )}

        <button
          type="submit"
          disabled={pending}
          className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-blue px-4 py-2.5 text-sm font-bold text-white shadow-sm shadow-brand-blue/25 transition-[background-color,transform] duration-150 hover:bg-brand-blue-hover active:scale-[0.98] disabled:opacity-60 cursor-pointer"
        >
          {pending && <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
          <span>{pending ? "Đang xử lý…" : register ? "Đăng ký tài khoản" : "Đăng nhập"}</span>
        </button>
      </form>

      {!register && isLocalEnv && (
        <section
          aria-label="Tài khoản mẫu môi trường local"
          className="mt-5 rounded-2xl border border-slate-200/90 bg-slate-50/80 p-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold text-slate-800">Tài khoản test nhanh</p>
            <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-[#1A73A8]">
              Chỉ hiện ở Local
            </span>
          </div>
          <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
            {LOCAL_DEMO_ACCOUNTS.map((account) => {
              const Icon = account.icon;
              const active = selectedDemoKey === account.key;
              return (
                <button
                  key={account.key}
                  type="button"
                  onClick={() => handleSelectDemoAccount(account)}
                  className={`flex flex-col items-start rounded-xl border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                    active
                      ? "border-[#329DD2] bg-sky-50/90 ring-1 ring-[#329DD2]/30"
                      : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#12263F]">
                    <Icon size={13} className="text-[#329DD2]" aria-hidden="true" />
                    {account.roleLabel}
                  </span>
                  <span className="mt-0.5 w-full truncate text-[10px] text-slate-500" title={account.email}>
                    {account.email}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-[11px] leading-snug text-slate-500">
            Bấm vai trò để điền nhanh email. Nhập mật khẩu từ tệp <code className="font-mono text-slate-700">.env</code> local
            {" "}({selectedDemoKey === "admin" ? "ADMIN_PASSWORD" : "DEMO_SEED_PASSWORD"}).
          </p>
        </section>
      )}

      <div className="mt-6 border-t border-slate-100 pt-5 text-center text-sm text-slate-600">
        {register ? "Đã có tài khoản?" : "Chưa có tài khoản?"}{" "}
        <Link
          className="font-bold text-brand-blue-dark transition-colors hover:text-brand-blue hover:underline"
          href={link(register ? "/login" : "/register")}
        >
          {register ? "Đăng nhập ngay" : "Đăng ký miễn phí"}
        </Link>
      </div>
    </CareerAuthLayout>
  );
}
