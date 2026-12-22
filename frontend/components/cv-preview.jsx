"use client";
import { Mail, Phone, MapPin } from "lucide-react";
import { useStore } from "@/lib/store";
import { PROFICIENCY, cx } from "@/lib/format";

function Section({ title, children, accent }) {
  return (
    <section className="mb-4">
      <h4 className="mb-1.5 border-b pb-1 text-[11px] font-bold uppercase tracking-wider" style={{ color: accent, borderColor: accent + "55" }}>{title}</h4>
      {children}
    </section>
  );
}

export function CvPreview({ content, template }) {
  const skills = useStore((s) => s.skills);
  if (!content) return null;
  const accent = template?.layoutConfig?.accent || "#329DD2";
  const serif = template?.layoutConfig?.font === "serif";
  const layout = template?.layoutConfig?.layout || "single";
  const p = content.personal || {};
  const skillName = (id) => skills.find((k) => k.id === id)?.name || `#${id}`;

  const main = (
    <>
      {p.summary && <Section accent={accent} title="Mục tiêu nghề nghiệp"><p className="text-[11px] leading-relaxed text-slate-700">{p.summary}</p></Section>}
      {content.experience?.length > 0 && <Section accent={accent} title="Kinh nghiệm">{content.experience.map((e, i) => (
        <div key={i} className="mb-2 text-[11px]"><p className="font-semibold text-slate-800">{e.role} · {e.company}</p><p className="text-slate-500">{e.period}</p><p className="text-slate-700">{e.detail}</p></div>))}</Section>}
      {content.projects?.length > 0 && <Section accent={accent} title="Dự án">{content.projects.map((e, i) => (
        <div key={i} className="mb-2 text-[11px]"><p className="font-semibold text-slate-800">{e.name}</p><p className="text-slate-500">{e.tech}</p><p className="text-slate-700">{e.detail}</p></div>))}</Section>}
      {content.education?.length > 0 && <Section accent={accent} title="Học vấn">{content.education.map((e, i) => (
        <div key={i} className="mb-1.5 text-[11px]"><p className="font-semibold text-slate-800">{e.school}</p><p className="text-slate-600">{e.major} · {e.period}</p><p className="text-slate-500">{e.detail}</p></div>))}</Section>}
    </>
  );
  const side = (
    <>
      {content.technicalSkills && <Section accent={accent} title="Kỹ năng kỹ thuật"><p className="whitespace-pre-line break-words text-[11px] text-slate-700">{content.technicalSkills}</p></Section>}
      {content.skills?.length > 0 && <Section accent={accent} title="Kỹ năng"><ul className="space-y-1">{content.skills.map((s) => <li key={s.skillId} className="flex justify-between text-[11px] text-slate-700"><span>{skillName(s.skillId)}</span><span className="text-slate-400">{PROFICIENCY[s.proficiency]}</span></li>)}</ul></Section>}
      {content.certificates?.length > 0 && <Section accent={accent} title="Chứng chỉ">{content.certificates.map((c, i) => <p key={i} className="text-[11px] text-slate-700">{c.name} ({c.year})</p>)}</Section>}
    </>
  );

  return (
    <div className={cx("overflow-hidden rounded-lg bg-white shadow-card ring-1 ring-slate-200", serif && "font-serif")}>
      <div className="px-6 py-5" style={layout === "banner" ? { background: accent, color: "white" } : { borderBottom: `3px solid ${accent}` }}>
        <h3 className="text-xl font-bold" style={layout === "banner" ? {} : { color: "#0f172a" }}>{p.fullName || "Họ và tên"}</h3>
        <p className="text-sm" style={layout === "banner" ? { opacity: 0.9 } : { color: accent }}>{p.title || "Vị trí ứng tuyển"}</p>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px]" style={layout === "banner" ? { opacity: 0.9 } : { color: "#475569" }}>
          {p.email && <span className="inline-flex items-center gap-1"><Mail className="size-3" />{p.email}</span>}
          {p.phone && <span className="inline-flex items-center gap-1"><Phone className="size-3" />{p.phone}</span>}
          {p.address && <span className="inline-flex items-center gap-1"><MapPin className="size-3" />{p.address}</span>}
        </div>
      </div>
      {layout === "two-column" ? (
        <div className="grid grid-cols-3 gap-5 p-6"><div className="col-span-2">{main}</div><div>{side}</div></div>
      ) : (
        <div className="p-6">{side}{main}</div>
      )}
    </div>
  );
}
