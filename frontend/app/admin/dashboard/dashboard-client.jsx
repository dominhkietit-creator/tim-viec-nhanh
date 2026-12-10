"use client";

import Link from "next/link";
import { Users, Briefcase, BadgeCheck, Flag, Wallet, Cpu, AlertTriangle, Database } from "lucide-react";
import { Alert, BarChart, Button, Card, CardHeader, PageHeader, ProgressBar, StatCard } from "@/components/ui";
import { useStore } from "@/lib/store";
import stats from "@/data/admin-stats.json";
import { formatVND, FEATURE_TYPE } from "@/lib/format";

export default function AdminDashboard() {
  const companies = useStore((s) => s.companies);
  const jobs = useStore((s) => s.jobs);
  const reports = useStore((s) => s.reports);
  const logs = useStore((s) => s.accessLogs);
  const usage = useStore((s) => s.usageLogs);
  const tx = useStore((s) => s.transactions);
  const k = stats.kpis;
  const cost = usage.reduce((a, u) => a + u.estimatedCostUsd, 0);
  const revenue = tx.filter((t) => t.status === "PAID").reduce((a, t) => a + t.amountVnd, 0);
  const flagged = logs.filter((l) => l.flagged).length;
  const byFeature = Object.keys(FEATURE_TYPE).map((f) => ({ d: FEATURE_TYPE[f].split(" ")[0], v: usage.filter((u) => u.featureType === f).length }));

  return (
    <>
      <PageHeader eyebrow="Quản trị" title="Tổng quan hệ thống" description="Giám sát người dùng, kiểm duyệt nội dung và chi phí AI." />
      {flagged > 0 && <Alert tone="danger" className="mb-6" title={`${flagged} lượt truy cập hồ sơ bị gắn cờ bất thường`} action={<Button size="sm" variant="secondary" href="/admin/access-logs">Xem nhật ký</Button>}>Hệ thống phát hiện nhiều lượt xem hồ sơ trong thời gian rất ngắn – có dấu hiệu thu thập hàng loạt.</Alert>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Users} label="Người dùng" value={k.totalUsers.toLocaleString("vi-VN")} hint={`${k.candidates} ứng viên · ${k.recruiters} NTD`} href="/admin/users" />
        <StatCard icon={Briefcase} label="Tin đang đăng" value={jobs.filter((j) => j.status === "PUBLISHED").length} hint={`${jobs.filter((j) => j.status === "PENDING_REVIEW").length} tin chờ duyệt`} tone="neutral" href="/admin/jobs" />
        <StatCard icon={BadgeCheck} label="DN chờ xác minh" value={companies.filter((c) => c.verificationStatus === "PENDING").length} tone="danger" href="/admin/companies" />
        <StatCard icon={Flag} label="Báo cáo chưa xử lý" value={reports.filter((r) => r.status !== "RESOLVED").length} tone="danger" href="/admin/reports" />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2"><CardHeader title="Đăng ký mới (7 ngày)" /><div className="p-5"><BarChart data={stats.signupsByDay} /></div></Card>
        <Card className="p-5">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900"><Wallet className="size-4 text-primary-500" />Doanh thu đã ghi nhận</h3>
          <p className="mt-2 text-2xl font-bold text-slate-900">{formatVND(revenue)}</p>
          <p className="mt-1 text-xs text-slate-500">Chỉ tính giao dịch PAID đã xác minh Webhook.</p>
        </Card>
        <Card className="lg:col-span-2"><CardHeader title="Lượt Matching mỗi ngày" /><div className="p-5"><BarChart data={stats.matchesByDay} tone="success" /></div></Card>
        <Card className="p-5">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900"><Cpu className="size-4 text-primary-500" />Chi phí AI</h3>
          <p className="mt-2 text-2xl font-bold text-slate-900">${cost.toFixed(3)}<span className="text-sm font-medium text-slate-400"> / ${k.aiBudgetUsd} trần</span></p>
          <ProgressBar className="mt-3" value={cost} max={k.aiBudgetUsd} label="Chi phí AI so với trần" />
          <p className="mt-3 flex items-center gap-2 text-xs text-slate-500"><Database className="size-3.5" />Tỷ lệ dùng lại cache Matching: <strong className="text-slate-800">{Math.round(stats.cacheHitRate * 100)}%</strong></p>
          <Link href="/admin/ai-usage" className="mt-3 inline-block text-sm font-medium text-primary-600 hover:underline">Chi tiết →</Link>
        </Card>
        <Card className="lg:col-span-3"><CardHeader title="Lượt gọi AI theo tính năng" /><div className="p-5"><BarChart data={byFeature} height={120} /></div></Card>
      </div>
    </>
  );
}
