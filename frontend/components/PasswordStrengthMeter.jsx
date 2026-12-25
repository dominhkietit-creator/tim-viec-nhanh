"use client";

import { Check, Circle } from "lucide-react";
import { evaluatePasswordStrength } from "@/lib/password-strength";

const BAR_COLORS = {
  slate: "bg-slate-200",
  red: "bg-red-500",
  amber: "bg-amber-500",
  sky: "bg-[#329DD2]",
  emerald: "bg-emerald-600",
};

const TEXT_COLORS = {
  slate: "text-slate-500",
  red: "text-red-600",
  amber: "text-amber-700",
  sky: "text-[#1A73A8]",
  emerald: "text-emerald-700",
};

export default function PasswordStrengthMeter({ password = "" }) {
  if (!password) return null;
  const { score, label, tone, checks } = evaluatePasswordStrength(password);

  const items = [
    { ok: checks.min8, text: "Tối thiểu 8 ký tự" },
    { ok: checks.hasMixedCase, text: "Chữ hoa & thường" },
    { ok: checks.hasNumber, text: "Có chữ số" },
  ];

  return (
    <div className="mt-2 rounded-xl border border-slate-200/90 bg-slate-50/80 px-3 py-2 text-xs" aria-live="polite">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-slate-600">Độ mạnh mật khẩu</span>
        <span className={`font-bold ${TEXT_COLORS[tone]}`}>{label}</span>
      </div>
      <div className="mt-1.5 grid grid-cols-4 gap-1" aria-hidden="true">
        {[1, 2, 3, 4].map((step) => (
          <span
            key={step}
            className={`h-1 rounded-full transition-colors ${
              score >= step ? BAR_COLORS[tone] : "bg-slate-200"
            }`}
          />
        ))}
      </div>
      <ul className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        {items.map((item) => (
          <li
            key={item.text}
            className={`inline-flex items-center gap-1 text-[11px] ${
              item.ok ? "font-semibold text-emerald-700" : "text-slate-500"
            }`}
          >
            {item.ok ? (
              <Check size={11} className="shrink-0 text-emerald-600" aria-hidden="true" />
            ) : (
              <Circle size={9} className="shrink-0 text-slate-300" aria-hidden="true" />
            )}
            <span>{item.text}</span>
          </li>
        ))}
      </ul>
      {!checks.within72Bytes && (
        <p className="mt-1.5 text-[11px] font-semibold text-red-600">
          Mật khẩu quá dài, vui lòng rút ngắn lại.
        </p>
      )}
    </div>
  );
}
