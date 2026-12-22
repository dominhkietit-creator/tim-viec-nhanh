import Link from "next/link";
import { BriefcaseBusiness, ScanSearch, Users } from "lucide-react";

export const metadata = {
  title: "Dành cho nhà tuyển dụng",
  description: "Đăng tin, tìm hồ sơ và quản lý đơn ứng tuyển trên Tìm Việc Nhanh.",
  alternates: { canonical: "/employers" },
};

const actions = [
  [BriefcaseBusiness, "/recruiter/jobs", "Đăng và quản lý tin", "Tạo tin tuyển dụng và theo dõi trạng thái duyệt."],
  [ScanSearch, "/recruiter/discovery", "Tìm hồ sơ ứng viên", "Khám phá hồ sơ được chia sẻ và gửi lời mời."],
  [Users, "/recruiter/applications", "Quản lý ứng tuyển", "Xem và cập nhật trạng thái hồ sơ ứng viên."],
];

export default function EmployersPage() {
  return <main id="main" className="tvn-wrap portal-page">
    <h1>Dành cho nhà tuyển dụng</h1>
    <p className="portal-intro">Sử dụng tài khoản nhà tuyển dụng để đăng tin, tìm ứng viên và quản lý hồ sơ.</p>
    <div className="mb-6 flex flex-wrap gap-2">
      <Link href="/login?next=/recruiter" className="portal-button">Đăng nhập</Link>
      <Link href="/register?next=/recruiter" className="portal-button portal-button-outline">Tạo tài khoản tuyển dụng</Link>
    </div>
    <div className="portal-shortcuts">{actions.map(([Icon, href, title, description]) =>
      <Link href={href} className="portal-shortcut" key={href}><Icon className="size-6" aria-hidden /><h2>{title}</h2><p>{description}</p></Link>
    )}</div>
  </main>;
}
