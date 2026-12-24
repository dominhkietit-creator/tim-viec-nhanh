"use client";

import { useState } from "react";

const PALETTES = [
  { bg: "#F0F8FD", accent: "#0284C7", soft: "#BAE6FD", stroke: "rgba(2,132,199,0.16)" },
  { bg: "#F1F5FD", accent: "#3B82F6", soft: "#BFDBFE", stroke: "rgba(59,130,246,0.16)" },
  { bg: "#F0FDFA", accent: "#0D9488", soft: "#99F6E4", stroke: "rgba(13,148,136,0.16)" },
  { bg: "#F5F3FF", accent: "#6366F1", soft: "#DDD6FE", stroke: "rgba(99,102,241,0.16)" },
  { bg: "#F8FAFC", accent: "#0369A1", soft: "#CBD5E1", stroke: "rgba(15,23,42,0.10)" },
];

function hashSeed(input) {
  const str = String(input ?? "0");
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Deterministic, lightweight SVG geometric cover fallback for public company cards & profiles.
 * Always prioritizes real coverUrl when present; never changes color randomly across renders.
 */
export default function CompanyCoverPattern({ companyId, industry = "", coverUrl = "", className = "h-16" }) {
  const [imgFailed, setImgFailed] = useState(false);

  if (coverUrl && !imgFailed) {
    return (
      <div className={`relative w-full overflow-hidden bg-slate-100 ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={coverUrl}
          alt=""
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover object-center"
        />
      </div>
    );
  }

  const seed = hashSeed(`${companyId ?? ""}:${industry || ""}`);
  const pal = PALETTES[seed % PALETTES.length];
  const variant = seed % 3;

  return (
    <div
      className={`relative w-full overflow-hidden ${className}`}
      style={{ backgroundColor: pal.bg }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 400 120"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full"
      >
        {variant === 0 && (
          <>
            <circle cx="340" cy="20" r="72" fill={pal.soft} opacity="0.45" />
            <circle cx="340" cy="20" r="108" fill="none" stroke={pal.stroke} strokeWidth="1.5" />
            <circle cx="64" cy="112" r="56" fill="none" stroke={pal.stroke} strokeWidth="1.5" strokeDasharray="4 6" />
            <path d="M 0 92 Q 120 40, 250 84 T 400 44" fill="none" stroke={pal.stroke} strokeWidth="1.5" />
          </>
        )}
        {variant === 1 && (
          <>
            <path d="M -20 110 L 140 -10 L 210 -10 L 50 110 Z" fill={pal.soft} opacity="0.35" />
            <path d="M 220 120 L 360 0 L 420 0 L 280 120 Z" fill={pal.soft} opacity="0.28" />
            <circle cx="320" cy="58" r="24" fill="none" stroke={pal.stroke} strokeWidth="1.5" />
            <circle cx="96" cy="42" r="4" fill={pal.accent} opacity="0.35" />
            <circle cx="116" cy="42" r="4" fill={pal.accent} opacity="0.2" />
          </>
        )}
        {variant === 2 && (
          <>
            <rect x="260" y="-14" width="110" height="110" rx="22" transform="rotate(14 315 41)" fill={pal.soft} opacity="0.38" />
            <rect x="292" y="18" width="68" height="68" rx="16" transform="rotate(14 326 52)" fill="none" stroke={pal.stroke} strokeWidth="1.5" />
            <path d="M 16 32 H 128 M 16 52 H 92 M 16 72 H 64" stroke={pal.stroke} strokeWidth="2" strokeLinecap="round" />
          </>
        )}
      </svg>
    </div>
  );
}
