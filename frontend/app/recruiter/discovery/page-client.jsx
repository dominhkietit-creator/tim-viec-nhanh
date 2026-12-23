"use client";

import { useEffect, useMemo, useState } from "react";
import { ShieldCheck, Lock, Search, Eye, Send, Mail, Phone, GraduationCap, MapPin, History, Crown, BadgeCheck } from "lucide-react";
import {
  Alert, Avatar, Badge, Button, Card, CardHeader, Modal, PageHeader,
  PortalEmptyState, PortalSkeleton, ProgressBar, Select, SkillChip, Textarea,
} from "@/components/portal-ui";
import { useStore, viewCandidate, sendInvitation, recruiterQuota, loadRecruiterDiscovery } from "@/lib/store";
import { useSession, useMyCompany } from "@/lib/hooks";
import { useSkillName } from "@/components/job-parts";
import { EDUCATION, WORK_TYPES, ACTION_TYPE, formatDateTime } from "@/lib/format";

export default function DiscoveryPage() {
  const session = useSession();
  const company = useMyCompany();
  const jobs = useStore((s) => s.jobs);
  const cands = useStore((s) => s.candidates);
  const profiles = useStore((s) => s.profiles);
  const invites = useStore((s) => s.invitations);
  const logs = useStore((s) => s.accessLogs);
  const skills = useStore((s) => s.skills);
  const viewed = useStore((s) => s.viewedCandidates);
  useStore((s) => s.subscriptions);
  const skillName = useSkillName();

  const [loadingDiscovery, setLoadingDiscovery] = useState(true);

  useEffect(() => {
    let active = true;
    loadRecruiterDiscovery().finally(() => { if (active) setLoadingDiscovery(false); });
    return () => { active = false; };
  }, [session.id]);

  const myJobs = useMemo(() => jobs.filter((j) => j.companyId === session.companyId && j.status === "PUBLISHED"), [jobs, session.companyId]);
  const [jobId, setJobId] = useState("");
  const [skillF, setSkillF] = useState("");
  const [eduF, setEduF] = useState("");
  const [summary, setSummary] = useState(null);
  const [invite, setInvite] = useState(null);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const q = recruiterQuota(session.id);
  const verified = company?.verificationStatus === "VERIFIED";
  const activeJobId = jobId || String(myJobs[0]?.id || "");
  const job = myJobs.find((j) => String(j.id) === activeJobId);

  const list = useMemo(() => {
    const required = job?.skills.map((s) => s.skillId) || [];
    return cands
      .filter((c) => (profiles[c.id] ? profiles[c.id].consentRecruiterDiscovery : true)) // chỉ ứng viên đã đồng ý
      .filter((c) => !skillF || c.skillIds.includes(Number(skillF)))
      .filter((c) => !eduF || c.educationLevel === eduF)
      .map((c) => ({ ...c, fit: required.length ? Math.round((100 * c.skillIds.filter((id) => required.includes(id)).length) / required.length) : 0 }))
      .sort((a, b) => b.fit - a.fit);
  }, [cands, profiles, job, skillF, eduF]);

  const unlocked = (cid) => invites.some((i) => i.recruiterId === session.id && i.candidateId === cid && i.status === "ACCEPTED");
  const myLogs = logs.filter((l) => l.recruiterId === session.id).slice(0, 6);

  if (!verified)
    return (
      <>
        <PageHeader eyebrow="Candidate Discovery" title="Khám phá ứng viên" />
        <Card className="mx-auto max-w-xl p-8 text-center">
          <Lock className="mx-auto size-10 text-slate-400" />
          <h2 className="mt-3 text-lg font-semibold text-slate-900">Cần xác minh doanh nghiệp</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">Candidate Discovery chỉ mở cho doanh nghiệp đã được Quản trị viên xác minh, nhằm bảo vệ dữ liệu của ứng viên.</p>
          <Button href="/recruiter/company" className="mt-5">Hoàn tất xác minh</Button>
        </Card>
      </>
    );

  if (!q.active || q.max === 0)
    return (
      <>
        <PageHeader eyebrow="Candidate Discovery" title="Khám phá ứng viên" />
        <PortalEmptyState icon={Crown} title="Chưa có gói còn hiệu lực" description="Mua gói Doanh nghiệp để dùng chức năng khám phá ứng viên." action={<Button href="/recruiter/subscription">Xem gói dịch vụ</Button>} />
      </>
    );

  const openSummary = async (c) => {
    setBusy(true);
    const result = await viewCandidate(session.id, c.id, "VIEW_SUMMARY");
    if (result.ok) setSummary(result.candidate);
    setBusy(false);
  };
  const doInvite = async () => {
    setBusy(true);
    const result = await sendInvitation({ jobId: Number(activeJobId), recruiterId: session.id, candidateId: invite.id, message: msg.trim() || `Chúng tôi quan tâm đến hồ sơ của bạn cho vị trí ${job.title}.` });
    setBusy(false);
    if (!result.ok) return setErr(result.error);
    setInvite(null); setMsg(""); setErr("");
  };

  return (
    <>
      <PageHeader eyebrow="Candidate Discovery" title="Khám phá ứng viên ẩn danh" description="Chỉ hiển thị ứng viên đã đồng ý. Họ tên và liên hệ chỉ mở khi ứng viên chấp nhận lời mời." />
      {q.used >= q.max && <Alert tone="warning" className="mb-5" title="Đã hết lượt xem hồ sơ trong chu kỳ" action={<Button size="sm" href="/recruiter/subscription">Nâng cấp</Button>}>Bạn vẫn xem lại được hồ sơ đã mở trước đó.</Alert>}
      {myJobs.length === 0 ? <Alert tone="warning" title="Cần có ít nhất một tin đang đăng" action={<Button size="sm" href="/recruiter/jobs/new">Đăng tin</Button>}>Hệ thống dùng tin tuyển dụng để gợi ý mức phù hợp và gắn lời mời.</Alert> : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <Card className="p-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <Select label="Tin tuyển dụng" value={activeJobId} onChange={(e) => setJobId(e.target.value)}>{myJobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}</Select>
                <Select label="Kỹ năng" value={skillF} onChange={(e) => setSkillF(e.target.value)}><option value="">Tất cả</option>{skills.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}</Select>
                <Select label="Trình độ" value={eduF} onChange={(e) => setEduF(e.target.value)}><option value="">Tất cả</option>{["COLLEGE", "BACHELOR"].map((k) => <option key={k} value={k}>{EDUCATION[k]}</option>)}</Select>
              </div>
            </Card>
            {loadingDiscovery && list.length === 0 ? (
              <Card className="p-5"><PortalSkeleton lines={5} /></Card>
            ) : (
              <>
                <p className="flex items-center gap-2 text-sm text-slate-600"><Search className="size-4" />{list.length} ứng viên phù hợp bộ lọc</p>
                {list.length === 0 && <PortalEmptyState title="Không có ứng viên" description="Thử nới lỏng bộ lọc." />}
              </>
            )}
            {list.map((c) => {
              const open = unlocked(c.id);
              return (
                <Card key={c.id} className="p-5">
                  <div className="flex flex-wrap items-start gap-4">
                    <Avatar name={open ? c.fullName : "?"} size="lg" tone={open ? "primary" : "neutral"} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold text-slate-900">{open ? c.fullName : `Ứng viên ${c.anonCode}`}</h3>
                        {open ? <Badge tone="success" icon={BadgeCheck}>Đã mở liên hệ</Badge> : <Badge icon={Lock}>Ẩn danh</Badge>}
                        <Badge tone={c.fit >= 60 ? "success" : c.fit >= 30 ? "primary" : "neutral"}>Khớp {c.fit}% kỹ năng JD</Badge>
                      </div>
                      <p className="mt-1 text-sm text-slate-600">{c.desiredPosition} · {WORK_TYPES[c.desiredWorkType]}</p>
                      <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500"><span className="inline-flex items-center gap-1"><GraduationCap className="size-3.5" />{c.university} · {c.major}</span><span className="inline-flex items-center gap-1"><MapPin className="size-3.5" />{c.desiredLocation}</span></p>
                      <p className="mt-3 text-sm leading-relaxed text-slate-700">{c.summary}</p>
                      <div className="mt-3 flex flex-wrap gap-1.5">{c.skillIds.map((id) => <SkillChip key={id} name={skillName(id)} kind={job?.skills.some((s) => s.skillId === id) ? "match" : "neutral"} />)}</div>
                      {open && <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900"><span className="inline-flex items-center gap-1.5"><Mail className="size-4" />{c.email}</span><span className="inline-flex items-center gap-1.5"><Phone className="size-4" />{c.phone}</span></p>}
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="secondary" icon={Eye} onClick={() => openSummary(c)} disabled={busy || (!(viewed[session.id] || []).includes(c.id) && q.used >= q.max)}>Tóm tắt</Button>
                      {!open && <Button size="sm" icon={Send} onClick={() => { setInvite(c); setErr(""); }}>Mời</Button>}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
            <Card className="p-5">
              <h3 className="text-sm font-semibold text-slate-900">Lượt xem hồ sơ</h3>
              <p className="mt-2 text-2xl font-bold text-slate-900">{q.used}<span className="text-base font-medium text-slate-400"> / {q.max}</span></p>
              <ProgressBar className="mt-3" value={q.used} max={q.max} tone={q.used >= q.max ? "danger" : "primary"} label="Lượt xem" />
              <p className="mt-2 text-xs text-slate-500">Mỗi ứng viên chỉ tính 1 lượt trong chu kỳ.</p>
            </Card>
            <Card>
              <CardHeader title="Nhật ký truy cập của bạn" action={<History className="size-4 text-slate-400" />} />
              <ul className="divide-y divide-slate-100 text-xs">
                {myLogs.map((l) => <li key={l.id} className="px-5 py-2.5"><p className="font-medium text-slate-800">{ACTION_TYPE[l.actionType]} · UV-{l.candidateId}</p><p className="text-slate-500">{formatDateTime(l.accessedAt)} · IP {l.ipAddress}</p></li>)}
              </ul>
            </Card>
            <Alert tone="info" title="Cam kết bảo mật"><ShieldCheck className="mr-1 inline size-4" />Mọi lượt xem đều được ghi nhật ký. Truy cập bất thường sẽ bị giới hạn và báo Quản trị viên.</Alert>
          </div>
        </div>
      )}

      <Modal open={!!summary} onClose={() => setSummary(null)} title={`Tóm tắt ẩn danh · ${summary?.anonCode}`} description="Chỉ gồm thông tin cần thiết để đánh giá mức phù hợp">
        {summary && (
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            {[["Trường", summary.university], ["Chuyên ngành", summary.major], ["Trình độ", EDUCATION[summary.educationLevel]], ["Tốt nghiệp", summary.graduationYear], ["Kinh nghiệm", `${summary.experienceMonths} tháng`], ["Dự án", summary.projectCount], ["Vị trí mong muốn", summary.desiredPosition], ["Hình thức", WORK_TYPES[summary.desiredWorkType]]].map(([k, v]) => (
              <div key={k} className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-slate-500">{k}</dt><dd className="font-medium text-slate-800">{v}</dd></div>
            ))}
            <div className="rounded-xl bg-slate-50 p-3 sm:col-span-2"><dt className="mb-1 text-xs text-slate-500">Họ tên · Email · SĐT</dt><dd className="flex items-center gap-2 text-slate-500"><Lock className="size-4" />Đã ẩn – mở khi ứng viên chấp nhận lời mời</dd></div>
          </dl>
        )}
      </Modal>

      <Modal open={!!invite} onClose={() => setInvite(null)} title={`Mời ứng viên ${invite?.anonCode}`} description={job?.title}
        footer={<><Button variant="secondary" onClick={() => setInvite(null)} disabled={busy}>Hủy</Button><Button icon={Send} onClick={doInvite} disabled={busy}>{busy ? "Đang gửi…" : "Gửi lời mời"}</Button></>}>
        <div className="space-y-4">
          {err && <Alert tone="danger">{err}</Alert>}
          <Textarea label="Lời nhắn" rows={4} value={msg} onChange={(e) => setMsg(e.target.value)} placeholder={`Chúng tôi quan tâm đến hồ sơ của bạn cho vị trí ${job?.title || ""}.`} />
          <p className="text-xs text-slate-500">Ứng viên sẽ nhận thông báo và quyết định có chia sẻ liên hệ hay không.</p>
        </div>
      </Modal>
    </>
  );
}
