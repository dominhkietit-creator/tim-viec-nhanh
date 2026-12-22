"use client";
import { Briefcase, Cpu, Flag, Users, Building2 } from "lucide-react";
import { PageHeader, StatCard } from "@/components/ui";
import { useStore } from "@/lib/store";

export default function AdminDashboard() {
  const { jobs, companies, reports, users, aiStats } = useStore((state) => state);
  return <>
    <PageHeader title="Tổng quan quản trị" description="Theo dõi dữ liệu từ các dịch vụ tuyển dụng và AI." />
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <StatCard icon={Users} label="Tài khoản" value={users.length} href="/admin/users" />
      <StatCard icon={Briefcase} label="Tin đã xuất bản" value={jobs.filter((item) => item.status === "PUBLISHED").length} href="/admin/jobs" />
      <StatCard icon={Building2} label="Doanh nghiệp chờ xác minh" value={companies.filter((item) => item.verificationStatus === "PENDING").length} href="/admin/companies" />
      <StatCard icon={Flag} label="Báo cáo chưa xử lý" value={reports.filter((item) => item.status !== "RESOLVED").length} href="/admin/reports" />
      <StatCard icon={Cpu} label="Lượt gọi AI trong 30 ngày" value={aiStats?.calls ?? "—"} href="/admin/ai-usage" />
    </div>
  </>;
}
