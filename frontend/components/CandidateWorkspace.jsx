"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { BriefcaseBusiness, ChevronDown, FileText, ShieldCheck, Upload } from "lucide-react";
import { apiRequest } from "@/lib/apiClient";
import { useStore } from "@/lib/store";
import { APP_STATUS } from "@/lib/format";
import CandidatePage, { CandidateState } from "./CandidatePage";

export default function CandidateWorkspace() {
  const params = useSearchParams();
  const templateId = params.get("template");
  const section = params.get("section");
  const session = useStore((s) => s.session);
  const ready = useStore((s) => s.ready);
  const isCandidate = session?.role === "CANDIDATE";
  return <CandidatePage title="Hồ sơ và đơn ứng tuyển" current="/my-jobs" name={isCandidate ? session.fullName : undefined} navigation={isCandidate}>
      {!ready && <p className="candidate-feedback" role="status">Đang tải phiên…</p>}
      {ready && !session && <CandidateState icon={FileText} title="Quản lý CV và đơn ứng tuyển" detail="Đăng nhập để tạo CV, tải hồ sơ lên và theo dõi các đơn đã gửi." href={"/login?next=" + encodeURIComponent("/my-jobs" + (params.size ? "?" + params : ""))} action="Đăng nhập" />}
      {ready && session && session.role !== "CANDIDATE" && <p className="candidate-feedback">Trang hồ sơ dành cho ứng viên.</p>}
      {ready && session?.role === "CANDIDATE" && <Workspace key={session.id + ":" + templateId} session={session} templateId={templateId} section={section} />}
  </CandidatePage>;
}

function Workspace({ session, templateId, section }) {
  const { accessToken } = session;
  const [data, setData] = useState(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const loaded = Boolean(data);
  useEffect(() => {
    if (loaded && ["cv", "applications"].includes(section)) document.getElementById(section)?.scrollIntoView();
  }, [loaded, section]);

  async function load(token) {
    const options = { session: { accessToken: token } };
    const [cvs, applications, profile, templates, skills] = await Promise.all([
      apiRequest("/api/cvs?size=50", options),
      apiRequest("/api/candidates/me/applications?size=50", options),
      apiRequest("/api/candidates/me", options),
      apiRequest("/api/cv-templates", options),
      apiRequest("/api/skills"),
    ]);
    return { cvs: cvs.content, applications: applications.content, profile, templates, skills };
  }

  useEffect(() => {
    let active = true;
    load(accessToken).then((value) => { if (active) setData(value); })
      .catch((failure) => { if (active) setError(failure.message); });
    return () => { active = false; };
  }, [accessToken]);

  async function save(path, method, body, message) {
    setBusy(true);
    setNotice("");
    setError("");
    try {
      await apiRequest(path, { session, method, body });
      setData(await load(accessToken));
      setNotice(message);
      return true;
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }

  async function download(cv) {
    try {
      setError("");
      const response = await fetch(`/api/cvs/${cv.id}/pdf`, { headers: { Authorization: `Bearer ${accessToken}` } });
      if (!response.ok) throw new Error("Không tải được CV.");
      const url = URL.createObjectURL(await response.blob());
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${cv.title}.pdf`;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (failure) { setError(failure.message); }
  }

  return <>
    {error && <p role="alert" className="candidate-feedback candidate-error">{error}</p>}
    {notice && <p role="status" className="candidate-feedback">{notice}</p>}
    {!data && !error && <p className="candidate-feedback" role="status">Đang tải hồ sơ…</p>}
    {data && <>
    <nav className="candidate-nav" aria-label="Điều hướng hồ sơ ứng viên">
      <a href="#cv"><FileText size={17} aria-hidden="true" />CV của tôi <span>{data.cvs.length}</span></a>
      <a href="#applications"><BriefcaseBusiness size={17} aria-hidden="true" />Đơn ứng tuyển <span>{data.applications.length}</span></a>
      <a href="#privacy"><ShieldCheck size={17} aria-hidden="true" />Quyền riêng tư</a>
    </nav>
    <fieldset className="candidate-columns" disabled={busy} aria-busy={busy} aria-label="Quản lý hồ sơ ứng viên">
      <div className="candidate-stack">
      <section id="cv" className="candidate-panel" aria-labelledby="candidate-cv-heading">
        <h2 id="candidate-cv-heading"><FileText size={22} aria-hidden="true" />CV của tôi</h2>
        <Link href="/cv-templates/lap-trinh-vien" className="candidate-button">Tạo CV Lập trình viên</Link>
        {!data.cvs.length && <p className="candidate-empty">Bạn chưa có CV trong tài khoản.</p>}
        {!!data.cvs.length && <ul className="candidate-records">
          {data.cvs.map((cv) => <li key={cv.id} className="candidate-record">
            <div><strong>{cv.title}</strong><div className="candidate-meta"><span>Phiên bản {cv.version}</span>{cv.isPrimary && <span className="candidate-status" data-tone="success">CV chính</span>}</div></div>
            <div className="candidate-actions">
              <button type="button" className="candidate-button" onClick={() => download(cv)}>Tải xuống</button>
              {!cv.isPrimary && <button type="button" className="candidate-button" onClick={() => save(`/api/cvs/${cv.id}/primary`, "PATCH", undefined, "Đã đặt CV chính.")}>Đặt làm CV chính</button>}
              <Link href={`/ai-studio?cv=${cv.id}&tool=analysis#analysis`} className="candidate-button">Phân tích CV</Link>
            </div>
          </li>)}
        </ul>}
        <form className="candidate-upload" onSubmit={async (event) => {
          event.preventDefault();
          const form = event.currentTarget;
          if (await save("/api/cvs/upload", "POST", new FormData(form), "Đã tải CV lên.")) form.reset();
        }}>
          <label>Tên CV<input name="title" required maxLength={200} /></label>
          <label>Tệp PDF<input name="file" type="file" required accept="application/pdf,.pdf" /></label>
          <button className="candidate-button candidate-primary"><Upload size={16} aria-hidden="true" />Tải CV lên</button>
        </form>
        <details className="candidate-disclosure" open={Boolean(templateId) || undefined}>
          <summary>Tạo CV trực tuyến<ChevronDown size={18} aria-hidden="true" /></summary>
          <form className="candidate-editor" onSubmit={async (event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const fields = new FormData(form);
            const ok = await save("/api/cvs", "POST", {
              title: fields.get("title"),
              templateId: Number(fields.get("templateId")) || null,
              structuredContent: { fullName: session.fullName, email: session.email, summary: fields.get("summary") },
              skills: fields.getAll("skillIds").map((id) => ({ skillId: Number(id), proficiency: "BEGINNER", years: 0 })),
              totalExperienceMonths: Number(fields.get("experience")),
              projectCount: 0,
            }, "Đã tạo CV.");
            if (ok) form.reset();
          }}>
            <label>Tên CV<input name="title" required maxLength={200} /></label>
            <label>Mẫu CV<select name="templateId" defaultValue={data.templates.some((template) => !template.isPremium && String(template.id) === templateId) ? templateId : ""}><option value="">Mẫu mặc định</option>{data.templates.filter((template) => !template.isPremium).map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}</select></label>
            <label className="candidate-wide">Giới thiệu<textarea name="summary" rows={3} maxLength={5000} /></label>
            <label>Kỹ năng<select name="skillIds" multiple size={4}>{data.skills.map((skill) => <option key={skill.id} value={skill.id}>{skill.name}</option>)}</select></label>
            <label>Số tháng kinh nghiệm<input type="number" name="experience" min={0} max={960} defaultValue={0} /></label>
            <button className="candidate-button candidate-primary">Lưu CV</button>
          </form>
        </details>
      </section>
      <section id="applications" className="candidate-panel" aria-labelledby="candidate-applications-heading">
        <h2 id="candidate-applications-heading"><BriefcaseBusiness size={22} aria-hidden="true" />Đơn ứng tuyển</h2>
        {!data.applications.length && <p className="candidate-empty">Bạn chưa nộp hồ sơ. <Link href="/jobs">Tìm việc làm</Link></p>}
        {!!data.applications.length && <ul className="candidate-records">
          {data.applications.map((item) => <li key={item.id} className="candidate-record">
            <div><strong>{item.jobTitle}</strong><div className="candidate-meta"><span className="candidate-status" data-tone={APP_STATUS[item.status]?.tone}>{APP_STATUS[item.status]?.label || item.status}</span></div></div>
            <div className="candidate-actions">
              <Link className="candidate-button" href={`/ai-studio?job=${item.jobId}&cv=${item.cvId}&tool=interview#interview`}>Luyện phỏng vấn</Link>
              {item.status === "PENDING" && <button type="button" className="candidate-button candidate-danger" onClick={() => {
                if (window.confirm("Bạn có muốn rút đơn ứng tuyển này?")) {
                  void save(`/api/applications/${item.id}/withdraw`, "PATCH", undefined, "Đã rút đơn.");
                }
              }}>Rút đơn</button>}
            </div>
          </li>)}
        </ul>}
      </section>
      </div>
      <section id="privacy" className="candidate-panel candidate-privacy" aria-labelledby="candidate-privacy-heading">
        <h2 id="candidate-privacy-heading"><ShieldCheck size={22} aria-hidden="true" />Quyền riêng tư</h2>
        {[["consentCvAnalysis", "Cho phép AI phân tích CV"], ["consentRecruiterDiscovery", "Cho phép doanh nghiệp đã xác minh tìm thấy hồ sơ ẩn danh"]].map(([key, label]) =>
          <label key={key}><input type="checkbox" checked={data.profile[key]} onChange={(event) => save("/api/candidates/me/consents", "PATCH", { [key]: event.target.checked }, "Đã cập nhật quyền riêng tư.")} /><span>{label}</span></label>)}
      </section>
    </fieldset>
    </>}
  </>;
}

