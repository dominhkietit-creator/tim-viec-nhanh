"use client";

import { useState } from "react";
import Link from "next/link";
import { TimViecNhanhLogo, CheckCircleIcon, ShieldCheckIcon } from "@/components/Icons";

export default function AuthPage() {
  const [mode, setMode] = useState("login");
  const [role, setRole] = useState("student");
  const [done, setDone] = useState(false);

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 items-center justify-center px-4 py-10 sm:px-6">
      <div className="grid w-full grid-cols-1 overflow-hidden rounded-3xl border border-line bg-surface shadow-xl md:grid-cols-12">
        {/* Left Brand Panel */}
        <div className="flex flex-col justify-between bg-gradient-to-br from-brand-blue to-[#1A658C] p-8 text-white md:col-span-5">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="rounded-xl bg-white p-1.5">
                <TimViecNhanhLogo className="h-7 w-7" />
              </div>
              <span className="text-xl font-black tracking-tight">
                Tìm Việc <span className="text-[#FFD5D6]">Nhanh</span>
              </span>
            </div>
            <h1 className="mt-6 text-2xl font-extrabold leading-snug">
              Khởi đầu sự nghiệp thông minh cùng Trợ lý AI
            </h1>
            <p className="mt-3 text-xs leading-6 text-white/85">
              Đăng nhập một tài khoản duy nhất để quản lý CV, chấm điểm CV-JD và kết nối trực
              tiếp với doanh nghiệp xác minh.
            </p>
          </div>

          <div className="mt-8 space-y-2.5 text-xs text-white/90">
            <p className="flex items-center gap-2">
              <ShieldCheckIcon className="h-4 w-4 text-white" />
              Bảo mật xác thực JWT & phân quyền rõ ràng
            </p>
            <p className="flex items-center gap-2">
              <CheckCircleIcon className="h-4 w-4 text-white" />
              Chủ động bật/tắt quyền chia sẻ CV bất cứ lúc nào
            </p>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="p-7 sm:p-9 md:col-span-7">
          <div className="flex gap-2 rounded-full bg-canvas p-1 border border-line">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setDone(false);
              }}
              className={`flex-1 rounded-full py-2 text-xs font-extrabold cursor-pointer ${
                mode === "login" ? "bg-brand-blue text-white" : "text-ink-secondary"
              }`}
            >
              Đăng nhập
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setDone(false);
              }}
              className={`flex-1 rounded-full py-2 text-xs font-extrabold cursor-pointer ${
                mode === "register" ? "bg-brand-blue text-white" : "text-ink-secondary"
              }`}
            >
              Đăng ký tài khoản
            </button>
          </div>

          {done ? (
            <div className="py-10 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-blue-soft text-brand-blue">
                <CheckCircleIcon className="h-7 w-7" />
              </div>
              <h2 className="mt-4 text-xl font-extrabold text-[#12263F]">
                {mode === "login" ? "Đăng nhập thành công!" : "Tạo tài khoản thành công!"}
              </h2>
              <p className="mt-1.5 text-xs text-ink-secondary">
                Chào mừng bạn quay lại hệ sinh thái Tìm Việc Nhanh.
              </p>
              <Link
                href={role === "recruiter" ? "/recruiter" : "/"}
                className="mt-5 inline-block rounded-full bg-brand-red px-6 py-2.5 text-xs font-bold text-white hover:bg-brand-red-hover"
              >
                Vào không gian làm việc →
              </Link>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setDone(true);
              }}
              className="mt-6 space-y-4"
            >
              <div>
                <p className="text-xs font-bold text-ink-secondary">Vai trò của bạn</p>
                <div className="mt-1.5 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setRole("student")}
                    className={`rounded-xl border py-2.5 text-xs font-bold cursor-pointer ${
                      role === "student"
                        ? "border-brand-blue bg-brand-blue-soft text-brand-blue-dark"
                        : "border-line bg-canvas text-ink-secondary"
                    }`}
                  >
                    Sinh viên / Ứng viên
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole("recruiter")}
                    className={`rounded-xl border py-2.5 text-xs font-bold cursor-pointer ${
                      role === "recruiter"
                        ? "border-brand-red bg-brand-red-soft text-brand-red"
                        : "border-line bg-canvas text-ink-secondary"
                    }`}
                  >
                    Nhà tuyển dụng
                  </button>
                </div>
              </div>

              {mode === "register" && (
                <div>
                  <label className="text-xs font-bold text-ink-secondary">Họ và tên</label>
                  <input
                    required
                    type="text"
                    placeholder="Nguyễn Minh Anh"
                    className="mt-1 w-full rounded-xl border border-line bg-canvas px-4 py-2.5 text-sm outline-none focus:border-brand-blue focus:bg-surface"
                  />
                </div>
              )}

              <div>
                <label className="text-xs font-bold text-ink-secondary">Email</label>
                <input
                  required
                  type="email"
                  placeholder="minhanh@university.edu.vn"
                  className="mt-1 w-full rounded-xl border border-line bg-canvas px-4 py-2.5 text-sm outline-none focus:border-brand-blue focus:bg-surface"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-ink-secondary">Mật khẩu</label>
                <input
                  required
                  type="password"
                  placeholder="••••••••"
                  className="mt-1 w-full rounded-xl border border-line bg-canvas px-4 py-2.5 text-sm outline-none focus:border-brand-blue focus:bg-surface"
                />
              </div>

              <button
                type="submit"
                className="w-full rounded-full bg-brand-red py-3 text-sm font-bold text-white shadow-md shadow-brand-red/25 hover:bg-brand-red-hover cursor-pointer"
              >
                {mode === "login" ? "Đăng nhập ngay" : "Tạo tài khoản miễn phí"}
              </button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
