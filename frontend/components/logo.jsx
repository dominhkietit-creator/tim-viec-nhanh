import Link from "next/link";
import { Zap } from "lucide-react";
import { cx } from "@/lib/format";

export function Logo({ href = "/", className, light }) {
  return (
    <Link href={href} className={cx("inline-flex items-center gap-2.5", className)} aria-label="Tìm Việc Nhanh – Trang chủ">
      <span className="relative grid size-9 place-items-center rounded-xl bg-primary-500 text-white shadow-sm">
        <Zap className="size-5" fill="currentColor" aria-hidden />
        <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-danger-500 ring-2 ring-white" />
      </span>
      <span className={cx("text-lg font-extrabold tracking-tight", light ? "text-white" : "text-slate-900")}>
        Tìm Việc <span className={light ? "text-primary-200" : "text-primary-500"}>Nhanh</span>
      </span>
    </Link>
  );
}
