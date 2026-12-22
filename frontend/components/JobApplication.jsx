"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CheckCircle2, FileText, Upload } from "lucide-react";
import { apiRequest } from "@/lib/apiClient";
import { applyJob, useStore } from "@/lib/store";

export default function JobApplication({ job }) {
  const ready = useStore((state) => state.ready);
  const session = useStore((state) => state.session);
  const applied = useStore((state) => state.applications.some((item) => item.jobId === job.id && item.status !== "WITHDRAWN"));
  if (!ready) return <p role="status">Đang tải phiên đăng nhập…</p>;
  if (!session) return <section className="st-card st-notice">
    <h2>Đăng nhập để hoàn tất nộp hồ sơ</h2>
    <Link className="st-primary" href={`/login?next=${encodeURIComponent(`/jobs/${job.slug}/apply`)}`}>Đăng nhập</Link>
  </section>;
  if (session.role !== "CANDIDATE") return <p className="st-card">Tài khoản ứng viên có thể nộp hồ sơ cho tin này.</p>;
  return <ApplicationForm key={`${session.id}:${job.id}`} job={job} session={session} applied={applied} />;
}

function ApplicationForm({ job, session, applied }) {
  const { id, accessToken } = session;
  const [cvs, setCvs] = useState(null);
  const [cvId, setCvId] = useState("");
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  useEffect(() => {
    let active = true;
    apiRequest("/api/cvs?size=50", { session: { accessToken } })
      .then((page) => { if (active) setCvs(page.content); })
      .catch((failure) => { if (active) setError(failure.message); });
    return () => { active = false; };
  }, [accessToken]);

  async function submit(event) {
    event.preventDefault();
    if (pending) return;
    if (!cvId && !file) return setError("Hãy chọn hoặc tải lên một CV.");
    const letter = new FormData(event.currentTarget).get("letter");
    setPending(true);
    setError("");
    try {
      let selected = cvId;
      if (file) {
        const body = new FormData();
        body.set("title", file.name.slice(0, 200));
        body.set("file", file);
        const uploaded = await apiRequest("/api/cvs/upload", { method: "POST", body, session });
        selected = String(uploaded.id);
        setCvId(selected);
        setCvs((current) => [uploaded, ...(current || [])]);
        setFile(null);
      }
      const response = await applyJob(id, job.id, Number(selected), letter);
      if (!response?.ok) throw new Error(response?.error || "Không thể gửi hồ sơ.");
      setSent(true);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setPending(false);
    }
  }

  if (sent || applied) return <section className="st-card st-success">
    <CheckCircle2 size={38} aria-hidden="true" />
    <h2>{sent ? "Đã gửi hồ sơ thành công" : "Bạn đã ứng tuyển tin này"}</h2>
    <Link href="/my-jobs" className="st-primary">Xem hồ sơ đã nộp</Link>
  </section>;

  return <form className="st-card st-application" onSubmit={submit}>
    <fieldset disabled={pending}>
      <legend>Chọn hoặc tải lên CV</legend>
      <div className="st-cv-options">
        <label><FileText size={22} /> Dùng CV có sẵn
          <select value={cvId} onChange={(event) => { setCvId(event.target.value); setFile(null); }}>
            <option value="">{cvs ? "Chọn CV" : "Danh sách CV chưa sẵn sàng"}</option>
            {cvs?.map((cv) => <option key={cv.id} value={cv.id}>{cv.title}</option>)}
          </select>
        </label>
        <label><Upload size={22} /> Tải CV PDF
          <input key={file ? "selected" : "empty"} type="file" accept=".pdf,application/pdf"
            onChange={(event) => {
              const selected = event.target.files?.[0];
              if (!selected) return;
              if (!/\.pdf$/i.test(selected.name)) { setError("Vui lòng chọn tệp PDF."); return; }
              setError(""); setFile(selected); setCvId("");
            }} />
        </label>
        <Link href="/cv-templates"><FileText size={22} /> Tạo CV từ mẫu</Link>
      </div>
      {file && <div className="st-file-row"><FileText size={18} /><span>{file.name}</span><button type="button" onClick={() => setFile(null)}>Bỏ tệp</button></div>}
      <label>Lời giới thiệu <span>(không bắt buộc)</span><textarea name="letter" rows={4} maxLength={5000} /></label>
      {error && <p className="st-form-error" role="alert">{error}</p>}
      <div className="st-submit"><button className="st-primary">{pending ? "Đang gửi…" : "Gửi hồ sơ ứng tuyển"}</button></div>
    </fieldset>
  </form>;
}
