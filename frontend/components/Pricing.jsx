"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Check, CreditCard } from "lucide-react";
import { apiRequest } from "@/lib/apiClient";
import { useStore } from "@/lib/store";
import { formatVND } from "@/lib/format";
import CareerPage from "./CareerPage";

export default function Pricing() {
  const router = useRouter();
  const session = useStore((state) => state.session);
  const active = useStore((state) => state.subscriptions[state.session?.id]?.planCode);
  const [plans, setPlans] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    apiRequest("/api/plans").then((items) => { if (active) setPlans(items); })
      .catch((failure) => { if (active) setError(failure.message); });
    return () => { active = false; };
  }, []);

  async function checkout(planCode) {
    setBusy(true);
    setError("");
    try {
      const response = await apiRequest("/api/payments/checkout", { session, method: "POST", body: { planCode, paymentMethod: "SANDBOX" } });
      router.push(`/pricing/result?orderCode=${encodeURIComponent(response.orderCode)}`);
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }

  return <CareerPage icon={CreditCard} title="Gói dịch vụ" description="So sánh giá và quyền lợi dành cho ứng viên và nhà tuyển dụng.">
    {error && <p role="alert" className="text-red-700">{error}</p>}
    {!plans && !error && <p role="status">Đang tải gói dịch vụ…</p>}
    {plans?.length === 0 && <p>Chưa có gói đang mở.</p>}
    <div className="career-pricing-grid">
      {plans?.map((plan) => <article key={plan.id} className="tvn-panel career-plan" data-current={active === plan.code}>
        <p className="career-plan-role">{plan.targetRole === "RECRUITER" ? "Nhà tuyển dụng" : "Ứng viên"}</p>
        <h2>{plan.name}</h2>
        <p className="career-plan-price"><strong>{formatVND(plan.priceVnd)}</strong> / {plan.durationDays} ngày</p>
        <ul>
          {plan.targetRole === "CANDIDATE" ? <>
            <li><Check size={17} aria-hidden="true" /> Đến {plan.maxMatchResults} kết quả đối sánh</li>
            <li><Check size={17} aria-hidden="true" /> {plan.monthlyAiInterviews} lượt phỏng vấn mỗi tháng</li>
            {plan.allowPremiumCvTemplates && <li><Check size={17} aria-hidden="true" /> Sử dụng mẫu CV Premium</li>}
          </> : <li><Check size={17} aria-hidden="true" /> {plan.maxCandidateDiscoveryViews} lượt xem hồ sơ ứng viên</li>}
        </ul>
        {active === plan.code ? <p className="font-semibold text-emerald-700">Gói đang dùng</p> :
          !session ? <Link className="tvn-secondary" href="/login?next=/pricing">Đăng nhập</Link> :
          plan.priceVnd > 0 && session.role === plan.targetRole && <button className="tvn-secondary" disabled={busy} onClick={() => checkout(plan.code)}>Tạo đơn thanh toán thử nghiệm</button>}
      </article>)}
    </div>
  </CareerPage>;
}

