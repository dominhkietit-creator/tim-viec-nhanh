"use client";

import { useState } from "react";
import Link from "next/link";
import { NOTIFICATIONS } from "@/lib/mockData";
import { BellIcon, CheckCircleIcon, SparklesIcon, ArrowRightIcon } from "@/components/Icons";

export default function NotificationsPage() {
  const [items, setItems] = useState(NOTIFICATIONS);

  const unreadCount = items.filter((n) => n.unread).length;

  const markAllRead = () => {
    setItems((prev) => prev.map((n) => ({ ...n, unread: false })));
  };

  const toggleRead = (id) => {
    setItems((prev) =>
      prev.map((n) => (n.id === id ? { ...n, unread: !n.unread } : n))
    );
  };

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-line bg-surface p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-blue-soft text-brand-blue">
            <BellIcon className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-[#12263F]">
              Thông báo{" "}
              {unreadCount > 0 && (
                <span className="ml-1 rounded-full bg-brand-red px-2.5 py-0.5 text-xs font-extrabold text-white">
                  {unreadCount} mới
                </span>
              )}
            </h1>
            <p className="text-sm text-ink-secondary">
              Cập nhật trạng thái xem CV, lời mời phỏng vấn và gợi ý từ Trợ lý AI.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={markAllRead}
          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-canvas px-4 py-2 text-xs font-bold text-ink hover:border-brand-blue hover:text-brand-blue-dark cursor-pointer"
        >
          <CheckCircleIcon className="h-4 w-4 text-brand-blue" />
          Đánh dấu đã đọc tất cả
        </button>
      </div>

      <div className="mt-5 space-y-3">
        {items.map((item) => (
          <div
            key={item.id}
            onClick={() => toggleRead(item.id)}
            className={`cursor-pointer rounded-2xl border p-5 transition-all ${
              item.unread
                ? item.type === "red"
                  ? "border-brand-red-border bg-brand-red-soft/45"
                  : "border-brand-blue-border bg-brand-blue-soft/45"
                : "border-line bg-surface"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div
                  className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    item.type === "red"
                      ? "bg-brand-red text-white"
                      : "bg-brand-blue text-white"
                  }`}
                >
                  <SparklesIcon className="h-4 w-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-extrabold text-[#12263F]">{item.title}</h2>
                    {item.unread && (
                      <span className="h-2 w-2 rounded-full bg-brand-red" />
                    )}
                  </div>
                  <p className="mt-1 text-xs leading-5 text-ink-secondary">{item.desc}</p>
                  <p className="mt-2 text-[11px] font-semibold text-ink-muted">{item.time}</p>
                </div>
              </div>
              <Link
                href="/my-jobs"
                onClick={(e) => e.stopPropagation()}
                className="shrink-0 inline-flex items-center gap-1 text-xs font-bold text-brand-blue hover:underline"
              >
                Xem chi tiết
                <ArrowRightIcon className="h-3 w-3" />
              </Link>
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
