"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  FilePlus2,
  FileText,
  FolderOpen,
  LayoutTemplate,
  Loader2,
  LockKeyhole,
  Plus,
  Search,
  Upload,
  UserRoundCheck,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { apiRequest } from "@/lib/apiClient";
import {
  applyProfileFieldsToCv,
  createSampleCvDocument,
  CV_LAYOUT_FILTERS,
  CV_TEMPLATE_CATEGORIES,
  CV_TEMPLATES_V2,
  CV_TIER_FILTERS,
} from "@/lib/cv-builder-v2";
import { toast, useStore } from "@/lib/store";
import CvTemplateRenderer from "./CvTemplateRenderer";

const PROFILE_PREVIEW_TOGGLES = [
  { key: "personal", label: "Tên & Liên hệ", fields: ["fullName", "email", "phone", "avatarUrl"] },
  { key: "career", label: "Vị trí & Địa điểm", fields: ["jobTitle", "location"] },
  { key: "summary", label: "Giới thiệu", fields: ["summary"] },
  { key: "education", label: "Học vấn", fields: ["education"] },
];

export default function CvTemplateGallery({ backendTemplates = [] }) {
  const session = useStore((s) => s.session);
  const isCandidate = session?.role === "CANDIDATE" && Boolean(session?.accessToken);

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("ALL");
  const [layoutFilter, setLayoutFilter] = useState("ALL");
  const [tierFilter, setTierFilter] = useState("ALL");
  const [cardColors, setCardColors] = useState({});
  const [previewIdx, setPreviewIdx] = useState(null);
  const [previewZoom, setPreviewZoom] = useState(0.78);
  const [createModalOpen, setCreateModalOpen] = useState(false);

  // Personalized Template Preview ("Xem thử CV của bạn" — strictly read-only, no DB writes)
  const [useMyProfile, setUseMyProfile] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileData, setProfileData] = useState(null);
  const [selectedGroups, setSelectedGroups] = useState(() => new Set(["personal", "career", "summary", "education"]));

  const templates = useMemo(() => {
    const backendBySlug = new Map((backendTemplates || []).map((t) => [t.slug, t]));
    return CV_TEMPLATES_V2.map((tpl) => {
      const matched = backendBySlug.get(tpl.key);
      return {
        ...tpl,
        backendId: matched?.id ?? null,
        isPremium: matched ? Boolean(matched.isPremium) : tpl.isPremium,
      };
    });
  }, [backendTemplates]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return templates.filter((t) => {
      if (category !== "ALL" && !t.categories.includes(category)) return false;
      if (layoutFilter !== "ALL" && t.layout !== layoutFilter) return false;
      if (tierFilter === "FREE" && t.isPremium) return false;
      if (tierFilter === "PREMIUM" && !t.isPremium) return false;
      if (q) {
        const hay = `${t.name} ${t.subtitle} ${t.industry} ${t.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [templates, search, category, layoutFilter, tierFilter]);

  const handleToggleMyProfile = async () => {
    if (useMyProfile) {
      setUseMyProfile(false);
      return;
    }
    if (!isCandidate) {
      toast("Hãy đăng nhập tài khoản Ứng viên để xem thử với hồ sơ cá nhân của bạn.", "warning");
      return;
    }
    if (profileData) {
      setUseMyProfile(true);
      return;
    }
    setProfileLoading(true);
    try {
      const [account, candidate] = await Promise.all([
        apiRequest("/api/users/me", { session: { accessToken: session.accessToken } }),
        apiRequest("/api/candidates/me", { session: { accessToken: session.accessToken } }),
      ]);
      setProfileData({ account, candidate });
      setUseMyProfile(true);
    } catch (err) {
      toast(err.message || "Không thể đọc dữ liệu hồ sơ cá nhân.", "danger");
    } finally {
      setProfileLoading(false);
    }
  };

  const renderedDocs = useMemo(() => {
    const selectedFields = [];
    for (const g of PROFILE_PREVIEW_TOGGLES) {
      if (selectedGroups.has(g.key)) selectedFields.push(...g.fields);
    }
    const map = {};
    for (const tpl of templates) {
      let doc = createSampleCvDocument(tpl.key);
      const customPalette = cardColors[tpl.key];
      if (customPalette) {
        doc = {
          ...doc,
          design: {
            ...doc.design,
            theme: {
              ...doc.design.theme,
              accentColor: customPalette.value,
              ...(customPalette.secondary ? { secondaryColor: customPalette.secondary } : {}),
            },
          },
        };
      }
      if (useMyProfile && profileData) {
        doc = applyProfileFieldsToCv(doc, profileData.account, profileData.candidate, selectedFields);
      }
      map[tpl.key] = doc;
    }
    return map;
  }, [templates, cardColors, useMyProfile, profileData, selectedGroups]);

  useEffect(() => {
    if (previewIdx === null) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setPreviewIdx(null);
      else if (e.key === "ArrowLeft") {
        setPreviewIdx((idx) => (idx === null ? null : (idx - 1 + filtered.length) % filtered.length));
      } else if (e.key === "ArrowRight") {
        setPreviewIdx((idx) => (idx === null ? null : (idx + 1) % filtered.length));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewIdx, filtered.length]);

  const activePreview = previewIdx !== null ? filtered[previewIdx] : null;

  const builderHref = (tpl) => {
    const sp = new URLSearchParams({ template: tpl.key });
    if (cardColors[tpl.key]?.value) sp.set("accent", cardColors[tpl.key].value);
    if (useMyProfile) sp.set("source", "profile");
    return `/cv-templates/builder?${sp.toString()}`;
  };

  return (
    <main id="main" className="min-h-[calc(100vh-4rem)] bg-[#F8FAFC] text-slate-900">
      {/* Header */}
      <section className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-bold text-[#1A73A8]">
                <FileText size={13} aria-hidden="true" />
                Bộ sưu tập 12 mẫu CV chuẩn khổ A4
              </span>
              <h1 className="mt-3 text-2xl font-black tracking-tight text-[#12263F] sm:text-4xl">
                Thư viện mẫu CV chuyên nghiệp
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
                12 bố cục biên tập nguyên bản, chọn màu trực tiếp trên từng mẫu, xem thử bằng hồ sơ cá nhân và xuất PDF văn bản sắc nét.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setCreateModalOpen(true)}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#329DD2] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#2388BC] cursor-pointer"
              >
                <Plus size={16} aria-hidden="true" />
                Tạo CV mới
              </button>
              <button
                type="button"
                disabled={profileLoading}
                onClick={handleToggleMyProfile}
                className={`inline-flex min-h-[42px] items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-bold transition-colors cursor-pointer ${
                  useMyProfile
                    ? "border-[#12263F] bg-[#12263F] text-white"
                    : "border-sky-200 bg-sky-50/70 text-[#1A73A8] hover:bg-sky-100/70"
                }`}
              >
                {profileLoading ? (
                  <Loader2 size={15} className="animate-spin" aria-hidden="true" />
                ) : (
                  <UserRoundCheck size={15} aria-hidden="true" />
                )}
                {useMyProfile ? "Đang xem với hồ sơ của bạn" : "Xem thử CV của bạn"}
              </button>
              <Link
                href="/my-jobs?section=cv"
                className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-[#12263F] transition-colors hover:bg-slate-50"
              >
                <FolderOpen size={15} aria-hidden="true" />
                Quản lý CV
              </Link>
            </div>
          </div>

          {/* Personalized Preview Section Controls (when active) */}
          {useMyProfile && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-200 bg-sky-50/60 px-4 py-3 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-extrabold text-[#12263F]">Mục từ hồ sơ đang hiển thị:</span>
                {PROFILE_PREVIEW_TOGGLES.map((g) => {
                  const checked = selectedGroups.has(g.key);
                  return (
                    <label key={g.key} className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-slate-700">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedGroups((prev) => {
                            const next = new Set(prev);
                            if (next.has(g.key)) next.delete(g.key);
                            else next.add(g.key);
                            return next;
                          })
                        }
                        className="size-3.5 accent-[#329DD2]"
                      />
                      {g.label}
                    </label>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => setUseMyProfile(false)}
                className="font-bold text-[#1A73A8] hover:underline cursor-pointer"
              >
                Quay lại CV minh họa
              </button>
            </div>
          )}

          {/* Filter & Search Bar */}
          <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div
              role="tablist"
              aria-label="Lọc mẫu CV theo phong cách"
              className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0"
            >
              {CV_TEMPLATE_CATEGORIES.map((cat) => {
                const active = category === cat.key;
                return (
                  <button
                    key={cat.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setCategory(cat.key);
                      setPreviewIdx(null);
                    }}
                    className={`inline-flex min-h-[38px] shrink-0 items-center whitespace-nowrap rounded-full border px-4 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? "border-[#12263F] bg-[#12263F] text-white"
                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-[#12263F]"
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[180px] sm:flex-none sm:w-52">
                <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm tên mẫu, ngành…"
                  aria-label="Tìm mẫu CV theo tên hoặc ngành"
                  className="min-h-[38px] w-full rounded-full border border-slate-200 bg-slate-50/70 pl-9 pr-3 text-xs font-medium text-slate-900 outline-none focus:border-[#329DD2] focus:bg-white"
                />
              </div>

              <select
                value={layoutFilter}
                onChange={(e) => setLayoutFilter(e.target.value)}
                aria-label="Lọc theo bố cục cột"
                className="h-[38px] rounded-full border border-slate-200 bg-white px-3.5 py-0 text-xs font-bold leading-none text-slate-700 outline-none focus:border-[#329DD2]"
              >
                {CV_LAYOUT_FILTERS.map((l) => (
                  <option key={l.key} value={l.key}>
                    {l.label}
                  </option>
                ))}
              </select>

              <select
                value={tierFilter}
                onChange={(e) => setTierFilter(e.target.value)}
                aria-label="Lọc theo quyền lợi"
                className="h-[38px] rounded-full border border-slate-200 bg-white px-3.5 py-0 text-xs font-bold leading-none text-slate-700 outline-none focus:border-[#329DD2]"
              >
                {CV_TIER_FILTERS.map((t) => (
                  <option key={t.key} value={t.key}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </section>

      {/* Template Grid */}
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
            <p className="text-base font-bold text-[#12263F]">Không tìm thấy mẫu CV phù hợp bộ lọc</p>
            <p className="mt-1 text-sm text-slate-500">
              Thử đặt lại bộ lọc để xem đầy đủ 12 mẫu trong bộ sưu tập CV Builder V2.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setCategory("ALL");
                setLayoutFilter("ALL");
                setTierFilter("ALL");
              }}
              className="mt-4 inline-flex min-h-[40px] items-center rounded-full bg-[#329DD2] px-5 text-xs font-bold text-white hover:bg-[#2388BC] cursor-pointer"
            >
              Xem tất cả 12 mẫu CV
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((tpl, idx) => {
              const selectedHex = cardColors[tpl.key]?.value || tpl.defaultTheme.accentColor;
              return (
                <article
                  key={tpl.key}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-1 hover:border-sky-300 hover:shadow-lg motion-reduce:hover:translate-y-0"
                >
                  {/* Live A4 Thumbnail Container */}
                  <div className="relative overflow-hidden border-b border-slate-100 bg-slate-100/80 px-4 pb-4 pt-3">
                    <div className="mb-2.5 flex items-center justify-between">
                      <span className="inline-flex rounded-full border border-slate-200/80 bg-white px-2.5 py-0.5 text-[10px] font-bold text-[#12263F] shadow-2xs">
                        {tpl.badge}
                      </span>
                    </div>
                    <div className="relative mx-auto aspect-[210/297] w-full max-w-[285px] overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
                      <div
                        className="pointer-events-none origin-top-left select-none"
                        style={{
                          width: "794px",
                          transform: "scale(0.358)",
                        }}
                        aria-hidden="true"
                      >
                        <CvTemplateRenderer doc={renderedDocs[tpl.key]} />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setPreviewIdx(idx)}
                      className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#12263F]/90 px-3.5 py-1.5 text-xs font-bold text-white shadow-md backdrop-blur-xs opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-visible:opacity-100 absolute bottom-3 right-3 cursor-pointer"
                    >
                      <Eye size={13} aria-hidden="true" />
                      Xem trước
                    </button>
                  </div>

                  {/* Card Meta + Quick Color Swatches + Actions */}
                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <h2 className="text-base font-black tracking-tight text-[#12263F]">{tpl.name}</h2>
                          <p className="text-[11px] font-semibold text-[#1A73A8]">{tpl.subtitle}</p>
                        </div>
                        {tpl.isPremium ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-800 border border-amber-200">
                            <LockKeyhole size={10} aria-hidden="true" />
                            Premium
                          </span>
                        ) : (
                          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                            Miễn phí
                          </span>
                        )}
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-slate-500">{tpl.description}</p>

                      {/* Quick Color Swatches on Card */}
                      <div className="mt-3 flex items-center gap-1.5" aria-label={`Chọn nhanh màu cho mẫu ${tpl.name}`}>
                        {tpl.palettes.map((pal) => {
                          const isSelected = selectedHex === pal.value;
                          return (
                            <button
                              key={pal.value}
                              type="button"
                              title={pal.name || pal.value}
                              aria-label={`Chọn bảng màu ${pal.name || pal.value} cho mẫu ${tpl.name}`}
                              aria-pressed={isSelected}
                              onClick={() => setCardColors((prev) => ({ ...prev, [tpl.key]: pal }))}
                              className={`flex size-5 items-center justify-center rounded-full border transition-transform cursor-pointer ${
                                isSelected ? "scale-115 border-[#12263F] ring-2 ring-sky-200" : "border-white shadow-2xs hover:scale-110"
                              }`}
                              style={{ backgroundColor: pal.value }}
                            >
                              {isSelected && <Check size={10} className="text-white" aria-hidden="true" />}
                            </button>
                          );
                        })}
                        <span className="ml-1 truncate text-[10px] font-medium text-slate-400">{tpl.industry}</span>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-4">
                      <button
                        type="button"
                        onClick={() => setPreviewIdx(idx)}
                        className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer"
                      >
                        <Eye size={14} aria-hidden="true" />
                        Xem trước
                      </button>
                      {tpl.isPremium ? (
                        <Link
                          href="/pricing"
                          className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-full bg-amber-500 px-3.5 text-xs font-bold text-white transition-colors hover:bg-amber-600"
                        >
                          <LockKeyhole size={13} aria-hidden="true" />
                          Nâng cấp
                        </Link>
                      ) : (
                        <Link
                          href={builderHref(tpl)}
                          className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-full bg-[#329DD2] px-3.5 text-xs font-bold text-white transition-colors hover:bg-[#2388BC]"
                        >
                          Dùng mẫu này
                          <ArrowRight size={13} aria-hidden="true" />
                        </Link>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <p className="mt-6 text-center text-xs text-slate-400">
          {useMyProfile
            ? "Đang xem thử trực tiếp từ hồ sơ cá nhân của bạn — chưa tạo bản ghi CV nào cho tới khi bạn xác nhận lưu."
            : "Các mẫu sử dụng nội dung minh họa hư cấu phù hợp từng ngành nghề, không chứa dữ liệu của người dùng thật."}
        </p>
      </section>

      {/* CREATE CV ENTRY MODAL */}
      {createModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[1.5px]"
          role="dialog"
          aria-modal="true"
          aria-label="Chọn cách khởi tạo CV mới"
          onClick={() => setCreateModalOpen(false)}
        >
          <div
            className="tvn-scale-in w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-extrabold text-[#12263F]">Tạo CV mới</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Chọn cách bắt đầu nhanh nhất phù hợp với nhu cầu của bạn.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                aria-label="Đóng hộp thoại tạo CV"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <Link
                href="/cv-templates/builder?source=profile&template=midnight"
                className="flex items-start gap-3 rounded-xl border border-sky-200 bg-sky-50/50 p-3.5 transition-colors hover:border-[#329DD2] hover:bg-sky-50"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#329DD2] text-white">
                  <UserRoundCheck size={18} aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-extrabold text-[#12263F]">Tạo từ hồ sơ cá nhân</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                    Chọn các mục từ Hồ sơ ứng viên để tự động điền nhanh vào CV.
                  </p>
                </div>
              </Link>

              <Link
                href="/cv-templates/builder?mode=blank&template=ivory"
                className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 transition-colors hover:border-[#329DD2] hover:bg-slate-50"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-[#12263F]">
                  <FilePlus2 size={18} aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-extrabold text-[#12263F]">Bắt đầu CV trống</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                    Tự nhập toàn bộ nội dung từ đầu trên bố cục chuẩn A4.
                  </p>
                </div>
              </Link>

              <Link
                href="/my-jobs?section=cv#cv"
                className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 transition-colors hover:border-[#329DD2] hover:bg-slate-50"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                  <Copy size={17} aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-extrabold text-[#12263F]">Chỉnh sửa / Nhân bản CV cũ</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                    Mở CV đã lưu trong tài khoản và lưu thành bản sao mới.
                  </p>
                </div>
              </Link>

              <Link
                href="/my-jobs?section=cv#cv"
                className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 transition-colors hover:border-[#329DD2] hover:bg-slate-50"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <Upload size={17} aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-extrabold text-[#12263F]">Tải lên CV PDF có sẵn</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                    Tải trực tiếp tệp PDF sẵn có để dùng ngay khi ứng tuyển.
                  </p>
                </div>
              </Link>
            </div>

            <button
              type="button"
              onClick={() => setCreateModalOpen(false)}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 py-2.5 text-xs font-bold text-[#1A73A8] hover:border-[#329DD2] hover:bg-sky-50/50 cursor-pointer"
            >
              <LayoutTemplate size={14} aria-hidden="true" />
              Hoặc chọn 1 trong 12 mẫu CV trực tiếp ở thư viện bên dưới
            </button>
          </div>
        </div>
      )}

      {/* TEMPLATE PREVIEW MODAL */}
      {activePreview && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-slate-950/70 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label={`Xem trước mẫu CV ${activePreview.name}`}
          onClick={() => setPreviewIdx(null)}
        >
          <div
            className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#0F1E33] px-4 py-3 text-white sm:px-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setPreviewIdx((idx) => (idx === null ? null : (idx - 1 + filtered.length) % filtered.length))}
                aria-label="Mẫu trước"
                className="flex size-9 items-center justify-center rounded-full border border-white/15 bg-white/5 hover:bg-white/15 cursor-pointer"
              >
                <ChevronLeft size={18} aria-hidden="true" />
              </button>
              <div>
                <h2 className="text-sm font-extrabold">
                  {activePreview.name} — {activePreview.subtitle}
                </h2>
                <p className="text-[11px] text-slate-300">
                  Mẫu {previewIdx + 1} / {filtered.length} · {useMyProfile ? "Dữ liệu hồ sơ của bạn" : "Dữ liệu minh họa khổ A4"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewIdx((idx) => (idx === null ? null : (idx + 1) % filtered.length))}
                aria-label="Mẫu tiếp theo"
                className="flex size-9 items-center justify-center rounded-full border border-white/15 bg-white/5 hover:bg-white/15 cursor-pointer"
              >
                <ChevronRight size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <div className="hidden sm:flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2 py-1 text-xs">
                <button
                  type="button"
                  onClick={() => setPreviewZoom((z) => Math.max(0.5, +(z - 0.1).toFixed(2)))}
                  aria-label="Thu nhỏ"
                  className="p-1 hover:text-sky-300 cursor-pointer"
                >
                  <ZoomOut size={15} aria-hidden="true" />
                </button>
                <span className="w-11 text-center font-bold">{Math.round(previewZoom * 100)}%</span>
                <button
                  type="button"
                  onClick={() => setPreviewZoom((z) => Math.min(1.15, +(z + 0.1).toFixed(2)))}
                  aria-label="Phóng to"
                  className="p-1 hover:text-sky-300 cursor-pointer"
                >
                  <ZoomIn size={15} aria-hidden="true" />
                </button>
              </div>

              {!activePreview.isPremium && (
                <Link
                  href={builderHref(activePreview)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#329DD2] px-4 text-xs font-bold text-white hover:bg-[#2388BC]"
                >
                  Sử dụng mẫu này
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              )}

              <button
                type="button"
                onClick={() => setPreviewIdx(null)}
                aria-label="Đóng xem trước"
                className="flex size-9 items-center justify-center rounded-full border border-white/15 bg-white/5 hover:bg-white/15 cursor-pointer"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-auto p-4 sm:p-8" onClick={(e) => e.stopPropagation()}>
            <div className="mx-auto origin-top shadow-2xl transition-transform duration-150" style={{ width: `${Math.round(794 * previewZoom)}px` }}>
              <div style={{ width: "794px", transform: `scale(${previewZoom})`, transformOrigin: "top left" }}>
                <CvTemplateRenderer doc={renderedDocs[activePreview.key]} />
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
