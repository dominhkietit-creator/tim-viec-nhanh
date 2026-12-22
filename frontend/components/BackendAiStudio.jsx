"use client";

import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useEffect, useState } from "react";
import { apiRequest, listPublishedJobs } from "@/lib/apiClient";
import { useStore } from "@/lib/store";
import { BriefcaseBusiness, FileText, MessagesSquare, Sparkles } from "lucide-react";
import CandidatePage, { CandidateState } from "./CandidatePage";
import LiveInterview from "./LiveInterview";

const button = "st-primary";
const input = "st-input";
const panel = "st-card st-ai-panel";

function Coaching({ result }) {
  if (!result) return null;
  return (
    <div className="space-y-2">
      <p>{result.feedback}</p>
      <ul className="list-disc space-y-1 pl-5">{result.suggestions?.map((tip, index) => <li key={index}>{tip}</li>)}</ul>
      {result.suggestedAnswer && <p>{result.suggestedAnswer}</p>}
    </div>
  );
}

function AiAllowance({ allowance, failed, refresh }) {
  const reset = (value) => new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date(value));
  return <section className="st-card grid gap-3 p-4" aria-label="Gói và số lượt AI">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-semibold">Hạn mức AI của bạn</h2>
        {allowance && <span className={`rounded-full px-3 py-1 text-sm font-semibold ${allowance.paid ? "bg-emerald-900 text-white" : "bg-slate-100 text-slate-800"}`}>
          {allowance.paid ? `Trả phí · ${allowance.planName || "Gói đang dùng"}` : "Free · Miễn phí"}
        </span>}
      </div>
      <Link href="/pricing" className="portal-text-link">{allowance?.paid ? "Xem các gói" : "So sánh gói"}</Link>
    </div>
    {allowance && <dl className="grid gap-3 sm:grid-cols-2" aria-live="polite">
      {[[allowance.requests, "Xử lý AI trong ngày"], [allowance.interviews, "Phỏng vấn AI trong tháng"]].map(([quota, label]) =>
        <div key={label} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <dt className="text-sm font-medium">{label}</dt>
          <dd><strong className="text-xl tabular-nums">{quota.remaining}/{quota.limit}</strong> lượt còn lại</dd>
          <dd className="text-sm text-slate-600">Làm mới lúc {reset(quota.resetsAt)} (giờ Việt Nam)</dd>
        </div>)}
    </dl>}
    {!allowance && !failed && <p role="status">Đang tải hạn mức…</p>}
    {failed && <div role="status" className="flex flex-wrap items-center gap-2">
      <p>{allowance ? "Chưa cập nhật được số lượt mới nhất." : "Chưa thể tải hạn mức AI."}</p>
      <button className="portal-text-link" type="button" onClick={refresh}>Thử lại</button>
    </div>}
  </section>;
}

export default function BackendAiStudio() {
  const params = useSearchParams();
  const tool = params.get("tool") || params.get("tab");
  const selectedJob = params.get("job") || "";
  const selectedCv = params.get("cv") || "";
  const ready = useStore((state) => state.ready);
  const session = useStore((state) => state.session);
  const candidate = session?.role === "CANDIDATE";
  return <CandidatePage title="Trợ lý AI" current="/ai-studio" description="Góp ý CV, đối chiếu việc làm và luyện phỏng vấn." navigation={candidate}>
    <div className="st-root career-ai-content">
    {!ready ? <p role="status">Đang tải phiên đăng nhập…</p> :
      !session ? <CandidateState icon={Sparkles} title="Chuẩn bị ứng tuyển cùng AI" href={`/login?next=${encodeURIComponent("/ai-studio" + (params.size ? "?" + params : ""))}`} action="Đăng nhập để tiếp tục" /> :
      candidate ? <CandidateAi key={`${session.id}:${selectedCv}:${selectedJob}:${tool}`} session={session} selectedJob={selectedJob} selectedCv={selectedCv} tool={tool} /> :
      <p>Trợ lý AI dành cho tài khoản ứng viên.</p>}
    </div>
  </CandidatePage>;
}

function CandidateAi({ session, selectedJob, selectedCv, tool }) {
  const { accessToken } = session;
  const [workspace, setWorkspace] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [cvId, setCvId] = useState("");
  const [jobId, setJobId] = useState("");
  const [analysis, setAnalysis] = useState(null);
  const [matches, setMatches] = useState(null);
  const [allowance, setAllowance] = useState(null);
  const [allowanceFailed, setAllowanceFailed] = useState(false);
  const [allowanceRevision, setAllowanceRevision] = useState(0);
  const [interviewType, setInterviewType] = useState("Kết hợp");
  const [difficulty, setDifficulty] = useState("Thực tập");
  const [tab, setTab] = useState(["interview", "match"].includes(tool) ? tool : "cv");
  const currentJob = workspace?.jobs.find((job) => String(job.id) === jobId);

  useEffect(() => {
    let active = true;
    const session = { accessToken };
    Promise.all([
      apiRequest("/api/candidates/me", { session }),
      apiRequest("/api/cvs?size=50", { session }),
      listPublishedJobs(),
    ]).then(([profile, cvs, jobs]) => {
      if (!active) return;
      setWorkspace({ consent: profile.consentCvAnalysis, cvs: cvs.content, jobs });
      setCvId(cvs.content.some((cv) => String(cv.id) === selectedCv) ? selectedCv : String(cvs.content[0]?.id ?? ""));
      setJobId(jobs.some((job) => String(job.id) === selectedJob) ? selectedJob : String(jobs[0]?.id ?? ""));
    }).catch((error) => { if (active) setError(error.message); });
    return () => { active = false; };
  }, [accessToken, selectedCv, selectedJob]);
  useEffect(() => {
    const abort = new AbortController();
    apiRequest("/api/ai/usage/allowance", { session: { accessToken }, signal: abort.signal })
      .then((data) => {
        if (abort.signal.aborted) return;
        setAllowance(data);
        setAllowanceFailed(false);
      })
      .catch(() => { if (!abort.signal.aborted) setAllowanceFailed(true); });
    return () => abort.abort();
  }, [accessToken, allowanceRevision]);

  const refreshAllowance = () => setAllowanceRevision((current) => current + 1);
  const call = (path, options) => apiRequest(path, { session, ...options });
  async function run(action) {
    setError("");
    setBusy(true);
    try {
      await action();
      return true;
    } catch (error) {
      setError(error.message);
      return false;
    } finally {
      setBusy(false);
      refreshAllowance();
    }
  }

  async function changeConsent(consent) {
    await call("/api/candidates/me/consents", { method: "PATCH", body: { consentCvAnalysis: consent } });
    setWorkspace((current) => ({ ...current, consent }));
    setAnalysis(null);
    setMatches(null);
  }

  return (
    <>
      <section className="st-card st-context">
        <span className="st-company-icon"><BriefcaseBusiness size={22} /></span>
        <div><p>Chuẩn bị theo vị trí</p><h2>{currentJob ? [currentJob.title, currentJob.companyName].filter(Boolean).join(" — ") : "Chọn việc làm"}</h2></div>
        {workspace && <label className="st-ai-job">Tin tuyển dụng
          <select className={input} value={jobId} onChange={(event) => { setJobId(event.target.value); setMatches(null); }}>
            {!workspace.jobs.length && <option value="">Chưa có tin tuyển dụng</option>}
            {workspace.jobs.map((job) => <option key={job.id} value={job.id}>{job.title}</option>)}
          </select>
        </label>}
      </section>
      <AiAllowance allowance={allowance} failed={allowanceFailed} refresh={refreshAllowance} />
      {workspace && <nav className="st-tabs" aria-label="Công cụ AI">
        <button type="button" aria-pressed={tab === "cv"} onClick={() => setTab("cv")}><FileText size={18} /> Góp ý CV</button>
        <button type="button" aria-pressed={tab === "match"} onClick={() => setTab("match")}><BriefcaseBusiness size={18} /> Đối chiếu việc làm</button>
        <button type="button" aria-pressed={tab === "interview"} onClick={() => setTab("interview")}><MessagesSquare size={18} /> Luyện phỏng vấn</button>
      </nav>}
      {error && <p role="alert" className="rounded-lg border border-brand-red p-3">{error}</p>}
      {!workspace && !error && <p>Đang tải hồ sơ…</p>}
      {workspace && <fieldset disabled={busy} className="st-ai-grid" aria-label="Công cụ chuẩn bị ứng tuyển">
        <section id="analysis" className={panel} hidden={tab === "interview" && workspace.consent && Boolean(cvId)}>
          <h2 className="text-lg font-semibold">Cho phép phân tích CV theo tin tuyển dụng</h2>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={workspace.consent} onChange={(event) => {
              const checked = event.target.checked;
              void run(() => changeConsent(checked));
            }} />
            Cho phép AI phân tích CV
          </label>
          <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => {
            event.preventDefault();
            const body = new FormData(event.currentTarget);
            const form = event.currentTarget;
            void run(async () => {
              const cv = await call("/api/cvs/upload", { method: "POST", body });
              setWorkspace((current) => ({ ...current, cvs: [cv, ...current.cvs] }));
              setCvId(String(cv.id));
              setAnalysis(null);
              setMatches(null);
              form.reset();
            });
          }}>
            <label className="grid gap-1">Tên CV<input className={input} name="title" maxLength={200} required /></label>
            <label className="grid gap-1">Tệp PDF<input className={input} type="file" name="file" accept="application/pdf,.pdf" required /></label>
            <button className={button}>Tải CV lên</button>
          </form>
          <label className="grid gap-1">CV đang chọn
            <select className={input} value={cvId} onChange={(event) => {
              setCvId(event.target.value);
              setAnalysis(null);
              setMatches(null);
            }}>
              {!workspace.cvs.length && <option value="">Chưa có CV</option>}
              {workspace.cvs.map((cv) => <option key={cv.id} value={cv.id}>{cv.title}</option>)}
            </select>
          </label>
          <button hidden={tab !== "cv"} type="button" className={button} disabled={!workspace.consent || !cvId} onClick={() => run(async () => {
            setAnalysis(await call(`/api/ai/cvs/${cvId}/analyze`, { method: "POST", idempotencyKey: crypto.randomUUID() }));
          })}>Phân tích CV</button>
          {analysis && <>
            <p className="font-semibold">Kỹ năng nhận diện được {analysis.extraction.skills.map((skill) => skill.name).join(", ") || "Chưa nhận diện được"}</p>
            <Coaching result={analysis.coaching} />
          </>}
        </section>

        <section id="match" className={panel} hidden={tab !== "match"}>
          <h2 className="text-lg font-semibold">Đối chiếu việc làm</h2>

          <div className="flex flex-wrap gap-2">
            <button type="button" className={button} disabled={!workspace.consent || !cvId || !jobId}
              onClick={() => run(async () => setMatches([await call(`/api/ai/cvs/${cvId}/matches/${jobId}`, { method: "POST" })]))}>So khớp CV</button>
            <button type="button" className={button} disabled={!workspace.consent || !cvId || !workspace.jobs.length}
              onClick={() => run(async () => setMatches(await call(`/api/ai/cvs/${cvId}/recommendations`, { method: "POST" })))}>Gợi ý việc làm</button>
          </div>
          {matches?.length === 0 && <p>Chưa tìm thấy việc làm phù hợp.</p>}
          {matches?.map((match) => (
            <div key={match.id} className="st-ai-result">
                            <h3>{match.jobTitle}</h3>
              {match.overallScore != null && <p className="st-score"><strong>{match.overallScore}/100</strong> Điểm phù hợp</p>}
              {!!match.missingSkills?.length && <div className="st-ai-missing">
                <h4>Kỹ năng còn thiếu</h4>
                <ul className="st-chips">{(workspace.jobs.find((job) => job.id === match.jobId)?.skills ?? [])
                  .filter((skill) => match.missingSkills.includes(skill.skillId))
                  .map((skill) => <li key={skill.skillId}>{skill.skillName}</li>)}</ul>
              </div>}
              <p>{match.explanation}</p>
            </div>
          ))}
        </section>

        <section id="interview" className={panel} hidden={tab !== "interview"}>
          <h2 className="text-lg font-semibold">Luyện phỏng vấn</h2>
          {tab === "interview" && <>
            <label className="grid gap-1">CV dùng để luyện phỏng vấn
              <select className={input} value={cvId} onChange={(event) => {
                setCvId(event.target.value);
                setAnalysis(null);
                setMatches(null);
              }}>
                {!workspace.cvs.length && <option value="">Chưa có CV</option>}
                {workspace.cvs.map((cv) => <option key={cv.id} value={cv.id}>{cv.title}</option>)}
              </select>
            </label>
            <div className="flex flex-wrap gap-3">
              <label className="grid gap-1">Loại phỏng vấn
                <select className={input} value={interviewType} onChange={(event) => setInterviewType(event.target.value)}>
                  <option>Kết hợp</option><option>Kỹ thuật</option><option>Hành vi</option>
                </select>
              </label>
              <label className="grid gap-1">Cấp độ
                <select className={input} value={difficulty} onChange={(event) => setDifficulty(event.target.value)}>
                  <option>Thực tập</option><option>Mới tốt nghiệp</option><option>Junior</option>
                </select>
              </label>
            </div>
            <LiveInterview key={JSON.stringify([cvId, jobId, workspace.consent, interviewType, difficulty])}
              accessToken={accessToken} cvId={cvId} job={currentJob} consent={workspace.consent}
              interviewType={interviewType} difficulty={difficulty}
              remaining={allowanceFailed ? null : allowance?.interviews.remaining}
              onUsageChange={refreshAllowance} />
          </>}
        </section>
      </fieldset>}
    </>
  );
}


