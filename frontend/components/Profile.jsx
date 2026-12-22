"use client";
import { UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiRequest } from "@/lib/apiClient";
import { ROLE_LABEL } from "@/lib/format";
import { setState, useStore } from "@/lib/store";
import PasswordOtpForm from "@/components/PasswordOtpForm";
import CandidatePage, { CandidateState } from "./CandidatePage";

export default function Profile() {
  const router = useRouter();
  const ready = useStore((state) => state.ready);
  const session = useStore((state) => state.session);
  const candidate = session?.role === "CANDIDATE";
  const content = <>
    {!ready ? <p role="status">Đang tải phiên…</p> : !session ? <CandidateState icon={UserRound} title="Thông tin tài khoản" detail="Đăng nhập để cập nhật hồ sơ cá nhân và mật khẩu." href="/login?next=/profile" action="Đăng nhập" /> : <>
      <div className={candidate ? "candidate-stack" : undefined}>
        <AccountForm key={`account:${session.id}`} session={session} />
        {candidate && <CandidateForm key={`candidate:${session.id}`} session={session} />}
      </div>
      <section className="tvn-panel space-y-3">
        <h2 className="text-xl font-semibold">Đổi mật khẩu</h2>
        <PasswordOtpForm key={session.id} session={session} onComplete={() => router.replace("/login?password=changed")} />
      </section>
    </>}
  </>;
  if (ready && session && !candidate) return <main id="main" className="tvn-wrap max-w-4xl space-y-5 py-9"><h1 className="text-3xl font-bold">Hồ sơ cá nhân</h1>{content}</main>;
  return <CandidatePage title="Hồ sơ cá nhân" current="/profile" navigation={candidate}>
    {candidate ? <div className="candidate-columns">{content}</div> : content}
  </CandidatePage>;
}

function AccountForm({ session }) {
  const { accessToken } = session;
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    apiRequest("/api/users/me", { session: { accessToken }, signal: controller.signal })
      .then((result) => { if (!controller.signal.aborted) setProfile(result); })
      .catch((failure) => { if (!controller.signal.aborted) setError(failure.message); });
    return () => controller.abort();
  }, [accessToken]);

  async function save(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest("/api/users/me", { session, method: "PATCH", body: fields });
      setProfile(result);
      setState((state) => state.session?.id === result.id ? { session: { ...state.session, fullName: result.fullName } } : {});
      setNotice("Đã lưu thông tin cá nhân.");
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }

  return <section className="tvn-panel space-y-3">
    <h2 className="text-xl font-semibold">Thông tin tài khoản</h2>
    {error && <p role="alert" className="text-red-800">{error}</p>}
    {notice && <p role="status" className="text-emerald-800">{notice}</p>}
    {!profile && !error && <p role="status">Đang tải hồ sơ…</p>}
    {profile && <>
      <p className="text-sm text-slate-600">{profile.email} · {ROLE_LABEL[profile.role]}</p>
      <form onSubmit={save} className="grid max-w-xl gap-3">
        <label className="grid gap-1 text-sm font-medium">Họ và tên<input className="tvn-input" name="fullName" defaultValue={profile.fullName} autoComplete="name" maxLength={120} required /></label>
        <label className="grid gap-1 text-sm font-medium">Số điện thoại<input className="tvn-input" name="phone" type="tel" defaultValue={profile.phone || ""} autoComplete="tel" maxLength={20} /></label>
        <label className="grid gap-1 text-sm font-medium">Liên kết ảnh đại diện<input className="tvn-input" name="avatarUrl" type="url" defaultValue={profile.avatarUrl || ""} maxLength={500} /></label>
        <button className="tvn-primary justify-self-start" disabled={busy}>{busy ? "Đang lưu…" : "Lưu thông tin cá nhân"}</button>
      </form>
    </>}
  </section>;
}

function CandidateForm({ session }) {
  const { accessToken } = session;
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    apiRequest("/api/candidates/me", { session: { accessToken }, signal: controller.signal })
      .then((result) => { if (!controller.signal.aborted) setProfile(result); })
      .catch((failure) => { if (!controller.signal.aborted) setError(failure.message); });
    return () => controller.abort();
  }, [accessToken]);

  async function save(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest("/api/candidates/me", {
        session, method: "PUT", body: {
          ...fields, graduationYear: fields.graduationYear ? Number(fields.graduationYear) : null,
          educationLevel: profile.educationLevel, desiredWorkType: profile.desiredWorkType,
          expectedSalaryMin: profile.expectedSalaryMin, expectedSalaryMax: profile.expectedSalaryMax,
        },
      });
      setProfile(result);
      setNotice("Đã lưu hồ sơ ứng viên.");
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }

  return <section className="tvn-panel space-y-3">
    <h2 className="text-xl font-semibold">Hồ sơ ứng viên</h2>
    {error && <p role="alert" className="text-red-800">{error}</p>}
    {notice && <p role="status" className="text-emerald-800">{notice}</p>}
    {!profile && !error && <p role="status">Đang tải hồ sơ ứng viên…</p>}
    {profile && <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
      {[
        ["university", "Trường", 150],
        ["major", "Chuyên ngành", 120],
        ["desiredPosition", "Vị trí mong muốn", 150],
        ["desiredLocation", "Địa điểm mong muốn", 100],
      ].map(([name, label, maxLength]) =>
        <label key={name} className="grid gap-1 text-sm font-medium">{label}<input className="tvn-input" name={name} maxLength={maxLength} defaultValue={profile[name] || ""} /></label>)}
      <label className="grid gap-1 text-sm font-medium">Năm tốt nghiệp<input className="tvn-input" name="graduationYear" type="number" min={1990} max={2100} defaultValue={profile.graduationYear ?? ""} /></label>
      <label className="grid gap-1 text-sm font-medium sm:col-span-2">Giới thiệu<textarea className="tvn-input" name="bio" rows={4} maxLength={5000} defaultValue={profile.bio || ""} /></label>
      <button className="tvn-primary justify-self-start" disabled={busy}>{busy ? "Đang lưu…" : "Lưu hồ sơ ứng viên"}</button>
    </form>}
  </section>;
}
