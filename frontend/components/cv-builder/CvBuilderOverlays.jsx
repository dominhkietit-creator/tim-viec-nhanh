"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  Clock,
  Eye,
  History,
  Loader2,
  RotateCcw,
  UserRoundCheck,
  X,
} from "lucide-react";
import { apiRequest } from "@/lib/apiClient";
import {
  applyProfileFieldsToCv,
  computeProfileCvDiff,
  normalizeCvDocument,
} from "@/lib/cv-builder-v2";
import { formatDateTime } from "@/lib/format";
import { toast } from "@/lib/store";
import CvTemplateRenderer from "./CvTemplateRenderer";

export function CvVersionHistoryDrawer({
  open,
  onClose,
  cvId,
  currentVersion,
  hasUnsavedChanges,
  session,
  templateKey,
  onRestored,
}) {
  const [versions, setVersions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [previewDoc, setPreviewDoc] = useState(null);
  const [previewVer, setPreviewVer] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [restoreTarget, setRestoreTarget] = useState(null);
  const [restoring, setRestoring] = useState(false);

  useEffect(() => {
    if (!open || !cvId || !session?.accessToken) return undefined;
    const controller = new AbortController();
    Promise.resolve()
      .then(() => {
        if (!controller.signal.aborted) {
          setLoading(true);
          setError("");
        }
        return apiRequest(`/api/cvs/${cvId}/versions?page=0&size=20`, {
          session: { accessToken: session.accessToken },
          signal: controller.signal,
        });
      })
      .then((res) => {
        if (controller.signal.aborted) return;
        const list = Array.isArray(res?.content) ? res.content : Array.isArray(res) ? res : [];
        setVersions(list);
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message || "Không thể tải lịch sử phiên bản CV.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [open, cvId, session?.accessToken]);

  if (!open) return null;

  const handlePreviewVersion = async (verNum) => {
    setPreviewLoading(true);
    setPreviewVer(verNum);
    try {
      const detail = await apiRequest(`/api/cvs/${cvId}/versions/${verNum}`, {
        session: { accessToken: session.accessToken },
      });
      setPreviewDoc(normalizeCvDocument(detail, templateKey));
    } catch (err) {
      toast(err.message || "Không tải được bản xem trước phiên bản cũ.", "danger");
      setPreviewVer(null);
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleConfirmRestore = async () => {
    if (!restoreTarget || restoring) return;
    setRestoring(true);
    try {
      const restored = await apiRequest(
        `/api/cvs/${cvId}/versions/${restoreTarget}/restore?expectedVersion=${encodeURIComponent(currentVersion ?? 1)}`,
        {
          session,
          method: "POST",
        }
      );
      toast(`Đã khôi phục phiên bản v${restoreTarget}.`, "success");
      setRestoreTarget(null);
      setPreviewDoc(null);
      onRestored(restored);
      onClose();
    } catch (err) {
      toast(err.message || "Không thể khôi phục phiên bản này.", "danger");
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div
      className="cv-no-print fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-[1.5px]"
      role="dialog"
      aria-modal="true"
      aria-label="Lịch sử phiên bản CV"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <History size={18} className="text-[#329DD2]" aria-hidden="true" />
            <div>
              <h2 className="text-base font-extrabold text-[#12263F]">Lịch sử phiên bản CV</h2>
              <p className="text-xs text-slate-500">
                Xem trước hoặc khôi phục phiên bản đã lưu trước đó (không làm mất bản nháp đang mở khi xem trước).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng lịch sử phiên bản"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {!cvId ? (
            <p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
              Hãy bấm <strong>Lưu CV</strong> lần đầu để bắt đầu ghi nhận lịch sử phiên bản trên hệ thống.
            </p>
          ) : loading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-xs text-slate-500">
              <Loader2 size={16} className="animate-spin text-[#329DD2]" aria-hidden="true" />
              Đang tải danh sách phiên bản…
            </div>
          ) : error ? (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs font-semibold text-red-700">
              {error}
            </p>
          ) : versions.length === 0 ? (
            <p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
              Chưa có phiên bản lịch sử nào được ghi nhận.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {versions.map((ver) => {
                const verNum = ver.version ?? ver.versionNumber;
                const isCurrent = Number(verNum) === Number(currentVersion);
                return (
                  <li
                    key={ver.id || verNum}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs ${
                      isCurrent ? "border-sky-200 bg-sky-50/50" : "border-slate-200 bg-white"
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-[#12263F]">Phiên bản v{verNum}</span>
                        {isCurrent && (
                          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                            Hiện tại
                          </span>
                        )}
                      </div>
                      <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-slate-500">
                        <Clock size={11} aria-hidden="true" />
                        {formatDateTime(ver.createdAt || ver.savedAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handlePreviewVersion(verNum)}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-slate-200 bg-white px-3 text-[11px] font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <Eye size={12} aria-hidden="true" />
                        Xem trước
                      </button>
                      {!isCurrent && (
                        <button
                          type="button"
                          onClick={() => setRestoreTarget(verNum)}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-[#329DD2] px-3 text-[11px] font-bold text-white hover:bg-[#2388BC] cursor-pointer"
                        >
                          <RotateCcw size={12} aria-hidden="true" />
                          Khôi phục
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Embedded Preview of selected older version */}
          {(previewLoading || previewDoc) && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-bold text-[#12263F]">Xem trước phiên bản v{previewVer}</span>
                <button
                  type="button"
                  onClick={() => {
                    setPreviewDoc(null);
                    setPreviewVer(null);
                  }}
                  className="text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Đóng xem trước
                </button>
              </div>
              {previewLoading ? (
                <p className="py-8 text-center text-xs text-slate-500">Đang tải bản xem trước…</p>
              ) : (
                <div className="overflow-hidden rounded-lg border border-slate-200 bg-white" style={{ height: "420px" }}>
                  <div className="origin-top-left" style={{ width: "794px", transform: "scale(0.56)" }}>
                    <CvTemplateRenderer doc={previewDoc} />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Restore Confirmation Modal */}
      {restoreTarget !== null && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={(e) => {
            e.stopPropagation();
            if (!restoring) setRestoreTarget(null);
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <AlertTriangle size={20} aria-hidden="true" />
              </span>
              <div>
                <h3 className="text-base font-extrabold text-[#12263F]">Khôi phục phiên bản v{restoreTarget}?</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Nội dung CV sẽ được khôi phục về trạng thái của phiên bản v{restoreTarget} trên máy chủ.
                  {hasUnsavedChanges && (
                    <strong className="mt-1 block text-amber-800">
                      Lưu ý: Bạn đang có thay đổi chưa lưu trong trình chỉnh sửa — hãy lưu trước nếu không muốn mất.
                    </strong>
                  )}
                </p>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={restoring}
                onClick={() => setRestoreTarget(null)}
                className="min-h-[38px] rounded-full border border-slate-200 px-4 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={restoring}
                onClick={handleConfirmRestore}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#329DD2] px-4 text-xs font-bold text-white hover:bg-[#2388BC] disabled:opacity-60 cursor-pointer"
              >
                {restoring && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
                Xác nhận khôi phục
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function CvProfileImportModal({ open, onClose, doc, session, onApply }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [account, setAccount] = useState(null);
  const [candidate, setCandidate] = useState(null);
  const [profileV2, setProfileV2] = useState(null);
  const [selected, setSelected] = useState(() => new Set());
  const [onlyChanges, setOnlyChanges] = useState(true);

  useEffect(() => {
    if (!open || !session?.accessToken) return undefined;
    const controller = new AbortController();
    Promise.resolve()
      .then(() => {
        if (!controller.signal.aborted) {
          setLoading(true);
          setError("");
          setOnlyChanges(true);
        }
        return Promise.all([
          apiRequest("/api/users/me", { session: { accessToken: session.accessToken }, signal: controller.signal }),
          apiRequest("/api/candidates/me", { session: { accessToken: session.accessToken }, signal: controller.signal }),
          apiRequest("/api/candidates/me/profile-v2", { session: { accessToken: session.accessToken }, signal: controller.signal }).catch(() => null),
        ]);
      })
      .then(([acc, cand, v2]) => {
        if (controller.signal.aborted) return;
        setAccount(acc);
        setCandidate(cand);
        setProfileV2(v2);
        const diffs = computeProfileCvDiff(doc, acc, cand, v2);
        // Pre-select ONLY "new" fields/records by default (never silently overwrite existing custom CV content)
        setSelected(new Set(diffs.filter((d) => d.status === "new").map((d) => d.key)));
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message || "Không thể đọc dữ liệu hồ sơ cá nhân.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, session?.accessToken]);

  if (!open) return null;

  const entries = account || candidate || profileV2 ? computeProfileCvDiff(doc, account, candidate, profileV2) : [];
  const newKeys = entries.filter((e) => e.status === "new").map((e) => e.key);
  const matchedCount = entries.filter((e) => e.status === "same").length;
  const visibleEntries = onlyChanges ? entries.filter((e) => e.status !== "same") : entries;

  // Group visible entries by sectionLabel while preserving order
  const groupedEntries = [];
  const groupMap = new Map();
  for (const entry of visibleEntries) {
    const grp = entry.sectionLabel || "Khác";
    if (!groupMap.has(grp)) {
      const bucket = { label: grp, items: [] };
      groupMap.set(grp, bucket);
      groupedEntries.push(bucket);
    }
    groupMap.get(grp).items.push(entry);
  }

  let selectedNewCount = 0;
  let selectedUpdateCount = 0;
  for (const e of entries) {
    if (!selected.has(e.key)) continue;
    if (e.status === "new") selectedNewCount += 1;
    else selectedUpdateCount += 1;
  }

  const toggleKey = (key) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleApply = () => {
    const updated = applyProfileFieldsToCv(doc, account, candidate, Array.from(selected), profileV2);
    onApply(updated, selected.size);
    onClose();
  };

  return (
    <div
      className="cv-no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[1.5px]"
      role="dialog"
      aria-modal="true"
      aria-label="Nhập hoặc cập nhật dữ liệu từ hồ sơ cá nhân"
      onClick={onClose}
    >
      <div
        className="flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <UserRoundCheck size={19} className="text-[#329DD2]" aria-hidden="true" />
            <div>
              <h2 className="text-base font-extrabold text-[#12263F]">Cập nhật từ hồ sơ cá nhân</h2>
              <p className="text-xs text-slate-600">
                Chọn từng mục muốn đưa vào CV. Mẫu thiết kế, mục đang ẩn và nội dung đã chỉnh riêng được giữ nguyên.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại nhập từ hồ sơ"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {/* Filter & Quick Selection Bar */}
        {!loading && !error && entries.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setOnlyChanges((v) => !v)}
                className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-full border px-3 font-semibold transition-colors cursor-pointer ${
                  onlyChanges
                    ? "border-[#329DD2] bg-sky-50 text-[#1A73A8]"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {onlyChanges
                  ? `Chỉ xem thay đổi${matchedCount > 0 ? ` (đang ẩn ${matchedCount} mục đã khớp)` : ""}`
                  : `Đang hiện tất cả (${entries.length})`}
              </button>
            </div>
            <div className="flex items-center gap-2">
              {newKeys.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelected(new Set(newKeys))}
                  className="font-bold text-[#1A73A8] hover:underline cursor-pointer"
                >
                  Chọn mục mới ({newKeys.length})
                </button>
              )}
              {selected.size > 0 && (
                <button
                  type="button"
                  onClick={() => setSelected(new Set())}
                  className="font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Bỏ chọn
                </button>
              )}
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {!session?.accessToken ? (
            <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs font-medium text-amber-800">
              Vui lòng đăng nhập tài khoản Ứng viên để nhập dữ liệu từ hồ sơ cá nhân của bạn.
            </p>
          ) : loading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-xs text-slate-500">
              <Loader2 size={16} className="animate-spin text-[#329DD2]" aria-hidden="true" />
              Đang đọc dữ liệu hồ sơ cá nhân…
            </div>
          ) : error ? (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs font-semibold text-red-700">
              {error}
            </p>
          ) : entries.length === 0 ? (
            <p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
              Hồ sơ cá nhân của bạn hiện chưa có dữ liệu bổ sung. Hãy cập nhật thêm thông tin tại trang Hồ sơ của tôi.
            </p>
          ) : groupedEntries.length === 0 ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 text-center text-xs text-emerald-900">
              <p className="font-bold">Tất cả {matchedCount} mục từ hồ sơ đều đã khớp với CV hiện tại.</p>
              <button
                type="button"
                onClick={() => setOnlyChanges(false)}
                className="mt-2 font-bold text-[#1A73A8] hover:underline cursor-pointer"
              >
                Hiện toàn bộ {matchedCount} mục đã khớp
              </button>
            </div>
          ) : (
            groupedEntries.map((group) => (
              <div key={group.label} className="space-y-2">
                <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  {group.label} ({group.items.length})
                </h3>
                <div className="space-y-2">
                  {group.items.map((entry) => {
                    const checked = selected.has(entry.key);
                    const badge =
                      entry.status === "new"
                        ? { label: "Mới có thể thêm", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" }
                        : entry.status === "different"
                          ? { label: "Khác biệt", cls: "bg-amber-50 text-amber-800 border-amber-200" }
                          : { label: "Đã khớp", cls: "bg-slate-100 text-slate-600 border-slate-200" };
                    return (
                      <label
                        key={entry.key}
                        className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-xs transition-colors ${
                          checked ? "border-[#329DD2] bg-sky-50/40" : "border-slate-200 bg-white hover:bg-slate-50/60"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleKey(entry.key)}
                          className="mt-0.5 size-4 accent-[#329DD2]"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-extrabold text-[#12263F]">{entry.label}</span>
                            <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${badge.cls}`}>
                              {badge.label}
                            </span>
                          </div>
                          <p className="text-slate-700 [overflow-wrap:anywhere]">
                            <strong className="text-[#1A73A8]">Hồ sơ:</strong> {entry.profileValue}
                          </p>
                          {entry.status === "different" && entry.currentValue && (
                            <p className="text-slate-500 [overflow-wrap:anywhere]">
                              <strong>Đang có trong CV:</strong> {entry.currentValue}
                            </p>
                          )}
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-5 py-3.5">
          <span className="text-xs text-slate-600">
            {selected.size === 0 ? (
              "Chưa chọn mục nào"
            ) : (
              <>
                Sẽ thêm <strong className="text-emerald-700">{selectedNewCount}</strong> mục mới
                {selectedUpdateCount > 0 && (
                  <>
                    {" "}· cập nhật <strong className="text-amber-700">{selectedUpdateCount}</strong> mục
                  </>
                )}
              </>
            )}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] rounded-full border border-slate-200 px-4 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={selected.size === 0}
              onClick={handleApply}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#329DD2] px-5 text-xs font-bold text-white hover:bg-[#2388BC] disabled:opacity-45 cursor-pointer"
            >
              <Check size={14} aria-hidden="true" />
              Áp dụng ({selected.size})
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
