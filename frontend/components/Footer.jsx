import Link from "next/link";
import { JobConnectLogo } from "./Icons";

export default function Footer() {
  
  return (
    <footer className="mt-auto border-t border-line bg-surface">
      <div className="mx-auto max-w-[1320px] px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          <div className="md:col-span-4">
            <Link href="/" className="flex items-center gap-2.5">
              <JobConnectLogo className="h-8 w-8" />
              <span className="text-xl font-extrabold tracking-tight">
                <span className="text-[#12263F]">Job</span>
                <span className="text-brand-red">Connect</span>
              </span>
            </Link>
            <p className="mt-3 max-w-sm text-xs leading-6 text-ink-secondary">
              Tìm Việc Nhanh — Trợ lý nghề nghiệp AI toàn diện cho sinh viên: phân tích CV,
              đối sánh việc làm có giải thích, luyện phỏng vấn theo JD và kết nối doanh nghiệp an toàn.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-blue-border bg-brand-blue-soft px-2.5 py-1 text-[11px] font-bold text-brand-blue-dark">
                <span className="h-2 w-2 rounded-full bg-brand-blue" />
                #329DD2
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-canvas px-2.5 py-1 text-[11px] font-bold text-ink-secondary">
                <span className="h-2 w-2 rounded-full border border-line-strong bg-canvas" />
                #F8FAFC
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-red-border bg-brand-red-soft px-2.5 py-1 text-[11px] font-bold text-brand-red">
                <span className="h-2 w-2 rounded-full bg-brand-red" />
                #EB2F33
              </span>
            </div>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-ink">
              Dành cho Sinh viên
            </h3>
            <ul className="mt-3 space-y-2 text-xs font-medium text-ink-secondary">
              <li>
                <Link href="/jobs" className="hover:text-brand-blue">
                  Tìm việc nhanh
                </Link>
              </li>
              <li>
                <Link href="/ai-studio" className="hover:text-brand-blue">
                  Trợ lý AI (CV · Đối sánh · Phỏng vấn)
                </Link>
              </li>
              <li>
                <Link href="/my-jobs" className="hover:text-brand-blue">
                  Việc của tôi & Quản lý CV
                </Link>
              </li>
              <li>
                <Link href="/saved" className="hover:text-brand-blue">
                  Việc làm đã lưu
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-ink">
              Doanh nghiệp & Gói dịch vụ
            </h3>
            <ul className="mt-3 space-y-2 text-xs font-medium text-ink-secondary">
              <li>
                <Link href="/recruiter" className="hover:text-brand-blue">
                  Candidate Discovery
                </Link>
              </li>
              <li>
                <Link href="/pricing" className="hover:text-brand-blue">
                  Gói Free · Pro · B2B
                </Link>
              </li>
              <li>
                <Link href="/notifications" className="hover:text-brand-blue">
                  Trung tâm thông báo
                </Link>
              </li>
              <li>
                <Link href="/auth" className="hover:text-brand-blue">
                  Đăng nhập / Đăng ký
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-ink">
              Microservices
            </h3>
            <ul className="mt-3 space-y-1.5 font-mono text-[11px] text-ink-muted">
              <li className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-brand-blue" />
                Auth :8081
              </li>
              <li className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-brand-blue" />
                CV :8082
              </li>
              <li className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-brand-blue" />
                Job :8083
              </li>
              <li className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-brand-red" />
                AI :8084
              </li>
              <li className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-brand-blue" />
                Sub :8085
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-center justify-between gap-3 border-t border-line pt-5 text-xs text-ink-muted sm:flex-row">
          <p>© 2026 JobConnect · Tìm Việc Nhanh. Nền tảng tuyển dụng AI cho sinh viên Việt Nam.</p>
          <p className="font-semibold text-ink-secondary">An toàn · Minh bạch · Hai chiều</p>
        </div>
      </div>
    </footer>
  );
}
