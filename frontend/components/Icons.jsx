export function TimViecNhanhLogo({ className = "w-9 h-9" }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M14 11V8.5C14 7.12 15.12 6 16.5 6H23.5C24.88 6 26 7.12 26 8.5V11"
        stroke="#2279AB"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <rect x="4" y="11" width="32" height="23" rx="6" fill="#329DD2" />
      <path d="M4 20.5H36" stroke="#F8FAFC" strokeWidth="1.8" strokeOpacity="0.65" />
      <rect x="16.5" y="18" width="7" height="5" rx="1.6" fill="#F8FAFC" />
    </svg>
  );
}

export function HomeIcon({ className = "w-4 h-4" }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M12 3.2 3.4 10.6a1 1 0 0 0 .65 1.76H6v7.14A1.5 1.5 0 0 0 7.5 21h3.25v-5.25h2.5V21h3.25a1.5 1.5 0 0 0 1.5-1.5v-7.14h1.95a1 1 0 0 0 .65-1.76L12 3.2Z" />
    </svg>
  );
}

export function SearchIcon({ className = "w-4 h-4" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <circle cx="11" cy="11" r="7" />
      <path d="M21 21l-4.35-4.35" />
    </svg>
  );
}

export function MapPinIcon({ className = "w-4 h-4" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  );
}

export function BriefcaseIcon({ className = "w-4 h-4" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <rect x="2" y="7" width="20" height="14" rx="2.5" />
      <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
      <path d="M2 12h20" />
    </svg>
  );
}

export function BriefcaseFilledIcon({ className = "w-5 h-5" }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M9 4a2 2 0 0 0-2 2v1H4.5A2.5 2.5 0 0 0 2 9.5V12h20V9.5A2.5 2.5 0 0 0 19.5 7H17V6a2 2 0 0 0-2-2H9Zm0 3V6h6v1H9Z" />
      <path d="M22 13.5H14.5v1a1.5 1.5 0 0 1-1.5 1.5h-2a1.5 1.5 0 0 1-1.5-1.5v-1H2V18.5A2.5 2.5 0 0 0 4.5 21h15a2.5 2.5 0 0 0 2.5-2.5v-5Z" />
    </svg>
  );
}

export function SparklesIcon({ className = "w-4 h-4" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z" />
      <path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z" />
    </svg>
  );
}

export function HeartIcon({ filled = false, className = "w-4 h-4" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M19.5 12.6 12 20l-7.5-7.4A5.1 5.1 0 0 1 12 5.7a5.1 5.1 0 0 1 7.5 6.9Z" />
    </svg>
  );
}

export function BellIcon({ className = "w-4 h-4" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
  );
}

export function ClipboardIcon({ className = "w-4 h-4" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <rect x="8" y="2" width="8" height="4" rx="1" />
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      <path d="M9 12h6" />
      <path d="M9 16h4" />
    </svg>
  );
}

export function FunnelIcon({ className = "w-5 h-5" }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M3.5 5.2A1.2 1.2 0 0 1 4.6 4h14.8a1.2 1.2 0 0 1 .92 1.97L14.5 13v5.4a1.2 1.2 0 0 1-.66 1.07l-2.6 1.3A1.2 1.2 0 0 1 9.5 19.7V13L3.68 5.97a1.2 1.2 0 0 1-.18-.77Z" />
    </svg>
  );
}

export function FlameIcon({ className = "w-3.5 h-3.5" }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M12.9 2.3c.3 2.5-.9 4.5-2.5 6.1C8.9 9.9 8 11.7 8 13.7 8 16.6 10.2 19 13 19c2.9 0 5-2.2 5-5.2 0-2.6-1.4-4.8-3.3-6.4.1 1.4-.4 2.5-1.3 3.2.4-2.4-.1-5.6-.5-8.3ZM12 22c-4.4 0-8-3.4-8-7.8 0-3.3 1.8-6 4.4-8.3C9.9 4.5 11.1 3 11.6 1c.1-.5.8-.6 1.1-.2 2.9 2.9 7.3 6.8 7.3 13.1C20 18.6 16.5 22 12 22Z" />
    </svg>
  );
}

export function GradCapIcon({ className = "w-4 h-4" }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M12 3 1 9l11 6 9-4.91V17h2V9L12 3Zm-6.8 9.9V16c0 2.2 3.05 4 6.8 4s6.8-1.8 6.8-4v-3.1L12 16.6l-6.8-3.7Z" />
    </svg>
  );
}

export function LaptopIcon({ className = "w-4 h-4" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M2 20h20" />
    </svg>
  );
}

export function ChartBarIcon({ className = "w-4 h-4" }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <rect x="4" y="13" width="4" height="7" rx="1" />
      <rect x="10" y="9" width="4" height="11" rx="1" />
      <rect x="16" y="5" width="4" height="15" rx="1" />
    </svg>
  );
}

export function StarIcon({ className = "w-4 h-4" }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="m12 2.5 2.9 5.9 6.5.95-4.7 4.58 1.11 6.47L12 17.35 6.19 20.4l1.11-6.47-4.7-4.58 6.5-.95L12 2.5Z" />
    </svg>
  );
}

export function CrownIcon({ className = "w-3.5 h-3.5" }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M3 18h18v2H3v-2Zm0-2L2 7l5.5 4L12 5l4.5 6L22 7l-1 9H3Z" />
    </svg>
  );
}

export function RefreshIcon({ className = "w-4 h-4" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M3 12a9 9 0 0 1 15.4-6.3L21 8" />
      <path d="M21 3v5h-5" />
      <path d="M21 12a9 9 0 0 1-15.4 6.3L3 16" />
      <path d="M8 16H3v5" />
    </svg>
  );
}

export function HeadphonesIcon({ className = "w-5 h-5" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M3 14v-2a9 9 0 0 1 18 0v2" />
      <rect x="2" y="14" width="4" height="6" rx="2" />
      <rect x="18" y="14" width="4" height="6" rx="2" />
    </svg>
  );
}

export function CheckCircleIcon({ className = "w-4 h-4" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <circle cx="12" cy="12" r="9.5" />
      <path d="m8.5 12.2 2.3 2.3 4.7-4.8" />
    </svg>
  );
}

export function ShieldCheckIcon({ className = "w-5 h-5" }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M12 2 4 5.2v6.1c0 5.1 3.4 9.7 8 11.2 4.6-1.5 8-6.1 8-11.2V5.2L12 2Zm-1.1 13.4-3-3 1.4-1.4 1.6 1.6 3.9-3.9 1.4 1.4-5.3 5.3Z" />
    </svg>
  );
}

export function BoltIcon({ className = "w-5 h-5" }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M13.5 2 4.5 13.5H11L9.5 22l9.5-12h-6.5L13.5 2Z" />
    </svg>
  );
}

export function BulbIcon({ className = "w-5 h-5" }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M12 2a7 7 0 0 0-4.3 12.5c.8.6 1.3 1.5 1.3 2.5h6c0-1 .5-1.9 1.3-2.5A7 7 0 0 0 12 2Zm-2.5 17h5v1.5a1.5 1.5 0 0 1-1.5 1.5h-2a1.5 1.5 0 0 1-1.5-1.5V19Z" />
    </svg>
  );
}

export function TargetIcon({ className = "w-5 h-5" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1.8" fill="currentColor" />
    </svg>
  );
}

export function BookmarkIcon({ filled = false, className = "w-4 h-4" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M19 21l-7-4.5L5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16Z" />
    </svg>
  );
}

export function ArrowRightIcon({ className = "w-4 h-4" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M5 12h14" />
      <path d="m13 6 6 6-6 6" />
    </svg>
  );
}

export function ChevronDownIcon({ className = "w-4 h-4" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

export function FileTextIcon({ className = "w-4 h-4" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
      <path d="M14 2v6h6" />
      <path d="M8 13h8" />
      <path d="M8 17h6" />
    </svg>
  );
}

export function UsersIcon({ className = "w-4 h-4" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

export function ClockIcon({ className = "w-4 h-4" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <circle cx="12" cy="12" r="9.5" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

export function DollarIcon({ className = "w-4 h-4" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <circle cx="12" cy="12" r="9.5" />
      <path d="M14.8 9.2c-.4-.9-1.4-1.5-2.8-1.5-1.6 0-2.7.8-2.7 2s1 1.7 2.8 2c1.9.3 3 .9 3 2.3 0 1.3-1.2 2.2-3 2.2-1.5 0-2.6-.6-3.1-1.6" />
      <path d="M12 6.5v11" />
    </svg>
  );
}

export function ChatIcon({ className = "w-4 h-4" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M21 12a8.5 8.5 0 0 1-8.5 8.5c-1.5 0-2.9-.4-4.1-1.1L3 21l1.6-5.2A8.5 8.5 0 1 1 21 12Z" />
    </svg>
  );
}

export function MenuIcon({ className = "w-5 h-5" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={className}>
      <path d="M4 7h16" />
      <path d="M4 12h16" />
      <path d="M4 17h16" />
    </svg>
  );
}

export function CloseIcon({ className = "w-5 h-5" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={className}>
      <path d="M6 6l12 12" />
      <path d="M18 6 6 18" />
    </svg>
  );
}

export function AlertTriangleIcon({ className = "w-4 h-4" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M10.3 3.9 1.8 18.4A2 2 0 0 0 3.5 21h17a2 2 0 0 0 1.7-2.6L13.7 3.9a2 2 0 0 0-3.4 0Z" />
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
    </svg>
  );
}

export function CompanyLogo({ brand, code }) {
  if (brand === "shopee") {
    return (
      <div className="flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-2xl border border-line/70 bg-surface p-2">
        <svg viewBox="0 0 48 48" className="h-11 w-11" aria-hidden="true">
          <path
            d="M17 15c0-3.9 3.1-7 7-7s7 3.1 7 7"
            fill="none"
            stroke="#EE4D2D"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <rect x="9" y="15" width="30" height="26" rx="4" fill="#EE4D2D" />
          <text
            x="24"
            y="34"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="18"
            fontWeight="800"
            fontFamily="sans-serif"
          >
            S
          </text>
        </svg>
        <span className="mt-0.5 text-[11px] font-bold text-[#EE4D2D]">Shopee</span>
      </div>
    );
  }

  if (brand === "fpt") {
    return (
      <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-line/70 bg-surface p-2">
        <div className="flex items-center gap-0.5 -skew-x-12 font-black tracking-tighter text-white text-sm">
          <span className="rounded-xs bg-[#0066B3] px-1.5 py-1">F</span>
          <span className="rounded-xs bg-[#F37021] px-1.5 py-1">P</span>
          <span className="rounded-xs bg-[#0DB14B] px-1.5 py-1">T</span>
        </div>
      </div>
    );
  }

  if (brand === "vinfast") {
    return (
      <div className="flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-2xl border border-line/70 bg-surface p-2">
        <svg viewBox="0 0 48 36" className="h-9 w-11" aria-hidden="true">
          <path
            d="M6 6L24 30L42 6H34L24 20L14 6H6Z"
            fill="#0F2540"
          />
          <path d="M13 6L24 21L35 6H30L24 14.5L18 6H13Z" fill="#329DD2" />
        </svg>
        <span className="mt-1 text-[9px] font-extrabold tracking-[0.16em] text-ink">
          VINFAST
        </span>
      </div>
    );
  }

  return (
    <div className="flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-2xl border border-brand-blue-border bg-brand-blue-soft p-2">
      <span className="text-lg font-extrabold tracking-tight text-brand-blue-dark">
        {code}
      </span>
      <span className="mt-0.5 text-[9px] font-bold uppercase tracking-wider text-brand-blue">
        Verified
      </span>
    </div>
  );
}
