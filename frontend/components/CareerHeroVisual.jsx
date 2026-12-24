"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CheckCircle2, FileText, Pause, Play, Sparkles } from "lucide-react";
import styles from "./CareerHeroVisual.module.css";

const CORE_VALUE_PILLS = [
  {
    id: "cv",
    label: "12 mẫu CV chuyên nghiệp",
    sub: "Chỉnh sửa & tải PDF ngay",
    href: "/cv-templates/builder",
    icon: FileText,
    tone: "blue",
    posClass: styles.posTopLeft,
    driftClass: styles.driftA,
  },
  {
    id: "ai",
    label: "Trợ lý AI phỏng vấn",
    sub: "Góp ý CV & luyện trả lời",
    href: "/ai-studio",
    icon: Sparkles,
    tone: "violet",
    posClass: styles.posTopRight,
    driftClass: styles.driftB,
  },
  {
    id: "track",
    label: "Theo dõi ứng tuyển",
    sub: "Cập nhật kết quả minh bạch",
    href: "/my-jobs",
    icon: CheckCircle2,
    tone: "emerald",
    posClass: styles.posBottomLeft,
    driftClass: styles.driftC,
  },
];

const ICON_TONES = {
  blue: "bg-sky-50 text-[#0284C7]",
  violet: "bg-violet-50 text-violet-600",
  emerald: "bg-emerald-50 text-emerald-600",
};

export function CareerHeroBackdrop({ paused = false }) {
  return (
    <div
      className={`${styles.backdrop} ${paused ? styles.paused : ""}`}
      aria-hidden="true"
    >
      {/* Unified soft ambient light behind the mascot — zero hard edge */}
      <div className={styles.ambientGlow} />
      <div className={styles.backdropInner}>
        <div className={styles.mascotScene}>
          <div className={styles.mascotFloatLayer}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/hero-ai-mascot.webp"
              alt=""
              width={976}
              height={768}
              fetchPriority="high"
              className={styles.mascotBgImg}
            />
          </div>
          <div className={styles.mascotShadow} />
        </div>
      </div>
      {/* Seamless dissolve into page canvas (#F8FAFC) below Hero */}
      <div className={styles.blendBottom} />
    </div>
  );
}

export default function CareerHeroVisual({ onPauseChange }) {
  const stageRef = useRef(null);
  const rafRef = useRef(0);
  const targetRef = useRef({ x: 0, y: 0 });
  const currentRef = useRef({ x: 0, y: 0 });
  const visibleRef = useRef(true);

  const [userPaused, setUserPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const motionPaused = userPaused || reducedMotion;

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener?.("change", sync);
    return () => mq.removeEventListener?.("change", sync);
  }, []);

  useEffect(() => {
    onPauseChange?.(motionPaused);
  }, [motionPaused, onPauseChange]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(
      ([entry]) => {
        visibleRef.current = Boolean(entry?.isIntersecting);
      },
      { threshold: 0.05 }
    );
    io.observe(el);

    const onVis = () => {
      if (document.hidden) {
        visibleRef.current = false;
        if (rafRef.current) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = 0;
        }
      } else {
        visibleRef.current = true;
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  useEffect(() => {
    const el = stageRef.current;
    if (!el || motionPaused) return undefined;
    if (!window.matchMedia("(pointer: fine)").matches) return undefined;

    const tick = () => {
      if (!visibleRef.current || document.hidden) {
        rafRef.current = 0;
        return;
      }
      const cur = currentRef.current;
      const tgt = targetRef.current;
      cur.x += (tgt.x - cur.x) * 0.12;
      cur.y += (tgt.y - cur.y) * 0.12;
      el.style.setProperty("--px", `${cur.x.toFixed(2)}px`);
      el.style.setProperty("--py", `${cur.y.toFixed(2)}px`);
      if (Math.abs(tgt.x - cur.x) > 0.08 || Math.abs(tgt.y - cur.y) > 0.08) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = 0;
      }
    };

    const schedule = () => {
      if (!rafRef.current && visibleRef.current && !document.hidden) {
        rafRef.current = requestAnimationFrame(tick);
      }
    };

    const onMove = (e) => {
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      targetRef.current = { x: Math.max(-1, Math.min(1, nx)) * 8, y: Math.max(-1, Math.min(1, ny)) * 6 };
      schedule();
    };

    const onLeave = () => {
      targetRef.current = { x: 0, y: 0 };
      schedule();
    };

    el.addEventListener("pointermove", onMove, { passive: true });
    el.addEventListener("pointerleave", onLeave, { passive: true });
    return () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
    };
  }, [motionPaused]);

  return (
    <div
      ref={stageRef}
      className={`${styles.stage} ${motionPaused ? styles.paused : ""}`}
      aria-label="Các giá trị nổi bật của Tìm Việc Nhanh"
    >
      {/* 3 Floating Core-Value Product Pills over the seamless mascot */}
      {CORE_VALUE_PILLS.map((item) => {
        const Icon = item.icon;
        const isAi = item.id === "ai";
        return (
          <div key={item.id} className={`${styles.pillWrap} ${item.posClass}`}>
            <Link
              href={item.href}
              className={`group ${styles.pill} ${item.driftClass} ${isAi ? styles.pillAi : ""}`}
            >
              <span
                className={`inline-flex size-8 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${ICON_TONES[item.tone]}`}
              >
                <Icon className="size-4" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-1 whitespace-nowrap text-[12px] font-bold leading-tight text-[#0F172A]">
                  <span>{item.label}</span>
                  <ArrowUpRight
                    className="size-3 shrink-0 text-slate-400 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#0284C7]"
                    aria-hidden="true"
                  />
                </span>
                <span className="mt-0.5 block whitespace-nowrap text-[10px] font-medium text-slate-500">
                  {item.sub}
                </span>
              </span>
            </Link>
          </div>
        );
      })}

      {/* Visible, accessible motion toggle (WCAG 2.2.2) */}
      {!reducedMotion && (
        <button
          type="button"
          onClick={() => setUserPaused((p) => !p)}
          aria-pressed={userPaused}
          aria-label={userPaused ? "Tiếp tục chuyển động minh họa" : "Tạm dừng chuyển động minh họa"}
          title={userPaused ? "Tiếp tục chuyển động minh họa" : "Tạm dừng chuyển động minh họa"}
          className={styles.motionToggle}
        >
          {userPaused ? <Play className="size-3.5" aria-hidden="true" /> : <Pause className="size-3.5" aria-hidden="true" />}
          <span>{userPaused ? "Chạy lại" : "Tạm dừng"}</span>
        </button>
      )}
    </div>
  );
}
