import Link from "next/link";
import { Logo } from "@/components/logo";

export function PublicFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-4">
        <div className="md:col-span-2">
          <Logo />
          <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-500">
            Nền tảng trợ lý nghề nghiệp AI cho sinh viên: so sánh CV–JD có giải thích, tạo CV chuyên nghiệp, luyện phỏng vấn thông minh và kết nối tuyển dụng có sự đồng ý.
          </p>
          <p className="mt-3 text-xs text-slate-400">Dự án thi Học sinh, Sinh viên với Ý tưởng Khởi nghiệp lần IX – Trường CĐ Công Thương TP.HCM.</p>
        </div>
        <div>
          <p className="text-sm font-semibold text-slate-900">Khám phá</p>
          <ul className="mt-3 space-y-2 text-sm text-slate-500">
            <li><Link href="/jobs" className="hover:text-primary-600">Tìm việc làm</Link></li>
            <li><Link href="/plans" className="hover:text-primary-600">Bảng giá</Link></li>
            <li><Link href="/register" className="hover:text-primary-600">Tạo tài khoản</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold text-slate-900">Cam kết</p>
          <ul className="mt-3 space-y-2 text-sm text-slate-500">
            <li>AI chỉ hỗ trợ, không thay quyết định tuyển dụng</li>
            <li>Hai quyền đồng ý riêng biệt</li>
            <li>Không bán dữ liệu CV cá nhân</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-slate-100 py-4 text-center text-xs text-slate-400">© 2026 Tìm Việc Nhanh · Giao diện demo dùng dữ liệu mẫu</div>
    </footer>
  );
}
