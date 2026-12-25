"use client";

import { useMemo } from "react";
import { getFontCss, getTemplateByKey } from "@/lib/cv-builder-v2";
import { getAvatarSizeMultiplier } from "@/lib/cv-photo-studio";
import { initials } from "@/lib/format";
import "./cv-print.css";

const SECTION_TITLES = {
  summary: "Giới thiệu bản thân",
  experience: "Kinh nghiệm làm việc",
  education: "Học vấn",
  skills: "Kỹ năng chuyên môn",
  projects: "Dự án nổi bật",
  certifications: "Chứng chỉ",
  languages: "Ngoại ngữ",
  awards: "Giải thưởng",
  activities: "Hoạt động",
  references: "Người tham chiếu",
  custom: "Thông tin bổ sung",
};

function hasSectionData(doc, key) {
  if (key === "summary") return Boolean(doc?.summary?.trim());
  const val = doc?.[key];
  return Array.isArray(val) && val.length > 0;
}

function avatarRadiusClass(shape) {
  if (shape === "circle") return "rounded-full";
  if (shape === "square") return "rounded-md";
  return "rounded-2xl";
}

export default function CvTemplateRenderer({
  doc,
  activeSection = null,
  onSelectSection = null,
  onEditAvatar = null,
  showPageGuides = false,
  pageCount = 1,
}) {
  const tpl = getTemplateByKey(doc?.design?.templateKey || doc?.templateKey);
  const theme = useMemo(
    () => ({ ...tpl.defaultTheme, ...(doc?.design?.theme || {}) }),
    [tpl, doc?.design?.theme]
  );

  const orderedSections = useMemo(() => {
    const raw = Array.isArray(doc?.design?.sections) ? doc.design.sections : [];
    return [...raw]
      .filter((s) => s.enabled && hasSectionData(doc, s.type))
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      .map((s) => s.type);
  }, [doc]);

  const marginMm = Number(theme.pageMargin ?? 15);
  const padPx = Math.round(marginMm * 2.6);
  const sectionGap = Number(theme.sectionSpacing ?? 16);
  const fontSize = Number(theme.fontSize ?? 13.5);
  const lineHeight = Number(theme.lineHeight ?? 1.5);
  const accent = theme.accentColor || tpl.defaultTheme.accentColor;
  const secondary = theme.secondaryColor || tpl.defaultTheme.secondaryColor || accent;
  const fontFamily = getFontCss(theme.fontFamily);
  const p = doc?.personal || {};

  // Pure document mode when onSelectSection is omitted: zero interactive/editor chrome classes
  const sectionWrapperProps = (key) => {
    if (!onSelectSection && activeSection == null) {
      return { className: "cv-section-block" };
    }
    const isActive = activeSection === key;
    return {
      onClick: onSelectSection
        ? (e) => {
            e.stopPropagation();
            onSelectSection(key);
          }
        : undefined,
      className: `cv-section-block rounded-lg transition-shadow duration-150 print:ring-0 print:ring-offset-0 ${
        onSelectSection ? "cursor-pointer hover:ring-2 hover:ring-[#329DD2]/35" : ""
      } ${isActive ? "ring-2 ring-[#329DD2] ring-offset-2" : ""}`,
    };
  };

  const renderPrintSidebarBg = ({ side = "left", backgroundColor, borderColor, borderWidth = "1px" }) => (
    <div
      aria-hidden="true"
      className="cv-print-sidebar-bg"
      style={{
        [side]: 0,
        backgroundColor,
        ...(side === "left"
          ? { borderRight: `${borderWidth} solid ${borderColor}` }
          : { borderLeft: `${borderWidth} solid ${borderColor}` }),
      }}
    />
  );

  const renderAvatar = (baseSizePx = 68, { darkBg = false, fallbackBg = accent } = {}) => {
    if (!theme.showAvatar) return null;
    const sizePx = Math.round(baseSizePx * getAvatarSizeMultiplier(theme.avatarSize));
    const shape = theme.avatarShape || "rounded";
    const radius = avatarRadiusClass(shape);
    const heightPx = shape === "portrait" ? Math.round((sizePx * 4) / 3) : sizePx;
    const zoom = Number(theme.avatarZoom ?? 1);
    const posX = Number(theme.avatarPosX ?? 50);
    const posY = Number(theme.avatarPosY ?? 50);
    const borderMode = theme.avatarBorder || "thin";
    const paddingPx = [0, 2, 4].includes(Number(theme.avatarPadding)) ? Number(theme.avatarPadding) : 0;

    const borderStyle =
      borderMode === "none"
        ? "none"
        : borderMode === "accent"
          ? `2px solid ${darkBg ? "#FFFFFF" : accent}`
          : `2px solid ${darkBg ? "rgba(255,255,255,0.35)" : "#CBD5E1"}`;

    const interactiveProps = onEditAvatar
      ? {
          role: "button",
          tabIndex: 0,
          title: "Nhấn để chỉnh sửa ảnh chân dung",
          "aria-label": "Chỉnh sửa ảnh chân dung CV",
          onClick: (e) => {
            e.stopPropagation();
            onEditAvatar();
          },
          onKeyDown: (e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              e.stopPropagation();
              onEditAvatar();
            }
          },
        }
      : {};

    const interactiveCls = onEditAvatar
      ? "cursor-pointer transition-shadow hover:ring-2 hover:ring-[#329DD2] hover:ring-offset-1 print:ring-0"
      : "";

    if (p.avatarUrl) {
      return (
        <div
          {...interactiveProps}
          style={{
            width: `${sizePx}px`,
            height: `${heightPx}px`,
            border: borderStyle,
            padding: paddingPx ? `${paddingPx}px` : undefined,
          }}
          className={`${radius} shrink-0 overflow-hidden bg-white ${interactiveCls}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={p.avatarUrl}
            alt={p.fullName || "Ảnh đại diện"}
            className={`h-full w-full object-cover ${paddingPx ? radius : ""}`}
            style={{
              objectPosition: `${posX}% ${posY}%`,
              transform: zoom > 1 ? `scale(${zoom})` : undefined,
            }}
          />
        </div>
      );
    }

    const init = initials(p.fullName || "");
    if (!init) return null;

    return (
      <div
        {...interactiveProps}
        style={{
          width: `${sizePx}px`,
          height: `${heightPx}px`,
          backgroundColor: darkBg ? "rgba(255,255,255,0.14)" : fallbackBg,
          border: borderStyle,
        }}
        className={`${radius} flex shrink-0 items-center justify-center text-white text-lg font-extrabold ${interactiveCls}`}
      >
        {init}
      </div>
    );
  };

  const renderSectionContent = (
    key,
    { dark = false, plainAts = false, headingAccent = accent, pillTech = false, headingStyle = "rule", indexLabel = null } = {}
  ) => {
    const headingColor = dark ? "#FFFFFF" : plainAts ? "#0F172A" : headingAccent;
    const textColor = dark ? "rgba(255,255,255,0.88)" : "#334155";
    const mutedColor = dark ? "rgba(255,255,255,0.68)" : "#64748B";
    const ruleColor = dark ? "rgba(255,255,255,0.22)" : plainAts ? "#0F172A" : `${headingAccent}30`;
    const titleText = SECTION_TITLES[key] || key;

    const renderHeading = () => {
      if (headingStyle === "pill") {
        return (
          <h2
            style={{
              display: "inline-block",
              backgroundColor: `${headingAccent}14`,
              color: headingColor,
              padding: "3px 10px",
              borderRadius: "999px",
              marginBottom: "8px",
              fontSize: `${Math.max(10, fontSize * 0.82)}px`,
              fontWeight: 800,
              textTransform: "uppercase",
              letterSpacing: "0.08em",
            }}
          >
            {titleText}
          </h2>
        );
      }
      if (headingStyle === "dot") {
        return (
          <h2
            className="flex items-center gap-2"
            style={{
              color: headingColor,
              borderBottom: `1px solid ${headingAccent}25`,
              paddingBottom: "4px",
              marginBottom: "8px",
              fontSize: `${Math.max(10.5, fontSize * 0.86)}px`,
              fontWeight: 800,
              textTransform: "uppercase",
              letterSpacing: "0.1em",
            }}
          >
            <span
              style={{
                width: "6px",
                height: "6px",
                borderRadius: "999px",
                backgroundColor: headingAccent,
                display: "inline-block",
                flexShrink: 0,
              }}
            />
            {titleText}
          </h2>
        );
      }
      if (headingStyle === "bar") {
        return (
          <h2
            style={{
              color: "#18181B",
              borderLeft: `3.5px solid ${headingAccent}`,
              paddingLeft: "8px",
              marginBottom: "8px",
              fontSize: `${Math.max(10.5, fontSize * 0.88)}px`,
              fontWeight: 800,
              textTransform: "uppercase",
              letterSpacing: "0.09em",
            }}
          >
            {titleText}
          </h2>
        );
      }
      if (headingStyle === "mono") {
        return (
          <h2
            className="flex items-center gap-1.5"
            style={{
              color: headingColor,
              borderBottom: `1px solid ${headingAccent}35`,
              paddingBottom: "4px",
              marginBottom: "8px",
              fontSize: `${Math.max(10.2, fontSize * 0.84)}px`,
              fontWeight: 800,
              textTransform: "uppercase",
              letterSpacing: "0.09em",
            }}
          >
            {indexLabel && (
              <span style={{ fontFamily: "ui-monospace, monospace", opacity: 0.65, fontSize: `${Math.max(9.5, fontSize * 0.78)}px` }}>
                {indexLabel}
              </span>
            )}
            {titleText}
          </h2>
        );
      }
      if (headingStyle === "double") {
        return (
          <div className="flex items-center gap-3" style={{ marginBottom: "9px" }}>
            <span className="h-px flex-1" style={{ backgroundColor: `${headingAccent}45` }} />
            <h2
              style={{
                color: headingColor,
                fontSize: `${Math.max(10.5, fontSize * 0.86)}px`,
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.14em",
                whiteSpace: "nowrap",
              }}
            >
              {titleText}
            </h2>
            <span className="h-px flex-1" style={{ backgroundColor: `${headingAccent}45` }} />
          </div>
        );
      }
      return (
        <h2
          style={{
            color: headingColor,
            borderBottom: plainAts ? `1px solid ${ruleColor}` : `1.5px solid ${ruleColor}`,
            paddingBottom: "4px",
            marginBottom: "8px",
            fontSize: `${Math.max(10.5, fontSize * 0.88)}px`,
            fontWeight: 800,
            textTransform: "uppercase",
            letterSpacing: plainAts ? "0.05em" : "0.09em",
          }}
        >
          {titleText}
        </h2>
      );
    };

    return (
      <section key={key} {...sectionWrapperProps(key)} style={{ marginBottom: `${sectionGap}px` }}>
        {renderHeading()}

        {key === "summary" && (
          <p style={{ color: textColor, whiteSpace: "pre-line" }}>{doc.summary}</p>
        )}

        {key === "experience" && (
          <div className="space-y-3">
            {(doc.experience || []).map((item) => (
              <div key={item.id} className="cv-entry-item">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 style={{ color: dark ? "#FFF" : "#0F172A", fontWeight: 700, fontSize: `${fontSize * 1.03}px` }}>
                    {item.role}
                  </h3>
                  {item.period && (
                    <span style={{ color: mutedColor, fontSize: `${fontSize * 0.84}px`, fontWeight: 600 }}>
                      {item.period}
                    </span>
                  )}
                </div>
                {(item.company || item.location) && (
                  <p style={{ color: dark ? "#E2E8F0" : plainAts ? "#334155" : headingAccent, fontWeight: 600, fontSize: `${fontSize * 0.92}px` }}>
                    {[item.company, item.location].filter(Boolean).join(" · ")}
                  </p>
                )}
                {Array.isArray(item.bullets) && item.bullets.length > 0 && (
                  <ul className="mt-1.5 list-disc space-y-1 pl-4" style={{ color: textColor }}>
                    {item.bullets.filter((b) => String(b).trim()).map((b, idx) => (
                      <li key={idx}>{b}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}

        {key === "education" && (
          <div className="space-y-2.5">
            {(doc.education || []).map((item) => (
              <div key={item.id} className="cv-entry-item">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 style={{ color: dark ? "#FFF" : "#0F172A", fontWeight: 700 }}>{item.school}</h3>
                  {item.period && (
                    <span style={{ color: mutedColor, fontSize: `${fontSize * 0.84}px`, fontWeight: 600 }}>
                      {item.period}
                    </span>
                  )}
                </div>
                {(item.degree || item.major) && (
                  <p style={{ color: dark ? "#E2E8F0" : textColor, fontWeight: 600 }}>
                    {[item.degree, item.major].filter(Boolean).join(" — ")}
                  </p>
                )}
                {item.detail && (
                  <p style={{ color: mutedColor, fontSize: `${fontSize * 0.88}px`, marginTop: "2px" }}>
                    {item.detail}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}

        {key === "skills" && (
          <div className="space-y-2">
            {(doc.skills || []).map((sk) => (
              <div key={sk.id} className="cv-entry-item">
                {sk.group && (
                  <span style={{ color: dark ? "#FFF" : "#0F172A", fontWeight: 700 }}>
                    {sk.group}:{" "}
                  </span>
                )}
                <span style={{ color: textColor }}>{sk.items}</span>
              </div>
            ))}
          </div>
        )}

        {key === "projects" && (
          <div className="space-y-3">
            {(doc.projects || []).map((proj) => (
              <div key={proj.id} className="cv-entry-item">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 style={{ color: dark ? "#FFF" : "#0F172A", fontWeight: 700 }}>{proj.name}</h3>
                  {proj.period && (
                    <span style={{ color: mutedColor, fontSize: `${fontSize * 0.84}px`, fontWeight: 600 }}>
                      {proj.period}
                    </span>
                  )}
                </div>
                {(proj.role || proj.tech) && (
                  pillTech ? (
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {proj.role && (
                        <span style={{ color: headingAccent, fontSize: `${fontSize * 0.86}px`, fontWeight: 700 }}>
                          {proj.role}
                        </span>
                      )}
                      {String(proj.tech || "")
                        .split(",")
                        .map((t) => t.trim())
                        .filter(Boolean)
                        .map((t, idx) => (
                          <span
                            key={idx}
                            style={{
                              backgroundColor: `${headingAccent}14`,
                              color: "#0F172A",
                              fontSize: `${fontSize * 0.78}px`,
                            }}
                            className="rounded px-1.5 py-0.5 font-semibold"
                          >
                            {t}
                          </span>
                        ))}
                    </div>
                  ) : (
                    <p style={{ color: dark ? "#E2E8F0" : plainAts ? "#334155" : headingAccent, fontSize: `${fontSize * 0.9}px`, fontWeight: 600 }}>
                      {[proj.role, proj.tech].filter(Boolean).join(" · ")}
                    </p>
                  )
                )}
                {proj.link && (
                  <p style={{ color: mutedColor, fontSize: `${fontSize * 0.82}px` }}>{proj.link}</p>
                )}
                {proj.detail && <p style={{ color: textColor, marginTop: "3px" }}>{proj.detail}</p>}
              </div>
            ))}
          </div>
        )}

        {key === "certifications" && (
          <ul className="space-y-1.5">
            {(doc.certifications || []).map((c) => (
              <li key={c.id} className="cv-entry-item flex flex-wrap justify-between gap-2">
                <span style={{ color: textColor }}>
                  <strong style={{ color: dark ? "#FFF" : "#0F172A" }}>{c.name}</strong>
                  {c.issuer ? ` — ${c.issuer}` : ""}
                </span>
                {c.date && <span style={{ color: mutedColor, fontSize: `${fontSize * 0.84}px` }}>{c.date}</span>}
              </li>
            ))}
          </ul>
        )}

        {key === "languages" && (
          <ul className="space-y-1">
            {(doc.languages || []).map((l) => (
              <li key={l.id} className="cv-entry-item" style={{ color: textColor }}>
                <strong style={{ color: dark ? "#FFF" : "#0F172A" }}>{l.name}</strong>
                {l.level ? `: ${l.level}` : ""}
              </li>
            ))}
          </ul>
        )}

        {key === "awards" && (
          <ul className="space-y-1.5">
            {(doc.awards || []).map((a) => (
              <li key={a.id} className="cv-entry-item flex flex-wrap justify-between gap-2">
                <span style={{ color: textColor }}>
                  <strong style={{ color: dark ? "#FFF" : "#0F172A" }}>{a.name}</strong>
                  {a.issuer ? ` — ${a.issuer}` : ""}
                </span>
                {a.date && <span style={{ color: mutedColor, fontSize: `${fontSize * 0.84}px` }}>{a.date}</span>}
              </li>
            ))}
          </ul>
        )}

        {key === "activities" && (
          <div className="space-y-2">
            {(doc.activities || []).map((a) => (
              <div key={a.id} className="cv-entry-item">
                <div className="flex flex-wrap justify-between gap-2">
                  <strong style={{ color: dark ? "#FFF" : "#0F172A" }}>
                    {a.name}
                    {a.role ? ` (${a.role})` : ""}
                  </strong>
                  {a.period && <span style={{ color: mutedColor, fontSize: `${fontSize * 0.84}px` }}>{a.period}</span>}
                </div>
                {a.detail && <p style={{ color: textColor }}>{a.detail}</p>}
              </div>
            ))}
          </div>
        )}

        {key === "references" && (
          <div className="space-y-1.5">
            {(doc.references || []).map((r) => (
              <div key={r.id} className="cv-entry-item" style={{ color: textColor }}>
                <strong style={{ color: dark ? "#FFF" : "#0F172A" }}>{r.name}</strong>
                {r.title ? ` · ${r.title}` : ""}
                {r.contact ? ` — ${r.contact}` : ""}
              </div>
            ))}
          </div>
        )}

        {key === "custom" && (
          <div className="space-y-2">
            {(doc.custom || []).map((c) => (
              <div key={c.id} className="cv-entry-item">
                {c.heading && <strong style={{ color: dark ? "#FFF" : "#0F172A" }}>{c.heading}</strong>}
                {c.detail && <p style={{ color: textColor, whiteSpace: "pre-line" }}>{c.detail}</p>}
              </div>
            ))}
          </div>
        )}
      </section>
    );
  };

  const contactItems = [p.email, p.phone, p.location, p.github, p.linkedin, p.website].filter(Boolean);
  const contactFontSize = Math.max(11.8, fontSize * 0.88);
  const sideKeys = new Set(["skills", "certifications", "languages", "references"]);

  const renderPageGuides = () => {
    if (!showPageGuides || pageCount <= 1) return null;
    return Array.from({ length: pageCount - 1 }).map((_, idx) => (
      <div key={idx} className="cv-page-guide" style={{ top: `${(idx + 1) * 1123}px` }}>
        <span>Hết trang {idx + 1} · Bắt đầu trang {idx + 2}</span>
      </div>
    ));
  };

  const sheetStyle = {
    fontFamily,
    fontSize: `${fontSize}px`,
    lineHeight,
  };

  // ==================== 01. IVORY — Minimal Professional (1 Column Editorial) ====================
  if (tpl.key === "ivory") {
    return (
      <article className="cv-a4-sheet" style={{ ...sheetStyle, padding: `${padPx}px` }}>
        {renderPageGuides()}
        <header
          {...sectionWrapperProps("personal")}
          style={{
            borderLeft: `4px solid ${accent}`,
            paddingLeft: "16px",
            borderBottom: `1px solid ${accent}28`,
            paddingBottom: "16px",
            marginBottom: `${sectionGap + 6}px`,
          }}
        >
          <div className="flex items-center justify-between gap-5">
            <div className="min-w-0 flex-1">
              <p
                style={{
                  fontSize: `${Math.max(10, fontSize * 0.76)}px`,
                  fontWeight: 700,
                  letterSpacing: "0.14em",
                  textTransform: "uppercase",
                  color: "#64748B",
                  marginBottom: "4px",
                }}
              >
                Hồ sơ năng lực
              </p>
              <h1 style={{ fontSize: `${fontSize * 2.25}px`, fontWeight: 800, color: "#0F172A", lineHeight: 1.12, letterSpacing: "-0.025em" }}>
                {p.fullName || "Họ và tên ứng viên"}
              </h1>
              {p.jobTitle && (
                <p style={{ fontSize: `${fontSize * 1.1}px`, fontWeight: 600, color: accent, marginTop: "5px" }}>
                  {p.jobTitle}
                </p>
              )}
            </div>
            {renderAvatar(66)}
          </div>
          {contactItems.length > 0 && (
            <p className="mt-3 flex flex-wrap gap-x-3.5 gap-y-1 text-slate-700" style={{ fontSize: `${contactFontSize}px` }}>
              {contactItems.map((c, idx) => (
                <span key={idx}>
                  {idx > 0 ? "· " : ""}
                  {c.replace(/^https?:\/\//, "")}
                </span>
              ))}
            </p>
          )}
        </header>
        {orderedSections.map((key) => renderSectionContent(key))}
      </article>
    );
  }

  // ==================== 02. OCEAN — Modern Professional (2 Columns + Signature Header) ====================
  if (tpl.key === "ocean") {
    const sidebarSections = orderedSections.filter((k) => sideKeys.has(k));
    const mainSections = orderedSections.filter((k) => !sideKeys.has(k));
    return (
      <article className="cv-a4-sheet flex flex-col" style={sheetStyle}>
        {renderPrintSidebarBg({ side: "left", backgroundColor: "#F8FAFC", borderColor: "#E2E8F0" })}
        {renderPageGuides()}
        {/* Signature Ocean Header */}
        <header
          {...sectionWrapperProps("personal")}
          style={{
            backgroundColor: accent,
            color: "#FFFFFF",
            padding: `${Math.round(padPx * 0.78)}px ${padPx}px`,
          }}
        >
          <div className="flex items-center gap-4">
            {renderAvatar(70, { darkBg: true })}
            <div className="min-w-0 flex-1">
              <h1 style={{ fontSize: `${fontSize * 1.95}px`, fontWeight: 800, lineHeight: 1.15 }}>
                {p.fullName || "Họ và tên ứng viên"}
              </h1>
              {p.jobTitle && (
                <p className="mt-1 text-white/90" style={{ fontSize: `${fontSize * 1.04}px`, fontWeight: 600 }}>
                  {p.jobTitle}
                </p>
              )}
            </div>
          </div>
        </header>

        {/* Balanced 2-Column Grid */}
        <div className="grid flex-1 grid-cols-12">
          <aside
            className="cv-sidebar-col col-span-4 border-r border-slate-200 bg-slate-50/85"
            style={{ padding: `${Math.round(padPx * 0.8)}px ${Math.round(padPx * 0.68)}px` }}
          >
            <div style={{ marginBottom: `${sectionGap}px` }}>
              <h2
                style={{
                  color: accent,
                  borderBottom: `1.5px solid ${accent}30`,
                  paddingBottom: "4px",
                  marginBottom: "8px",
                  fontSize: `${Math.max(10.5, fontSize * 0.88)}px`,
                  fontWeight: 800,
                  textTransform: "uppercase",
                  letterSpacing: "0.09em",
                }}
              >
                Liên hệ
              </h2>
              <div className="space-y-1.5 text-slate-700" style={{ fontSize: `${contactFontSize}px` }}>
                {contactItems.map((c, idx) => (
                  <p key={idx}>{c.replace(/^https?:\/\//, "")}</p>
                ))}
              </div>
            </div>
            {sidebarSections.map((key) => renderSectionContent(key))}
          </aside>
          <div className="col-span-8" style={{ padding: `${Math.round(padPx * 0.8)}px ${padPx}px` }}>
            {mainSections.map((key) => renderSectionContent(key))}
          </div>
        </div>
      </article>
    );
  }

  // ==================== 03. EXECUTIVE — Premium Leadership (Navy & Champagne Sidebar) ====================
  if (tpl.key === "executive") {
    const leftSections = orderedSections.filter((k) => sideKeys.has(k));
    const rightSections = orderedSections.filter((k) => !sideKeys.has(k));
    const champagne = secondary || "#C8A96A";
    return (
      <article className="cv-a4-sheet grid grid-cols-12" style={sheetStyle}>
        {renderPrintSidebarBg({ side: "left", backgroundColor: accent, borderColor: champagne, borderWidth: "3px" })}
        {renderPageGuides()}
        <aside
          className="cv-sidebar-col col-span-4 text-white"
          style={{
            backgroundColor: accent,
            borderRight: `3px solid ${champagne}`,
            padding: `${padPx}px ${Math.round(padPx * 0.72)}px`,
          }}
        >
          <div {...sectionWrapperProps("personal")} style={{ marginBottom: `${sectionGap + 10}px` }}>
            {theme.showAvatar && <div className="mb-4">{renderAvatar(112, { darkBg: true })}</div>}
            <h1 style={{ fontSize: `${fontSize * 1.82}px`, fontWeight: 800, lineHeight: 1.18, letterSpacing: "-0.01em" }}>
              {p.fullName || "Họ và tên"}
            </h1>
            {p.jobTitle && (
              <p className="mt-2" style={{ color: champagne, fontSize: `${fontSize * 1.0}px`, fontWeight: 700, lineHeight: 1.32 }}>
                {p.jobTitle}
              </p>
            )}
            <div
              className="mt-4 space-y-2 border-t border-white/25 pt-3.5 text-white/95"
              style={{ fontSize: `${Math.max(contactFontSize, fontSize * 0.88)}px`, lineHeight: 1.48 }}
            >
              {contactItems.map((c, idx) => (
                <p key={idx}>{c.replace(/^https?:\/\//, "")}</p>
              ))}
            </div>
          </div>
          {leftSections.map((key) => renderSectionContent(key, { dark: true }))}
        </aside>

        <div
          className="col-span-8 bg-white"
          style={{ padding: `${padPx}px ${Math.round(padPx * 1.05)}px`, lineHeight: 1.54 }}
        >
          {rightSections.map((key) => renderSectionContent(key, { headingAccent: accent }))}
        </div>
      </article>
    );
  }

  // ==================== 04. MIDNIGHT — Technology (Navy / White / Cyan) ====================
  if (tpl.key === "midnight") {
    const sideTechKeys = new Set(["skills", "education", "certifications", "languages", "references"]);
    const leftTech = orderedSections.filter((k) => sideTechKeys.has(k));
    const mainTech = orderedSections.filter((k) => !sideTechKeys.has(k));
    const darkNavy = secondary || "#0F172A";
    const sidebarNodes = leftTech.map((key) => renderSectionContent(key, { headingAccent: darkNavy })).filter(Boolean);
    const hasSidebar = sidebarNodes.length > 0;
    return (
      <article className="cv-a4-sheet flex flex-col" style={sheetStyle}>
        {hasSidebar && renderPrintSidebarBg({ side: "right", backgroundColor: "#F8FAFC", borderColor: "#E2E8F0" })}
        {renderPageGuides()}
        {/* Top Tech Banner */}
        <header
          {...sectionWrapperProps("personal")}
          style={{
            backgroundColor: darkNavy,
            color: "#FFFFFF",
            borderBottom: `3px solid ${accent}`,
            padding: `${Math.round(padPx * 0.72)}px ${padPx}px`,
          }}
        >
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <h1 style={{ fontSize: `${fontSize * 1.92}px`, fontWeight: 800, lineHeight: 1.15 }}>
                {p.fullName || "Họ và tên kỹ sư"}
              </h1>
              {p.jobTitle && (
                <p style={{ color: "#67E8F9", fontSize: `${fontSize * 1.0}px`, fontWeight: 700, marginTop: "4px" }}>
                  {p.jobTitle}
                </p>
              )}
              <div className="mt-2.5 flex flex-wrap gap-x-3.5 gap-y-1 text-slate-200" style={{ fontSize: `${contactFontSize}px` }}>
                {contactItems.map((c, idx) => (
                  <span key={idx}>{c.replace(/^https?:\/\//, "")}</span>
                ))}
              </div>
            </div>
            {renderAvatar(68, { darkBg: true })}
          </div>
        </header>

        <div className="grid flex-1 grid-cols-12">
          <div className={hasSidebar ? "col-span-8" : "col-span-12"} style={{ padding: `${Math.round(padPx * 0.8)}px ${padPx}px` }}>
            {mainTech.map((key) => renderSectionContent(key, { headingAccent: accent, pillTech: true }))}
          </div>
          {hasSidebar && (
            <aside
              className="cv-sidebar-col col-span-4 border-l border-slate-200 bg-slate-50/75"
              style={{ padding: `${Math.round(padPx * 0.8)}px ${Math.round(padPx * 0.68)}px` }}
            >
              {sidebarNodes}
            </aside>
          )}
        </div>
      </article>
    );
  }

  // ==================== 05. HORIZON — Fresh Graduate (Teal & White, Zero Empty Gaps) ====================
  if (tpl.key === "horizon") {
    return (
      <article className="cv-a4-sheet" style={sheetStyle}>
        {renderPageGuides()}
        <header
          {...sectionWrapperProps("personal")}
          style={{
            backgroundColor: `${accent}10`,
            borderTop: `5px solid ${accent}`,
            borderBottom: `1px solid ${accent}25`,
            padding: `${Math.round(padPx * 0.78)}px ${padPx}px`,
          }}
        >
          <div className="flex items-center gap-4">
            {renderAvatar(68)}
            <div className="min-w-0 flex-1">
              <h1 style={{ fontSize: `${fontSize * 1.95}px`, fontWeight: 800, color: "#0F172A", lineHeight: 1.15 }}>
                {p.fullName || "Họ và tên sinh viên"}
              </h1>
              {p.jobTitle && (
                <p style={{ fontSize: `${fontSize * 1.02}px`, fontWeight: 700, color: accent, marginTop: "3px" }}>
                  {p.jobTitle}
                </p>
              )}
              {contactItems.length > 0 && (
                <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-slate-600" style={{ fontSize: `${contactFontSize}px` }}>
                  {contactItems.map((c, idx) => (
                    <span key={idx}>
                      {idx > 0 ? "· " : ""}
                      {c.replace(/^https?:\/\//, "")}
                    </span>
                  ))}
                </p>
              )}
            </div>
          </div>
        </header>
        <div style={{ padding: `${Math.round(padPx * 0.82)}px ${padPx}px` }}>
          {orderedSections.map((key) => renderSectionContent(key, { headingAccent: accent, pillTech: true }))}
        </div>
      </article>
    );
  }

  // ==================== 07. BLOSSOM — Editorial Rose & Communications (Centered Blush Header + Asymmetric 2-Col) ====================
  if (tpl.key === "blossom") {
    const sideKeys = new Set(["skills", "languages", "awards", "certifications", "references"]);
    const mainCols = orderedSections.filter((k) => !sideKeys.has(k));
    const sideCols = orderedSections.filter((k) => sideKeys.has(k));
    const blushTint = theme.tintColor || "#FFF7F5";
    return (
      <article className="cv-a4-sheet flex flex-col" style={sheetStyle}>
        {renderPrintSidebarBg({ side: "right", backgroundColor: blushTint, borderColor: `${accent}25` })}
        {renderPageGuides()}
        <header
          {...sectionWrapperProps("personal")}
          className="text-center"
          style={{
            backgroundColor: blushTint,
            borderBottom: `1.5px solid ${secondary || accent}65`,
            padding: `${Math.round(padPx * 0.78)}px ${padPx}px`,
          }}
        >
          <div className="flex flex-col items-center">
            {renderAvatar(88, { fallbackBg: accent })}
            <h1
              style={{
                fontSize: `${fontSize * 2.0}px`,
                fontWeight: 800,
                color: "#1E1B24",
                marginTop: theme.showAvatar ? "10px" : "0px",
                letterSpacing: "-0.015em",
                lineHeight: 1.15,
              }}
            >
              {p.fullName || "Họ và tên ứng viên"}
            </h1>
            {p.jobTitle && (
              <p style={{ fontSize: `${fontSize * 1.02}px`, fontWeight: 600, color: accent, marginTop: "3px" }}>
                {p.jobTitle}
              </p>
            )}
            {contactItems.length > 0 && (
              <p className="mt-2 flex flex-wrap justify-center gap-x-3 gap-y-1 text-slate-700" style={{ fontSize: `${contactFontSize}px` }}>
                {contactItems.map((c, idx) => (
                  <span key={idx}>
                    {idx > 0 ? "• " : ""}
                    {c.replace(/^https?:\/\//, "")}
                  </span>
                ))}
              </p>
            )}
          </div>
        </header>
        <div className="grid flex-1 grid-cols-12">
          <div className="col-span-8" style={{ padding: `${Math.round(padPx * 0.82)}px ${padPx}px` }}>
            {mainCols.map((key) => renderSectionContent(key, { headingAccent: accent, headingStyle: "dot" }))}
          </div>
          <aside
            className="cv-sidebar-col col-span-4 border-l"
            style={{
              borderColor: `${accent}25`,
              backgroundColor: blushTint,
              padding: `${Math.round(padPx * 0.82)}px ${Math.round(padPx * 0.65)}px`,
            }}
          >
            {sideCols.map((key) => renderSectionContent(key, { headingAccent: accent, headingStyle: "dot" }))}
          </aside>
        </div>
      </article>
    );
  }

  // ==================== 08. FOREST — Organic Moss & Education (Moss Header + Sage Left Sidebar) ====================
  if (tpl.key === "forest") {
    const sideKeys = new Set(["skills", "certifications", "languages", "awards", "references"]);
    const mainCols = orderedSections.filter((k) => !sideKeys.has(k));
    const sideCols = orderedSections.filter((k) => sideKeys.has(k));
    const sageTint = theme.tintColor || "#F2F6F0";
    return (
      <article className="cv-a4-sheet flex flex-col" style={sheetStyle}>
        {renderPrintSidebarBg({ side: "left", backgroundColor: sageTint, borderColor: "#E2E8F0" })}
        {renderPageGuides()}
        <header
          {...sectionWrapperProps("personal")}
          style={{
            backgroundColor: accent,
            color: "#FFFFFF",
            borderBottom: `3px solid ${secondary || "#92AD96"}`,
            padding: `${Math.round(padPx * 0.78)}px ${padPx}px`,
          }}
        >
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <h1 style={{ fontSize: `${fontSize * 1.98}px`, fontWeight: 800, color: "#FFFFFF", lineHeight: 1.15 }}>
                {p.fullName || "Họ và tên ứng viên"}
              </h1>
              {p.jobTitle && (
                <p style={{ fontSize: `${fontSize * 1.02}px`, fontWeight: 600, color: "#E2EFE6", marginTop: "3px" }}>
                  {p.jobTitle}
                </p>
              )}
              {contactItems.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-white/90" style={{ fontSize: `${contactFontSize}px` }}>
                  {contactItems.map((c, idx) => (
                    <span key={idx}>
                      {idx > 0 ? "· " : ""}
                      {c.replace(/^https?:\/\//, "")}
                    </span>
                  ))}
                </div>
              )}
            </div>
            {renderAvatar(66, { darkBg: true })}
          </div>
        </header>
        <div className="grid flex-1 grid-cols-12">
          <aside
            className="cv-sidebar-col col-span-4 border-r border-slate-200/80"
            style={{
              backgroundColor: sageTint,
              padding: `${Math.round(padPx * 0.82)}px ${Math.round(padPx * 0.65)}px`,
            }}
          >
            {sideCols.map((key) => renderSectionContent(key, { headingAccent: accent, headingStyle: "pill" }))}
          </aside>
          <div className="col-span-8" style={{ padding: `${Math.round(padPx * 0.82)}px ${padPx}px` }}>
            {mainCols.map((key) => renderSectionContent(key, { headingAccent: accent, headingStyle: "dot" }))}
          </div>
        </div>
      </article>
    );
  }

  // ==================== 09. ATELIER — Creative Studio Editorial (Asymmetric Magazine Header + Portfolio Spotlight) ====================
  if (tpl.key === "atelier") {
    const ink = secondary || "#242424";
    const creamTint = theme.tintColor || "#FAF7F2";
    const sideKeys = new Set(["skills", "education", "languages", "certifications", "awards", "references"]);
    const mainCols = orderedSections.filter((k) => !sideKeys.has(k));
    const sideCols = orderedSections.filter((k) => sideKeys.has(k));
    return (
      <article className="cv-a4-sheet flex flex-col" style={sheetStyle}>
        {renderPrintSidebarBg({ side: "right", backgroundColor: creamTint, borderColor: "#E7E5E4" })}
        {renderPageGuides()}
        <header
          {...sectionWrapperProps("personal")}
          style={{
            backgroundColor: ink,
            color: "#FFFFFF",
            padding: `${Math.round(padPx * 0.82)}px ${padPx}px`,
            borderBottom: `4px solid ${accent}`,
          }}
        >
          <div className="grid grid-cols-12 items-center gap-4">
            <div className="col-span-8 min-w-0">
              <span
                style={{
                  display: "inline-block",
                  backgroundColor: accent,
                  color: "#FFFFFF",
                  fontSize: `${Math.max(10, fontSize * 0.74)}px`,
                  fontWeight: 800,
                  letterSpacing: "0.14em",
                  textTransform: "uppercase",
                  padding: "2px 8px",
                  borderRadius: "4px",
                  marginBottom: "6px",
                }}
              >
                PORTFOLIO · CV
              </span>
              <h1 style={{ fontSize: `${fontSize * 2.25}px`, fontWeight: 900, color: "#FFFFFF", lineHeight: 1.08, letterSpacing: "-0.025em" }}>
                {p.fullName || "Họ và tên ứng viên"}
              </h1>
              {p.jobTitle && (
                <p style={{ fontSize: `${fontSize * 1.02}px`, fontWeight: 500, color: "rgba(255,255,255,0.86)", marginTop: "5px" }}>
                  {p.jobTitle}
                </p>
              )}
            </div>
            <div className="col-span-4 flex flex-col items-end gap-2 text-right">
              {renderAvatar(62, { darkBg: true })}
              {contactItems.length > 0 && (
                <div className="space-y-0.5 text-white/85" style={{ fontSize: `${Math.max(11.5, fontSize * 0.84)}px` }}>
                  {contactItems.slice(0, 4).map((c, idx) => (
                    <p key={idx} className="break-all">{c.replace(/^https?:\/\//, "")}</p>
                  ))}
                </div>
              )}
            </div>
          </div>
        </header>
        <div className="grid flex-1 grid-cols-12">
          <div className="col-span-8 bg-white" style={{ padding: `${Math.round(padPx * 0.82)}px ${padPx}px` }}>
            {mainCols.map((key) => renderSectionContent(key, { headingAccent: accent, headingStyle: "bar", pillTech: true }))}
          </div>
          <aside
            className="cv-sidebar-col col-span-4 border-l border-stone-200"
            style={{ backgroundColor: creamTint, padding: `${Math.round(padPx * 0.82)}px ${Math.round(padPx * 0.65)}px` }}
          >
            {sideCols.map((key) => renderSectionContent(key, { headingAccent: accent, headingStyle: "bar" }))}
          </aside>
        </div>
      </article>
    );
  }

  // ==================== 10. LAVENDER — Modern Violet & Gen Z (Floating Rounded Card Header + Airy 1-Col + Bottom Grid) ====================
  if (tpl.key === "lavender") {
    const bottomKeys = new Set(["skills", "languages", "certifications"]);
    const topSections = orderedSections.filter((k) => !bottomKeys.has(k));
    const bottomSections = orderedSections.filter((k) => bottomKeys.has(k));
    const lavTint = theme.tintColor || "#F8F5FF";
    return (
      <article className="cv-a4-sheet" style={{ ...sheetStyle, padding: `${padPx}px` }}>
        {renderPageGuides()}
        <header
          {...sectionWrapperProps("personal")}
          className="rounded-2xl"
          style={{
            backgroundColor: lavTint,
            border: `1.5px solid ${secondary || accent}70`,
            padding: `${Math.round(padPx * 0.62)}px ${Math.round(padPx * 0.72)}px`,
            marginBottom: `${sectionGap + 4}px`,
          }}
        >
          <div className="flex items-center gap-4">
            {renderAvatar(66, { fallbackBg: accent })}
            <div className="min-w-0 flex-1">
              <h1 style={{ fontSize: `${fontSize * 1.95}px`, fontWeight: 800, color: "#1E1B4B", lineHeight: 1.15 }}>
                {p.fullName || "Họ và tên ứng viên"}
              </h1>
              {p.jobTitle && (
                <p style={{ fontSize: `${fontSize * 1.02}px`, fontWeight: 700, color: accent, marginTop: "3px" }}>
                  {p.jobTitle}
                </p>
              )}
              {contactItems.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5" style={{ fontSize: `${contactFontSize}px` }}>
                  {contactItems.map((c, idx) => (
                    <span key={idx} className="rounded-full bg-white/95 px-2.5 py-0.5 text-slate-700 border border-slate-200/80">
                      {c.replace(/^https?:\/\//, "")}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </header>
        {topSections.map((key) => renderSectionContent(key, { headingAccent: accent, headingStyle: "pill", pillTech: true }))}
        {bottomSections.length > 0 && (
          <div className="grid grid-cols-2 gap-6 pt-1">
            {bottomSections.map((key) => renderSectionContent(key, { headingAccent: accent, headingStyle: "pill" }))}
          </div>
        )}
      </article>
    );
  }

  // ==================== 11. BLUEPRINT — Architectural Technical Grid (Structured Spec Table + Numbered Mono Headings) ====================
  if (tpl.key === "blueprint") {
    const sideKeys = new Set(["skills", "education", "certifications", "languages", "awards", "references"]);
    const mainCols = orderedSections.filter((k) => !sideKeys.has(k));
    const sideCols = orderedSections.filter((k) => sideKeys.has(k));
    const bpTint = theme.tintColor || "#F3F7FF";
    return (
      <article className="cv-a4-sheet flex flex-col" style={sheetStyle}>
        {renderPrintSidebarBg({ side: "right", backgroundColor: bpTint, borderColor: `${accent}25` })}
        {renderPageGuides()}
        <header
          {...sectionWrapperProps("personal")}
          style={{
            borderTop: `5px solid ${accent}`,
            borderBottom: `1.5px solid ${accent}`,
            backgroundColor: bpTint,
            padding: `${Math.round(padPx * 0.72)}px ${padPx}px`,
          }}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <p style={{ fontFamily: "ui-monospace, monospace", fontSize: `${Math.max(10.5, fontSize * 0.78)}px`, color: accent, letterSpacing: "0.12em", fontWeight: 700 }}>
                SPEC // TECHNICAL PROFILE
              </p>
              <h1 style={{ fontSize: `${fontSize * 2.0}px`, fontWeight: 800, color: "#0F172A", lineHeight: 1.15, marginTop: "2px" }}>
                {p.fullName || "Họ và tên kỹ sư"}
              </h1>
              {p.jobTitle && (
                <p style={{ fontSize: `${fontSize * 1.0}px`, fontWeight: 600, color: accent, marginTop: "3px" }}>
                  {p.jobTitle}
                </p>
              )}
            </div>
            {renderAvatar(60, { fallbackBg: accent })}
          </div>
          {contactItems.length > 0 && (
            <div
              className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 border-t pt-2 text-slate-700"
              style={{ borderColor: `${accent}25`, fontFamily: "ui-monospace, monospace", fontSize: `${Math.max(11.5, fontSize * 0.84)}px` }}
            >
              {contactItems.map((c, idx) => (
                <span key={idx} className="truncate">{c.replace(/^https?:\/\//, "")}</span>
              ))}
            </div>
          )}
        </header>
        <div className="grid flex-1 grid-cols-12">
          <div className="col-span-8 bg-white" style={{ padding: `${Math.round(padPx * 0.8)}px ${padPx}px` }}>
            {mainCols.map((key, idx) =>
              renderSectionContent(key, {
                headingAccent: accent,
                headingStyle: "mono",
                indexLabel: `0${idx + 1} //`,
                pillTech: true,
              })
            )}
          </div>
          <aside
            className="cv-sidebar-col col-span-4 border-l"
            style={{
              borderColor: `${accent}25`,
              backgroundColor: bpTint,
              padding: `${Math.round(padPx * 0.8)}px ${Math.round(padPx * 0.65)}px`,
            }}
          >
            {sideCols.map((key, idx) =>
              renderSectionContent(key, {
                headingAccent: accent,
                headingStyle: "mono",
                indexLabel: `S${idx + 1} //`,
              })
            )}
          </aside>
        </div>
      </article>
    );
  }

  // ==================== 12. PRESTIGE — Luxury Editorial Serif (Burgundy & Champagne + Warm Ivory Tint) ====================
  if (tpl.key === "prestige") {
    const champagne = secondary || "#B99968";
    const ivoryTint = theme.tintColor || "#FAF7F3";
    const monoInit = initials(p.fullName || "");
    return (
      <article className="cv-a4-sheet" style={{ ...sheetStyle, backgroundColor: "#FFFFFF", padding: `${padPx}px` }}>
        {renderPageGuides()}
        <header
          {...sectionWrapperProps("personal")}
          className="text-center rounded-sm"
          style={{
            backgroundColor: ivoryTint,
            borderTop: `3px solid ${accent}`,
            borderBottom: `1.5px solid ${champagne}`,
            padding: "16px 20px",
            marginBottom: `${sectionGap + 4}px`,
          }}
        >
          {monoInit && (
            <div
              className="mx-auto mb-2 flex items-center justify-center rounded-full border-2"
              style={{
                width: "38px",
                height: "38px",
                borderColor: champagne,
                color: accent,
                fontSize: "12.5px",
                fontWeight: 700,
                letterSpacing: "0.08em",
              }}
            >
              {monoInit}
            </div>
          )}
          <h1 style={{ fontSize: `${fontSize * 2.15}px`, fontWeight: 700, color: accent, letterSpacing: "0.03em", lineHeight: 1.15 }}>
            {p.fullName || "Họ và tên ứng viên"}
          </h1>
          {p.jobTitle && (
            <p style={{ fontSize: `${fontSize * 1.04}px`, fontStyle: "italic", color: "#57534E", marginTop: "4px", fontWeight: 600 }}>
              {p.jobTitle}
            </p>
          )}
          {contactItems.length > 0 && (
            <p className="mt-2.5 text-stone-700" style={{ fontSize: `${contactFontSize}px` }}>
              {contactItems.map((c) => c.replace(/^https?:\/\//, "")).join("  ·  ")}
            </p>
          )}
        </header>
        {orderedSections.map((key) => renderSectionContent(key, { headingAccent: accent, headingStyle: "double" }))}
      </article>
    );
  }

  // ==================== 06. PURE ATS — Professional Readability (Harvard-Inspired 1 Column) ====================
  return (
    <article className="cv-a4-sheet" style={{ ...sheetStyle, padding: `${padPx}px` }}>
      {renderPageGuides()}
      <header
        {...sectionWrapperProps("personal")}
        className="text-center"
        style={{ borderBottom: "1.5px solid #0F172A", paddingBottom: "12px", marginBottom: `${sectionGap + 4}px` }}
      >
        <h1 style={{ fontSize: `${fontSize * 1.9}px`, fontWeight: 800, color: "#0F172A", letterSpacing: "0.03em", textTransform: "uppercase" }}>
          {p.fullName || "HỌ VÀ TÊN ỨNG VIÊN"}
        </h1>
        {p.jobTitle && (
          <p style={{ fontSize: `${fontSize * 1.02}px`, fontWeight: 600, color: "#334155", marginTop: "3px" }}>
            {p.jobTitle}
          </p>
        )}
        {contactItems.length > 0 && (
          <p className="mt-2 text-slate-700" style={{ fontSize: `${contactFontSize}px` }}>
            {contactItems.map((c) => c.replace(/^https?:\/\//, "")).join("  |  ")}
          </p>
        )}
      </header>
      {orderedSections.map((key) => renderSectionContent(key, { plainAts: true }))}
    </article>
  );
}
