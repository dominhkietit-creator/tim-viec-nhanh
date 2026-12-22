import Link from "next/link";
import PasswordOtpForm from "@/components/PasswordOtpForm";
import CareerAuthLayout from "@/components/CareerAuthLayout";

export const metadata = { title: "Quên mật khẩu", robots: { index: false, follow: false } };
export default function ForgotPasswordPage() {
  return <CareerAuthLayout title="Đặt lại mật khẩu" description="Dùng mã OTP gửi tới email đã đăng ký để đặt mật khẩu mới.">
    <div className="mt-6 space-y-4">
      <PasswordOtpForm />
      <Link href="/login" className="text-blue-800 underline">Về trang đăng nhập</Link>
    </div>
  </CareerAuthLayout>;
}
