"use client";

import Link from "next/link";
import { Bookmark } from "lucide-react";
import { useEffect, useState } from "react";
import { apiRequest } from "@/lib/apiClient";
import { useStore } from "@/lib/store";
import CandidatePage, { CandidateState } from "./CandidatePage";

export default function SavedJobs() {
  const ready = useStore((s) => s.ready);
  const session = useStore((s) => s.session);
  const loginHref = "/login?next=/saved";
  return <CandidatePage title="Việc đã lưu" current="/saved" navigation={session?.role === "CANDIDATE"}>
    {!ready ? <p role="status">Đang tải phiên…</p> : !session ? <CandidateState icon={Bookmark} title="Xem lại công việc bạn quan tâm" detail="Đăng nhập để mở danh sách việc làm đã lưu." href={loginHref} action="Đăng nhập" /> :
      <SavedList key={session.id} accessToken={session.accessToken} />}
  </CandidatePage>;
}

function SavedList({ accessToken }) {
  const [page, setPage] = useState(0);
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    apiRequest(`/api/saved-jobs?page=${page}`, { session: { accessToken } })
      .then((result) => { if (active) setData(result); })
      .catch((failure) => { if (active) setError(failure.message); });
    return () => { active = false; };
  }, [accessToken, page, revision]);

  async function remove(id) {
    setBusy(true);
    setError("");
    try {
      await apiRequest(`/api/saved-jobs/${id}`, { session: { accessToken }, method: "DELETE" });
      setData(null);
      if (data.content.length === 1 && page > 0) setPage(page - 1);
      else setRevision((value) => value + 1);
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }

  function go(target) {
    setData(null);
    setError("");
    setPage(target);
  }

  return <>
    {error && <p role="alert" className="text-red-700">{error}</p>}
    {!data && !error && <p role="status">Đang tải việc đã lưu…</p>}
    {data?.content.length === 0 && <CandidateState icon={Bookmark} title="Chưa có việc làm đã lưu" detail="Dùng biểu tượng đánh dấu trên tin tuyển dụng để xem lại tại đây." href="/jobs" action="Tìm việc làm" />}
    {!!data?.content.length && <ul className="candidate-panel candidate-records">
    {data.content.map((job) => <li key={job.id} className="candidate-record">
      <div><h2><Link href={`/jobs/${job.slug}`}>{job.title}</Link></h2><div className="candidate-meta"><span>{job.companyName}</span><span>{job.location}</span></div></div>
      <button type="button" className="tvn-secondary" disabled={busy} onClick={() => remove(job.id)}>Bỏ lưu</button>
    </li>)}
    </ul>}
    {data?.totalPages > 1 && <nav aria-label="Phân trang việc đã lưu" className="flex items-center gap-3">
      <button className="tvn-secondary" disabled={busy || page === 0} onClick={() => go(page - 1)}>Trang trước</button>
      <span>Trang {page + 1} / {data.totalPages}</span>
      <button className="tvn-secondary" disabled={busy || page + 1 >= data.totalPages} onClick={() => go(page + 1)}>Trang sau</button>
    </nav>}
  </>;
}
