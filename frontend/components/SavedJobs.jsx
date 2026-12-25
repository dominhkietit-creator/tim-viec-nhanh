"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Bookmark,
  BookmarkX,
  Clock,
  MapPin,
  RefreshCw,
  Search,
  Send,
  Sparkles,
} from "lucide-react";
import { apiRequest } from "@/lib/apiClient";
import { getCompanyMonogram, getMonogramTone } from "@/lib/candidate-workspace";
import { formatDate } from "@/lib/format";
import { setState, toast, useStore } from "@/lib/store";
import CandidatePage, { CandidateState } from "./CandidatePage";
import { JobRiskBadge } from "./JobSafetyPanel";

export default function SavedJobs() {
  const ready = useStore((s) => s.ready);
  const session = useStore((s) => s.session);
  const savedCount = useStore((s) => (Array.isArray(s.savedJobIds) ? s.savedJobIds.length : 0));
  const isCandidate = session?.role === "CANDIDATE";

  return (
    <CandidatePage
      title="Việc làm đã lưu"
      current="/saved"
      description="Lưu lại những vị trí phù hợp để so sánh và ứng tuyển bất cứ lúc nào."
      navigation={isCandidate}
      actions={
        savedCount > 0 ? (
          <Link
            href="/jobs"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#329DD2] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#2388BC]"
          >
            Tìm thêm việc làm
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        ) : undefined
      }
    >
      {!ready ? (
        <SavedJobsSkeleton />
      ) : !session ? (
        <CandidateState
          icon={Bookmark}
          title="Xem lại công việc bạn quan tâm"
          detail="Đăng nhập để mở danh sách việc làm đã lưu và đồng bộ trên mọi thiết bị."
          href="/login?next=/saved"
          action="Đăng nhập"
        />
      ) : (
        <SavedList key={session.id} accessToken={session.accessToken} />
      )}
    </CandidatePage>
  );
}

function SavedList({ accessToken }) {
  const [page, setPage] = useState(0);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [removingIds, setRemovingIds] = useState(() => new Set());

  const reloadSaved = useCallback(
    async (targetPage = page) => {
      setLoading(true);
      setError("");
      try {
        const result = await apiRequest(`/api/saved-jobs?page=${targetPage}&size=20`, {
          session: { accessToken },
        });
        setData(result);
      } catch (err) {
        setError(err.message || "Không thể tải danh sách việc làm đã lưu.");
      } finally {
        setLoading(false);
      }
    },
    [accessToken, page]
  );

  useEffect(() => {
    const controller = new AbortController();
    apiRequest(`/api/saved-jobs?page=${page}&size=20`, {
      session: { accessToken },
      signal: controller.signal,
    })
      .then((result) => {
        if (!controller.signal.aborted) {
          setData(result);
          setError("");
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setError(err.message || "Không thể tải danh sách việc làm đã lưu.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [accessToken, page]);

  const items = useMemo(() => (Array.isArray(data?.content) ? data.content : []), [data]);
  const totalElements = Number(data?.totalElements ?? items.length);
  const totalPages = Math.max(1, Number(data?.totalPages ?? 1));

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (job) =>
        (job.title || "").toLowerCase().includes(q) ||
        (job.companyName || "").toLowerCase().includes(q) ||
        (job.location || "").toLowerCase().includes(q)
    );
  }, [items, search]);

  async function handleUnsave(job) {
    if (removingIds.has(job.id)) return;
    const snapshot = data;
    setRemovingIds((prev) => new Set(prev).add(job.id));

    // Optimistic removal
    setData((prev) => {
      if (!prev) return prev;
      const nextContent = (prev.content || []).filter((item) => item.id !== job.id);
      return {
        ...prev,
        content: nextContent,
        totalElements: Math.max(0, Number(prev.totalElements ?? nextContent.length) - 1),
      };
    });

    try {
      await apiRequest(`/api/saved-jobs/${job.id}`, {
        session: { accessToken },
        method: "DELETE",
      });
      // Cross-page sync with global store savedJobIds
      setState((state) => ({
        savedJobIds: Array.isArray(state.savedJobIds)
          ? state.savedJobIds.filter((id) => id !== job.id)
          : state.savedJobIds,
      }));
      toast(`Đã bỏ lưu "${job.title}".`, "success");

      if (items.length === 1 && page > 0) {
        setPage((p) => p - 1);
      }
    } catch (err) {
      // Rollback on API failure
      setData(snapshot);
      toast(err.message || "Không thể bỏ lưu tin tuyển dụng. Đã khôi phục danh sách.", "danger");
    } finally {
      setRemovingIds((prev) => {
        const next = new Set(prev);
        next.delete(job.id);
        return next;
      });
    }
  }

  if (loading && !data) return <SavedJobsSkeleton />;

  if (error && !data) {
    return (
      <section role="alert" className="rounded-2xl border border-red-200 bg-white p-6 shadow-xs">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 size-5 shrink-0 text-red-600" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold text-[#12263F]">Không thể tải việc làm đã lưu</h2>
            <p className="mt-1 text-sm text-slate-600">{error}</p>
            <button
              type="button"
              onClick={() => reloadSaved(page)}
              className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#329DD2] px-4 py-2 text-xs font-bold text-white hover:bg-[#2388BC] cursor-pointer"
            >
              <RefreshCw size={14} aria-hidden="true" />
              Thử lại
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (totalElements === 0 && items.length === 0) {
    return (
      <section className="rounded-2xl border border-slate-200/90 bg-white px-6 py-12 text-center shadow-xs">
        <svg
          viewBox="0 0 120 88"
          className="mx-auto h-20 w-28"
          aria-hidden="true"
        >
          <rect x="14" y="12" width="92" height="64" rx="14" fill="#F0F8FD" stroke="#BAE6FD" strokeWidth="1.5" />
          <rect x="28" y="26" width="44" height="6" rx="3" fill="#7DD3FC" />
          <rect x="28" y="38" width="64" height="5" rx="2.5" fill="#CBD5E1" />
          <rect x="28" y="49" width="48" height="5" rx="2.5" fill="#E2E8F0" />
          <path d="M84 22h12a2 2 0 0 1 2 2v20l-8-5-8 5V24a2 2 0 0 1 2-2Z" fill="#0284C7" />
        </svg>
        <h2 className="mt-4 text-base font-extrabold text-[#12263F]">Bạn chưa lưu việc làm nào</h2>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
          Nhấn biểu tượng lưu trên các tin tuyển dụng phù hợp để so sánh và ứng tuyển thuận tiện hơn bất cứ lúc nào.
        </p>
        <Link
          href="/jobs"
          className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#0284C7] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#0369A1]"
        >
          Khám phá việc làm
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </section>
    );
  }

  return (
    <div className="space-y-4">
      {/* Toolbar: Total Count + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white px-4 py-3 shadow-xs">
        <div className="flex items-center gap-2 text-sm">
          <span className="font-extrabold text-[#12263F]">{totalElements}</span>
          <span className="text-slate-500">việc làm đang mở đã lưu</span>
        </div>
        <div className="relative w-full sm:w-72">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Lọc theo vị trí, công ty, địa điểm…"
            aria-label="Tìm trong danh sách việc đã lưu"
            className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-3 text-xs font-medium text-slate-900 outline-none transition-[border-color,background-color] focus:border-[#329DD2] focus:bg-white"
          />
        </div>
      </div>

      {/* List */}
      {filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm font-semibold text-slate-700">Không tìm thấy tin đã lưu khớp với &ldquo;{search}&rdquo;</p>
          <button
            type="button"
            onClick={() => setSearch("")}
            className="mt-3 text-xs font-bold text-[#329DD2] hover:underline cursor-pointer"
          >
            Xóa bộ lọc tìm kiếm
          </button>
        </div>
      ) : (
        <ul className="space-y-3">
          {filteredItems.map((job) => {
            const busy = removingIds.has(job.id);
            return (
              <li
                key={job.id}
                className={`tvn-fade-up flex flex-col gap-4 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs transition-[border-color,box-shadow,opacity,transform] duration-150 hover:border-sky-200 hover:shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-5 ${
                  busy ? "opacity-50 scale-[0.99]" : ""
                }`}
              >
                <div className="flex min-w-0 items-start gap-3.5">
                  <div
                    className={`flex size-12 shrink-0 items-center justify-center rounded-xl border text-sm font-extrabold ${getMonogramTone(job.companyName)}`}
                    aria-hidden="true"
                  >
                    {getCompanyMonogram(job.companyName)}
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base font-extrabold leading-snug text-[#12263F] [overflow-wrap:anywhere]">
                      <Link href={`/jobs/${job.slug}`} className="hover:text-[#329DD2] transition-colors">
                        {job.title}
                      </Link>
                    </h2>
                    <p className="mt-0.5 text-sm font-semibold text-slate-600 [overflow-wrap:anywhere]">
                      {job.companyName}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                      {job.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin size={13} className="text-slate-400" aria-hidden="true" />
                          {job.location}
                        </span>
                      )}
                      {job.savedAt && (
                        <span className="inline-flex items-center gap-1">
                          <Clock size={13} className="text-slate-400" aria-hidden="true" />
                          Đã lưu {formatDate(job.savedAt)}
                        </span>
                      )}
                      {job.riskLevel && (
                        <JobRiskBadge level={job.riskLevel} signals={job.riskSignals} compact />
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-nowrap">
                  <Link
                    href={`/ai-studio?tool=match&jobId=${job.id}`}
                    title="So khớp CV với tin tuyển dụng này"
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50/70 px-3.5 py-2 text-xs font-bold text-indigo-700 transition-colors hover:bg-indigo-100"
                  >
                    <Sparkles size={13} aria-hidden="true" />
                    So khớp AI
                  </Link>
                  <Link
                    href={`/jobs/${job.slug}/apply`}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#329DD2] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#2388BC]"
                  >
                    <Send size={13} aria-hidden="true" />
                    Ứng tuyển
                  </Link>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleUnsave(job)}
                    aria-label={`Bỏ lưu ${job.title}`}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-50 cursor-pointer"
                  >
                    <BookmarkX size={14} aria-hidden="true" />
                    Bỏ lưu
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Server Pagination */}
      {totalPages > 1 && (
        <nav
          aria-label="Phân trang việc làm đã lưu"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white px-4 py-3 text-xs text-slate-600"
        >
          <span>
            Trang <strong className="text-[#12263F]">{page + 1}</strong> / {totalPages} ({totalElements} việc làm)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={loading || page === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="min-h-[36px] rounded-full border border-slate-200 px-3.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45 cursor-pointer"
            >
              Trang trước
            </button>
            <button
              type="button"
              disabled={loading || page + 1 >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="min-h-[36px] rounded-full border border-slate-200 px-3.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45 cursor-pointer"
            >
              Trang sau
            </button>
          </div>
        </nav>
      )}
    </div>
  );
}

function SavedJobsSkeleton() {
  return (
    <div className="space-y-3" role="status" aria-label="Đang tải việc làm đã lưu">
      {[1, 2, 3].map((idx) => (
        <div key={idx} className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-3.5">
            <div className="size-12 animate-pulse rounded-xl bg-slate-100" />
            <div className="space-y-2">
              <div className="h-4 w-56 animate-pulse rounded bg-slate-200" />
              <div className="h-3.5 w-36 animate-pulse rounded bg-slate-100" />
            </div>
          </div>
          <div className="h-9 w-24 animate-pulse rounded-full bg-slate-100" />
        </div>
      ))}
    </div>
  );
}
