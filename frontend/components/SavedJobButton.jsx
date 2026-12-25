"use client";

import { Bookmark } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { apiRequest } from "@/lib/apiClient";
import { toast } from "@/lib/store";

export default function SavedJobButton({ jobId, session, loginHref, iconOnly = false }) {
  if (!session) {
    return (
      <Link
        className={
          iconOnly
            ? "inline-flex size-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition-transform duration-150 hover:border-primary-300 hover:bg-primary-50/50 hover:text-primary-700 active:scale-90"
            : "tvn-secondary"
        }
        aria-label="Đăng nhập để lưu việc"
        title="Đăng nhập để lưu việc"
        href={loginHref}
      >
        {iconOnly ? <Bookmark size={17} aria-hidden="true" /> : "Đăng nhập để lưu việc"}
      </Link>
    );
  }
  return <AccountButton key={`${session.id}:${jobId}`} jobId={jobId} accessToken={session.accessToken} iconOnly={iconOnly} />;
}

function AccountButton({ jobId, accessToken, iconOnly }) {
  const path = `/api/saved-jobs/${jobId}`;
  const [saved, setSaved] = useState(null);
  const [busy, setBusy] = useState(false);
  const [popping, setPopping] = useState(false);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let active = true;
    apiRequest(path, { session: { accessToken } })
      .then((result) => {
        if (active) setSaved(Boolean(result));
      })
      .catch((failure) => {
        if (active) setError(failure.message);
      });
    return () => {
      active = false;
    };
  }, [accessToken, path, revision]);

  async function toggle() {
    if (busy || saved === null) return;
    const prevSaved = saved;
    const nextSaved = !prevSaved;
    setBusy(true);
    setError("");
    setSaved(nextSaved);
    if (nextSaved) {
      setPopping(true);
      window.setTimeout(() => setPopping(false), 220);
    }
    try {
      await apiRequest(path, { session: { accessToken }, method: prevSaved ? "DELETE" : "PUT" });
      toast(nextSaved ? "Đã lưu tin tuyển dụng." : "Đã bỏ lưu tin tuyển dụng.", nextSaved ? "success" : "info");
    } catch (failure) {
      setSaved(prevSaved);
      setError(failure.message || "Không thể cập nhật trạng thái lưu.");
      toast(failure.message || "Không thể cập nhật trạng thái lưu.", "danger");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-1">
      <button
        type="button"
        className={
          iconOnly
            ? `inline-flex size-9 items-center justify-center rounded-lg border transition-[border-color,background-color,color,transform] duration-150 active:scale-90 disabled:opacity-50 cursor-pointer ${
                saved
                  ? "border-primary-300 bg-primary-50 text-primary-700"
                  : "border-slate-200 bg-white text-slate-500 hover:border-primary-300 hover:bg-primary-50/50 hover:text-primary-700"
              }`
            : "tvn-secondary transition-transform duration-150 active:scale-[0.98]"
        }
        aria-label={saved ? "Bỏ lưu việc làm" : "Lưu việc làm"}
        title={saved ? "Bỏ lưu" : "Lưu việc làm"}
        aria-pressed={saved === true}
        disabled={busy || saved === null}
        onClick={toggle}
      >
        {iconOnly ? (
          <Bookmark
            size={17}
            fill={saved ? "currentColor" : "none"}
            className={popping ? "scale-125 transition-transform duration-150 motion-reduce:scale-100" : "transition-transform duration-150"}
            aria-hidden="true"
          />
        ) : saved === null ? (
          error ? "Chưa xác định" : "Đang tải…"
        ) : saved ? (
          "Đã lưu"
        ) : (
          "Lưu việc"
        )}
      </button>
      {!iconOnly && error && (
        <p role="alert" className="text-xs text-red-700">
          {error}{" "}
          {saved === null && (
            <button
              type="button"
              className="underline"
              onClick={() => {
                setError("");
                setRevision((value) => value + 1);
              }}
            >
              Thử lại
            </button>
          )}
        </p>
      )}
    </div>
  );
}
