import Link from "next/link";
import { ChevronDown, Headphones } from "lucide-react";
import CareerPage from "@/components/CareerPage";

export const metadata = {
  title: "Trung tâm hỗ trợ",
  description: "Tra cứu cách lấy lại mật khẩu, quản lý hồ sơ, ứng tuyển và xem gói dịch vụ.",
  alternates: { canonical: "/help" },
};

const questions = [
  ["Tôi quên mật khẩu thì làm gì?", "Nhập email đã đăng ký và dùng mã OTP gửi đến email để đặt lại mật khẩu.", "/forgot-password", "Lấy lại mật khẩu"],
  ["Tôi có thể cập nhật thông tin ở đâu?", "Đăng nhập để sửa thông tin cá nhân hoặc đổi mật khẩu bằng mã OTP.", "/profile", "Mở hồ sơ cá nhân"],
  ["Tôi tìm các hồ sơ đã gửi ở đâu?", "Mục đơn ứng tuyển hiển thị tin đã ứng tuyển và trạng thái nhà tuyển dụng cập nhật.", "/my-jobs?section=applications#applications", "Mở đơn ứng tuyển"],
  ["Tôi xem các gói hiện có ở đâu?", "Trang gói dịch vụ hiển thị quyền lợi và giá đang áp dụng.", "/pricing", "Xem gói dịch vụ"],
];

export default function HelpPage() {
  return <CareerPage icon={Headphones} title="Trung tâm hỗ trợ" description="Tìm câu trả lời về tài khoản, hồ sơ và gói dịch vụ.">
    <div className="career-faq">
      {questions.map(([question, answer, href, label]) => <details className="portal-shortcut" key={question}>
        <summary>{question}<ChevronDown size={18} aria-hidden="true" /></summary>
        <p>{answer}</p><Link href={href} className="portal-text-link mt-3">{label}</Link>
      </details>)}
    </div>
  </CareerPage>;
}
