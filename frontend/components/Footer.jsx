import Link from "next/link";
import { TimViecNhanhLogo } from "./Icons";

export default function Footer() {
  return (
    <footer className="mt-auto border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          <div className="md:col-span-4">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <TimViecNhanhLogo className="h-8 w-8" />
              <span className="text-lg font-extrabold tracking-tight text-slate-900">
                Tìm Việc <span className="text-primary-600">Nhanh</span>
              </span>
            </Link>
            <p className="mt-3 max-w-sm text-xs leading-6 text-slate-600">
              Nền tảng tìm việc làm và tuyển dụng tích hợp AI cho sinh viên và doanh nghiệp:
              khám phá cơ hội việc làm xác thực, tối ưu CV và kết nối tuyển dụng minh bạch.
            </p>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Dành cho Ứng viên
            </h3>
            <ul className="mt-3 space-y-2 text-xs font-medium text-slate-600">
              <li><Link href="/jobs" prefetch={false} className="hover:text-primary-700">Tìm việc làm</Link></li>
              <li><Link href="/companies" prefetch={false} className="hover:text-primary-700">Danh sách doanh nghiệp</Link></li>
              <li><Link href="/cv-templates" prefetch={false} className="hover:text-primary-700">Mẫu CV chuyên nghiệp</Link></li>
              <li><Link href="/ai-studio" prefetch={false} className="hover:text-primary-700">Trợ lý AI nghề nghiệp</Link></li>
              <li><Link href="/my-jobs" prefetch={false} className="hover:text-primary-700">Việc của tôi & Quản lý CV</Link></li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Dành cho Nhà tuyển dụng
            </h3>
            <ul className="mt-3 space-y-2 text-xs font-medium text-slate-600">
              <li><Link href="/employers" prefetch={false} className="hover:text-primary-700">Giải pháp tuyển dụng</Link></li>
              <li><Link href="/recruiter/dashboard" prefetch={false} className="hover:text-primary-700">Cổng Nhà tuyển dụng</Link></li>
              <li><Link href="/pricing" prefetch={false} className="hover:text-primary-700">Bảng giá gói dịch vụ</Link></li>
              <li><Link href="/recruiter/jobs/new" prefetch={false} className="hover:text-primary-700">Đăng tin tuyển dụng</Link></li>
            </ul>
          </div>

          <div className="md:col-span-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Hỗ trợ
            </h3>
            <ul className="mt-3 space-y-2 text-xs font-medium text-slate-600">
              <li><Link href="/career" prefetch={false} className="hover:text-primary-700">Cẩm nang nghề nghiệp</Link></li>
              <li><Link href="/tools" prefetch={false} className="hover:text-primary-700">Công cụ tiện ích</Link></li>
              <li><Link href="/help" prefetch={false} className="hover:text-primary-700">Trung tâm trợ giúp</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-center justify-between gap-3 border-t border-slate-100 pt-6 text-xs text-slate-500 sm:flex-row">
          <p>© 2026 Tìm Việc Nhanh. Bảo lưu mọi quyền.</p>
          <p>Nền tảng tuyển dụng & định hướng nghề nghiệp tích hợp AI.</p>
        </div>
      </div>
    </footer>
  );
}
