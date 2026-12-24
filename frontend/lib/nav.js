import {
  LayoutDashboard, Target, FileText, Mic, Briefcase, Inbox, Crown, ShieldCheck,
  Building2, Users, SearchCheck, Send, CreditCard, BadgeCheck, ClipboardList, Flag,
  Layers, Palette, Receipt, Wallet, Cpu, History, CalendarClock, FileCheck2,
} from "lucide-react";

export const NAV = {
  CANDIDATE: [
    { href: "/candidate/dashboard", label: "Tổng quan", icon: LayoutDashboard },
    { href: "/candidate/matching", label: "Việc làm phù hợp", icon: Target },
    { href: "/candidate/cvs", label: "CV của tôi", icon: FileText },
    { href: "/candidate/interviews", label: "Luyện phỏng vấn AI", icon: Mic },
    { href: "/candidate/applications", label: "Đơn ứng tuyển", icon: Briefcase },
    { href: "/candidate/invitations", label: "Lời mời từ doanh nghiệp", icon: Inbox, badgeKey: "invitations" },
    { href: "/candidate/subscription", label: "Gói dịch vụ", icon: Crown },
    { href: "/candidate/profile", label: "Hồ sơ & quyền riêng tư", icon: ShieldCheck },
  ],
  RECRUITER: [
    { href: "/recruiter/dashboard", label: "Tổng quan", icon: LayoutDashboard },
    { href: "/recruiter/company", label: "Doanh nghiệp", icon: Building2 },
    { href: "/recruiter/jobs", label: "Tin tuyển dụng", icon: Briefcase },
    { href: "/recruiter/applications", label: "Ứng viên ứng tuyển", icon: Users, badgeKey: "applications" },
    { href: "/recruiter/interviews", label: "Lịch phỏng vấn", icon: CalendarClock },
    { href: "/recruiter/offers", label: "Quản lý Offer", icon: FileCheck2 },
    { href: "/recruiter/discovery", label: "Khám phá ứng viên", icon: SearchCheck },
    { href: "/recruiter/invitations", label: "Lời mời đã gửi", icon: Send },
    { href: "/recruiter/subscription", label: "Gói dịch vụ", icon: CreditCard },
  ],
  ADMIN: [
    { href: "/admin/dashboard", label: "Tổng quan", icon: LayoutDashboard },
    { href: "/admin/companies", label: "Xác minh doanh nghiệp", icon: BadgeCheck, badgeKey: "companies" },
    { href: "/admin/jobs", label: "Kiểm duyệt tin", icon: ClipboardList, badgeKey: "jobs" },
    { href: "/admin/reports", label: "Báo cáo vi phạm", icon: Flag, badgeKey: "reports" },
    { href: "/admin/skills", label: "Từ điển kỹ năng", icon: Layers },
    { href: "/admin/cv-templates", label: "Mẫu CV", icon: Palette },
    { href: "/admin/plans", label: "Gói dịch vụ", icon: Receipt },
    { href: "/admin/payments", label: "Giao dịch thanh toán", icon: Wallet },
    { href: "/admin/ai-usage", label: "AI & chi phí", icon: Cpu },
    { href: "/admin/access-logs", label: "Nhật ký truy cập hồ sơ", icon: History },
    { href: "/admin/users", label: "Người dùng", icon: Users },
  ],
};
