"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Award,
  Bell,
  BriefcaseBusiness,
  CalendarClock,
  Check,
  CheckCheck,
  CheckCircle2,
  Loader2,
  Mail,
  RefreshCw,
} from "lucide-react";
import {
  applyMarkReadLocally,
  CANDIDATE_TYPE_FILTERS,
  fetchNotifications,
  formatExactDateTimeVi,
  formatRelativeTimeVi,
  getNotificationTypeMeta,
  groupNotificationsByTime,
  RECRUITER_TYPE_FILTERS,
  resolveNotificationRoute,
} from "@/lib/notification-helpers";
import { useNotifications } from "@/lib/useNotifications";
import { toast, useStore } from "@/lib/store";

const GROUP_ICONS = {
  application: BriefcaseBusiness,
  invitation: Mail,
  interview: CalendarClock,
  offer: Award,
  hired: CheckCircle2,
  system: Bell,
};

const TONE_ICON_BG = {
  primary: "bg-sky-50 text-[#0284C7]",
  success: "bg-emerald-50 text-emerald-600",
  warning: "bg-amber-50 text-amber-600",
  danger: "bg-red-50 text-red-600",
  neutral: "bg-slate-100 text-slate-600",
};

const READ_TABS = [
  { id: "ALL", label: "Tất cả", value: undefined },
  { id: "UNREAD", label: "Chưa đọc", value: false },
  { id: "READ", label: "Đã đọc", value: true },
];

export default function NotificationCenter({ role = "CANDIDATE" }) {
  const router = useRouter();
  const session = useStore((s) => s.session);
  const { unreadCount, markOneRead, markAllRead, refreshUnreadCount } = useNotifications();

  const [readTab, setReadTab] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [page, setPage] = useState(0);
  const [items, setItems] = useState([]);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [markingAll, setMarkingAll] = useState(false);
  const reqSeqRef = useRef(0);

  const typeOptions = role === "RECRUITER" ? RECRUITER_TYPE_FILTERS : CANDIDATE_TYPE_FILTERS;
  const readParam = READ_TABS.find((t) => t.id === readTab)?.value;

  const loadPage = useCallback(
    async (targetPage = page, signal) => {
      if (!session?.accessToken) return;
      const seq = ++reqSeqRef.current;
      setLoading(true);
      setError("");
      try {
        const res = await fetchNotifications(
          {
            read: readParam,
            type: typeFilter !== "ALL" ? typeFilter : undefined,
            page: targetPage,
            size: 20,
          },
          session,
          signal
        );
        if (signal?.aborted || reqSeqRef.current !== seq) return;
        const list = Array.isArray(res?.content) ? res.content : Array.isArray(res) ? res : [];
        const total = Number(res?.totalElements ?? list.length);
        const pages = Math.max(1, Number(res?.totalPages ?? 1));
        setItems(list);
        setTotalElements(total);
        setTotalPages(pages);
      } catch (err) {
        if (signal?.aborted || reqSeqRef.current !== seq) return;
        setError(
          err?.status === 401
            ? "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."
            : err?.message || "Không thể tải danh sách thông báo."
        );
      } finally {
        if (!signal?.aborted && reqSeqRef.current === seq) setLoading(false);
      }
    },
    [page, readParam, typeFilter, session]
  );

  useEffect(() => {
    if (!session?.accessToken) return undefined;
    const abort = new AbortController();
    const seq = ++reqSeqRef.current;
    fetchNotifications(
      {
        read: readParam,
        type: typeFilter !== "ALL" ? typeFilter : undefined,
        page,
        size: 20,
      },
      session,
      abort.signal
    )
      .then((res) => {
        if (abort.signal.aborted || reqSeqRef.current !== seq) return;
        const list = Array.isArray(res?.content) ? res.content : Array.isArray(res) ? res : [];
        setItems(list);
        setTotalElements(Number(res?.totalElements ?? list.length));
        setTotalPages(Math.max(1, Number(res?.totalPages ?? 1)));
        setError("");
      })
      .catch((err) => {
        if (abort.signal.aborted || reqSeqRef.current !== seq) return;
        setError(
          err?.status === 401
            ? "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."
            : err?.message || "Không thể tải danh sách thông báo."
        );
      })
      .finally(() => {
        if (!abort.signal.aborted && reqSeqRef.current === seq) setLoading(false);
      });
    return () => abort.abort();
  }, [page, readParam, typeFilter, session]);

  const grouped = useMemo(() => groupNotificationsByTime(items), [items]);

  const handleReadTab = (nextId) => {
    setReadTab(nextId);
    setPage(0);
  };

  const handleTypeChange = (nextType) => {
    setTypeFilter(nextType);
    setPage(0);
  };

  const handleMarkOne = async (item, navigate = false) => {
    if (!item) return;
    const dest = resolveNotificationRoute(item, role);
    if (!item.readAt) {
      const ts = new Date().toISOString();
      setItems((prev) =>
        readTab === "UNREAD"
          ? prev.filter((x) => x.id !== item.id)
          : applyMarkReadLocally(prev, item.id, ts)
      );
      try {
        await markOneRead(item);
      } catch {
        loadPage(page);
      }
    }
    if (navigate) {
      router.push(dest);
    }
  };

  const handleMarkAll = async () => {
    if (markingAll || unreadCount <= 0) return;
    setMarkingAll(true);
    try {
      await markAllRead();
      toast("Đã đánh dấu tất cả thông báo là đã đọc.");
      if (readTab === "UNREAD" && page > 0) {
        setPage(0);
      } else {
        await loadPage(page);
      }
    } catch (err) {
      toast(err?.message || "Không thể đánh dấu tất cả thông báo lúc này.", "danger");
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Filter & Actions toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-xs sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Lọc trạng thái đọc">
          {READ_TABS.map((tab) => {
            const active = readTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleReadTab(tab.id)}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? "bg-[#12263F] text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                <span>{tab.label}</span>
                {tab.id === "UNREAD" && unreadCount > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                      active ? "bg-[#0284C7] text-white" : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Lọc theo loại thông báo"
            value={typeFilter}
            onChange={(e) => handleTypeChange(e.target.value)}
            className="min-h-[36px] rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-[#0284C7]"
          >
            {typeOptions.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>

          {unreadCount > 0 && (
            <button
              type="button"
              disabled={markingAll}
              onClick={handleMarkAll}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-bold text-[#0369A1] hover:bg-sky-100 disabled:opacity-50 cursor-pointer"
            >
              {markingAll ? (
                <Loader2 size={13} className="animate-spin" aria-hidden="true" />
              ) : (
                <CheckCheck size={14} aria-hidden="true" />
              )}
              <span>Đánh dấu tất cả đã đọc</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              loadPage(page);
              refreshUnreadCount({ silent: true });
            }}
            aria-label="Làm mới danh sách thông báo"
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw size={13} aria-hidden="true" />
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      {/* Loading */}
      {loading && (
        <div className="space-y-3" aria-busy="true" aria-label="Đang tải thông báo">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          ))}
        </div>
      )}

      {/* Error */}
      {!loading && error && (
        <div className="flex flex-col items-start gap-3 rounded-2xl border border-red-200 bg-red-50/70 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 text-sm text-red-800">
            <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => loadPage(page)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-red-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-red-700 cursor-pointer"
          >
            Thử lại
          </button>
        </div>
      )}

      {/* Empty */}
      {!loading && !error && items.length === 0 && (
        <section className="rounded-2xl border border-slate-200/90 bg-white px-6 py-12 text-center shadow-xs">
          <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-sky-50 text-[#0284C7]">
            <Bell size={22} aria-hidden="true" />
          </div>
          <h2 className="mt-3 text-base font-extrabold text-[#12263F]">
            {readTab === "UNREAD"
              ? "Không có thông báo chưa đọc"
              : typeFilter !== "ALL"
                ? "Không có thông báo thuộc loại đã chọn"
                : "Chưa có thông báo nào"}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
            {role === "RECRUITER"
              ? "Khi có ứng viên nộp hồ sơ, xác nhận phỏng vấn hoặc phản hồi thư mời, hệ thống sẽ thông báo ngay tại đây."
              : "Khi doanh nghiệp gửi lời mời, xếp lịch phỏng vấn hoặc gửi thư mời nhận việc, bạn sẽ nhận được thông báo tại đây."}
          </p>
        </section>
      )}

      {/* Time-grouped notifications preserving server-side pagination order */}
      {!loading && !error && grouped.length > 0 && (
        <div className="space-y-5">
          {grouped.map((group) => (
            <section key={group.id} aria-label={group.label} className="space-y-2">
              <h2 className="px-1 text-xs font-extrabold uppercase tracking-wider text-slate-400">
                {group.label}
              </h2>
              <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs divide-y divide-slate-100">
                {group.items.map((item) => {
                  const meta = getNotificationTypeMeta(item.type);
                  const Icon = GROUP_ICONS[meta.group] || Bell;
                  const unread = !item.readAt;
                  return (
                    <article
                      key={item.id}
                      className={`flex flex-col gap-3 p-4 transition-colors sm:flex-row sm:items-start sm:justify-between ${
                        unread ? "bg-sky-50/40" : "bg-white"
                      } hover:bg-slate-50/80`}
                    >
                      <button
                        type="button"
                        onClick={() => handleMarkOne(item, true)}
                        className="flex min-w-0 flex-1 items-start gap-3 text-left cursor-pointer"
                      >
                        <span
                          className={`mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl ${
                            TONE_ICON_BG[meta.tone] || TONE_ICON_BG.neutral
                          }`}
                        >
                          <Icon size={17} aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-extrabold text-[#12263F] [overflow-wrap:anywhere]">
                              {item.title || meta.label}
                            </span>
                            {unread && (
                              <span className="inline-flex items-center rounded-full bg-[#0284C7] px-2 py-0.5 text-[10px] font-bold text-white">
                                Mới
                              </span>
                            )}
                          </div>
                          {item.message && (
                            <p className="mt-1 text-xs leading-relaxed text-slate-600 [overflow-wrap:anywhere]">
                              {item.message}
                            </p>
                          )}
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
                            <span className="font-semibold text-slate-500">{formatRelativeTimeVi(item.createdAt)}</span>
                            <span>{formatExactDateTimeVi(item.createdAt)}</span>
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-500">
                              {meta.label}
                            </span>
                          </div>
                        </div>
                      </button>

                      <div className="flex shrink-0 items-center gap-2 sm:self-center">
                        {unread && (
                          <button
                            type="button"
                            onClick={() => handleMarkOne(item, false)}
                            title="Đánh dấu thông báo này là đã đọc"
                            aria-label={`Đánh dấu đã đọc: ${item.title || meta.label}`}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:border-sky-200 hover:bg-sky-50 hover:text-[#0369A1] cursor-pointer"
                          >
                            <Check size={13} aria-hidden="true" />
                            <span>Đánh dấu đã đọc</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleMarkOne(item, true)}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-bold text-[#0369A1] hover:bg-sky-100 cursor-pointer"
                        >
                          <span>Mở</span>
                          <ArrowRight size={13} aria-hidden="true" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}

          {/* Server-side pagination */}
          {totalPages > 1 && (
            <nav
              aria-label="Phân trang thông báo"
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/90 bg-white px-4 py-3 text-xs text-slate-600"
            >
              <span>
                Trang <strong className="text-[#12263F]">{page + 1}</strong> / {totalPages} ({totalElements} thông báo)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="min-h-[36px] rounded-xl border border-slate-200 px-3.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  Trang trước
                </button>
                <button
                  type="button"
                  disabled={page + 1 >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="min-h-[36px] rounded-xl border border-slate-200 px-3.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  Trang sau
                </button>
              </div>
            </nav>
          )}
        </div>
      )}
    </div>
  );
}
