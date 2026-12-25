"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, Check, CreditCard, Info, ShieldCheck } from "lucide-react";
import { apiRequest } from "@/lib/apiClient";
import { useStore } from "@/lib/store";
import { formatVND } from "@/lib/format";
import CareerPage from "./CareerPage";

export function resolvePricingCardAction({ plan, session, activePlanCode }) {
  const role = session?.role || null;
  const isRoleMatch = Boolean(role && role === plan?.targetRole);
  const isCurrentPlan = Boolean(isRoleMatch && activePlanCode && activePlanCode === plan?.code);

  if (isCurrentPlan) {
    return {
      kind: "CURRENT",
      label: "Gói đang dùng",
      href: role === "RECRUITER" ? "/recruiter/subscription" : "/my-jobs",
      secondaryLabel: role === "RECRUITER" ? "Quản lý gói" : "Về không gian của tôi",
    };
  }
  if (!session) {
    return {
      kind: "GUEST_CTA",
      label: plan?.priceVnd > 0 ? "Đăng nhập để nâng cấp" : "Đăng nhập sử dụng miễn phí",
      href: `/login?next=${encodeURIComponent("/pricing")}`,
    };
  }
  if (role === "ADMIN") {
    return {
      kind: "ADMIN_MANAGE",
      label: "Quản trị gói dịch vụ",
      href: "/admin/plans",
    };
  }
  if (!isRoleMatch) {
    return {
      kind: "ROLE_MISMATCH",
      label:
        plan?.targetRole === "RECRUITER"
          ? "Dành cho tài khoản Nhà tuyển dụng"
          : "Dành cho tài khoản Ứng viên",
      href: null,
    };
  }
  if (plan?.priceVnd > 0) {
    return {
      kind: "CHECKOUT",
      label: "Chọn gói (Thanh toán thử nghiệm)",
      href: null,
    };
  }
  return {
    kind: "FREE_START",
    label: role === "RECRUITER" ? "Vào trang Nhà tuyển dụng" : "Khám phá việc làm",
    href: role === "RECRUITER" ? "/recruiter/dashboard" : "/jobs",
  };
}

export function buildPlanBenefits(plan) {
  if (!plan) return [];
  if (plan.targetRole === "CANDIDATE") {
    const items = [];
    if (plan.maxMatchResults != null) {
      items.push(`Đến ${plan.maxMatchResults} kết quả đối sánh CV–JD có giải thích`);
    }
    if (plan.monthlyAiInterviews != null) {
      items.push(`${plan.monthlyAiInterviews} phiên luyện phỏng vấn AI mỗi tháng`);
    }
    if (plan.allowPremiumCvTemplates) {
      items.push("Sử dụng toàn bộ 12 mẫu CV thiết kế & Photo Studio");
    } else {
      items.push("Tạo, chỉnh sửa CV và xuất PDF cơ bản");
    }
    items.push("Cảnh báo dấu hiệu rủi ro tin tuyển dụng minh bạch");
    return items;
  }

  const recruiterItems = [];
  if (plan.maxCandidateDiscoveryViews != null) {
    recruiterItems.push(`${plan.maxCandidateDiscoveryViews} lượt xem hồ sơ ứng viên trong chu kỳ`);
  }
  if (plan.maxActiveJobs != null && plan.maxActiveJobs > 0) {
    recruiterItems.push(`Quản lý tối đa ${plan.maxActiveJobs} tin tuyển dụng đang mở`);
  }
  recruiterItems.push("Quản trị tuyển dụng ATS, lưu Application Snapshot bất biến");
  recruiterItems.push("Đặt lịch phỏng vấn, gửi & theo dõi phản hồi Offer");
  return recruiterItems;
}

export default function Pricing() {
  const router = useRouter();
  const session = useStore((state) => state.session);
  const activePlanCode = useStore((state) => state.subscriptions[state.session?.id]?.planCode);
  const [plans, setPlans] = useState(null);
  const [error, setError] = useState("");
  const [busyCode, setBusyCode] = useState("");

  useEffect(() => {
    let mounted = true;
    apiRequest("/api/plans")
      .then((items) => {
        if (mounted) setPlans(Array.isArray(items) ? items : []);
      })
      .catch((failure) => {
        if (mounted) setError(failure?.message || "Không thể tải danh sách gói dịch vụ.");
      });
    return () => {
      mounted = false;
    };
  }, []);

  async function checkout(planCode) {
    setBusyCode(planCode);
    setError("");
    try {
      const response = await apiRequest("/api/payments/checkout", {
        session,
        method: "POST",
        body: { planCode, paymentMethod: "SANDBOX" },
      });
      router.push(`/pricing/result?orderCode=${encodeURIComponent(response.orderCode)}`);
    } catch (failure) {
      setError(failure?.message || "Không thể tạo đơn thanh toán thử nghiệm.");
    } finally {
      setBusyCode("");
    }
  }

  return (
    <CareerPage
      icon={CreditCard}
      title="Bảng giá & Gói dịch vụ"
      description="So sánh quyền lợi minh bạch cho ứng viên và doanh nghiệp tuyển dụng."
    >
      <div
        role="note"
        className="mb-5 flex items-start gap-2.5 rounded-2xl border border-sky-200/80 bg-sky-50/70 px-4 py-3 text-xs text-slate-700"
      >
        <Info className="mt-0.5 size-4 shrink-0 text-[#0284C7]" aria-hidden="true" />
        <span>
          Môi trường hiện tại sử dụng <strong>cổng thanh toán thử nghiệm (Sandbox)</strong> — không phát sinh giao dịch tiền thật.
          {session?.role === "ADMIN" && " Bạn đang đăng nhập với vai trò Quản trị viên."}
        </span>
      </div>

      {error && (
        <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {error}
        </div>
      )}

      {!plans && !error && (
        <div role="status" className="grid gap-4 md:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          ))}
        </div>
      )}

      {plans?.length === 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
          Hiện chưa có gói dịch vụ nào đang mở.
        </div>
      )}

      {plans && plans.length > 0 && (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {plans.map((plan) => {
            const action = resolvePricingCardAction({ plan, session, activePlanCode });
            const benefits = buildPlanBenefits(plan);
            const isCurrent = action.kind === "CURRENT";
            return (
              <article
                key={plan.id}
                data-current={isCurrent ? "true" : "false"}
                data-target-role={plan.targetRole}
                className={`flex flex-col justify-between rounded-2xl border bg-white p-6 shadow-xs transition-[border-color,box-shadow] duration-150 ${
                  isCurrent
                    ? "border-emerald-400 ring-2 ring-emerald-500/15"
                    : "border-slate-200 hover:border-sky-300 hover:shadow-sm"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        plan.targetRole === "RECRUITER"
                          ? "bg-teal-50 text-teal-800 ring-1 ring-teal-200/70"
                          : "bg-sky-50 text-[#0369A1] ring-1 ring-sky-200/70"
                      }`}
                    >
                      {plan.targetRole === "RECRUITER" ? "Nhà tuyển dụng" : "Ứng viên"}
                    </span>
                    {isCurrent && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                        <ShieldCheck className="size-3.5" aria-hidden="true" />
                        Gói đang dùng
                      </span>
                    )}
                  </div>

                  <h2 className="mt-3 text-lg font-extrabold text-[#12263F]">{plan.name}</h2>
                  <p className="mt-2 flex items-baseline gap-1.5 text-slate-600">
                    <strong className="text-2xl font-black tabular-nums text-[#0F172A]">
                      {formatVND(plan.priceVnd)}
                    </strong>
                    <span className="text-xs font-medium">/ {plan.durationDays} ngày</span>
                  </p>

                  <ul className="mt-5 space-y-2.5 border-t border-slate-100 pt-4 text-xs text-slate-700">
                    {benefits.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <Check className="mt-0.5 size-4 shrink-0 text-[#0284C7]" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 pt-2">
                  {action.kind === "CURRENT" && (
                    <Link
                      href={action.href}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800 transition-colors hover:bg-emerald-100"
                    >
                      <span>{action.secondaryLabel}</span>
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  )}

                  {action.kind === "CHECKOUT" && (
                    <button
                      type="button"
                      disabled={busyCode !== ""}
                      onClick={() => checkout(plan.code)}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0284C7] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#0369A1] disabled:opacity-50 cursor-pointer"
                    >
                      <span>{busyCode === plan.code ? "Đang tạo đơn…" : action.label}</span>
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </button>
                  )}

                  {(action.kind === "GUEST_CTA" ||
                    action.kind === "ADMIN_MANAGE" ||
                    action.kind === "FREE_START") && (
                    <Link
                      href={action.href}
                      className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold transition-colors ${
                        plan.priceVnd > 0 && action.kind === "GUEST_CTA"
                          ? "bg-[#0284C7] text-white hover:bg-[#0369A1]"
                          : "border border-slate-200 bg-slate-50 text-slate-800 hover:border-sky-300 hover:bg-sky-50 hover:text-[#0369A1]"
                      }`}
                    >
                      <span>{action.label}</span>
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  )}

                  {action.kind === "ROLE_MISMATCH" && (
                    <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-3 py-2 text-center text-[11px] font-medium text-slate-500">
                      {action.label}
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </CareerPage>
  );
}
