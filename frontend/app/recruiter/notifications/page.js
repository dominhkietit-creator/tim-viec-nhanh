import NotificationCenter from "@/components/NotificationCenter";

export const metadata = {
  title: "Thông báo tuyển dụng — Tìm Việc Nhanh",
};

export default function RecruiterNotificationsPage() {
  return (
    <div className="space-y-5">
      <header className="border-b border-slate-200/80 pb-4">
        <h1 className="text-xl font-extrabold tracking-tight text-[#12263F] sm:text-2xl">
          Thông báo tuyển dụng
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Cập nhật hồ sơ ứng tuyển mới, xác nhận lịch phỏng vấn và phản hồi thư mời từ ứng viên.
        </p>
      </header>
      <NotificationCenter role="RECRUITER" />
    </div>
  );
}
