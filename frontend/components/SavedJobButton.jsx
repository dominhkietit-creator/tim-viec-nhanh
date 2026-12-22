"use client";

import { Bookmark } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { apiRequest } from "@/lib/apiClient";

export default function SavedJobButton({ jobId, session, loginHref, iconOnly = false }) {
  if (!session) return <Link className={iconOnly ? "st-bookmark" : "tvn-secondary"} aria-label="Đăng nhập để lưu việc" href={loginHref}>{iconOnly ? <Bookmark size={19} /> : "Đăng nhập để lưu việc"}</Link>;
  return <AccountButton key={`${session.id}:${jobId}`} jobId={jobId} accessToken={session.accessToken} iconOnly={iconOnly} />;
}

function AccountButton({ jobId, accessToken, iconOnly }) {
  const path = `/api/saved-jobs/${jobId}`;
  const [saved, setSaved] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let active = true;
    apiRequest(path, { session: { accessToken } })
      .then((result) => { if (active) setSaved(result); })
      .catch((failure) => { if (active) setError(failure.message); });
    return () => { active = false; };
  }, [accessToken, path, revision]);

  async function toggle() {
    setBusy(true);
    setError("");
    try {
      await apiRequest(path, { session: { accessToken }, method: saved ? "DELETE" : "PUT" });
      setSaved(!saved);
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }

  return <div className="grid gap-1">
    <button type="button" className={iconOnly ? "st-bookmark" : "tvn-secondary"} aria-label={saved ? "Bỏ lưu" : "Lưu việc"} aria-pressed={saved === true} disabled={busy || saved === null} onClick={toggle}>
      {iconOnly ? <Bookmark size={19} fill={saved ? "currentColor" : "none"} /> : saved === null ? (error ? "Chưa xác định đã lưu" : "Đang tải…") : saved ? "Bỏ lưu" : "Lưu việc"}
    </button>
    {error && <p role="alert" className="text-sm text-red-700">{error}{" "}
      {saved === null && <button type="button" className="underline" onClick={() => {
        setError("");
        setRevision((value) => value + 1);
      }}>Thử lại</button>}
    </p>}
  </div>;
}

