"use client";

import { useState } from "react";
import Link from "next/link";
import { SUBSCRIPTION_PLANS } from "@/lib/mockData";
import { CheckCircleIcon, SparklesIcon } from "@/components/Icons";

function formatVnd(amount) {
  if (amount === 0) return "0đ";
  return `${amount.toLocaleString("vi-VN")}đ`;
}

export default function PricingPage() {
  const [yearly, setYearly] = useState(true);

  return (
    <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-2xl text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-blue-soft px-3.5 py-1 text-xs font-extrabold text-brand-blue-dark">
          <SparklesIcon className="h-3.5 w-3.5 text-brand-blue" />
          Subscription Service · Linh hoạt theo nhu cầu
        </span>
        <h1 className="mt-3 text-3xl font-black tracking-tight text-[#12263F] sm:text-4xl">
          Nâng cấp trải nghiệm tìm việc & tuyển dụng
        </h1>
        <p className="mt-2 text-sm text-ink-secondary">
          Minh bạch số lượt AI Matching, AI Mock Interview và Candidate Discovery cho từng gói.
        </p>

        <div className="mt-6 inline-flex items-center gap-1 rounded-full border border-line bg-surface p-1 shadow-2xs">
          <button
            type="button"
            onClick={() => setYearly(false)}
            className={`rounded-full px-4 py-1.5 text-xs font-bold cursor-pointer ${
              !yearly ? "bg-brand-blue text-white" : "text-ink-secondary"
            }`}
          >
            Thanh toán tháng
          </button>
          <button
            type="button"
            onClick={() => setYearly(true)}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold cursor-pointer ${
              yearly ? "bg-brand-blue text-white" : "text-ink-secondary"
            }`}
          >
            Thanh toán năm
            <span className="rounded-full bg-brand-red px-1.5 py-0.5 text-[10px] font-extrabold text-white">
              -20%
            </span>
          </button>
        </div>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
        {SUBSCRIPTION_PLANS.map((plan) => {
          const price = yearly ? plan.yearlyPrice : plan.monthlyPrice;
          return (
            <div
              key={plan.id}
              className={`relative flex flex-col justify-between rounded-3xl border bg-surface p-7 ${
                plan.highlight
                  ? "border-brand-blue ring-2 ring-brand-blue/20 shadow-xl shadow-brand-blue/10"
                  : "border-line shadow-xs"
              }`}
            >
              {plan.badge && (
                <span
                  className={`absolute -top-3 right-6 rounded-full px-3 py-1 text-xs font-extrabold text-white ${
                    plan.accent === "red" ? "bg-brand-red" : "bg-brand-blue"
                  }`}
                >
                  {plan.badge}
                </span>
              )}

              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-brand-blue">
                  {plan.audience}
                </p>
                <h2 className="mt-1 text-2xl font-black text-[#12263F]">{plan.name}</h2>
                <p className="mt-2 text-xs leading-5 text-ink-secondary">{plan.description}</p>

                <div className="mt-5 flex items-baseline gap-1 border-b border-line pb-5">
                  <span className="font-mono text-3xl font-black text-[#12263F]">
                    {formatVnd(price)}
                  </span>
                  <span className="text-xs font-semibold text-ink-muted">/ tháng</span>
                </div>

                <ul className="mt-5 space-y-3 text-xs font-medium text-ink-secondary">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <CheckCircleIcon
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          plan.accent === "red" ? "text-brand-red" : "text-brand-blue"
                        }`}
                      />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href="/auth"
                className={`mt-7 block w-full rounded-full py-3 text-center text-sm font-bold transition-all ${
                  plan.accent === "red"
                    ? "bg-brand-red text-white hover:bg-brand-red-hover"
                    : plan.highlight
                    ? "bg-brand-blue text-white hover:bg-brand-blue-hover"
                    : "border border-line bg-canvas text-ink hover:border-brand-blue"
                }`}
              >
                {plan.cta}
              </Link>
            </div>
          );
        })}
      </div>
    </main>
  );
}
