// CV Builder V2 — Premium 12-Template Collection (FE4.4B), WCAG Contrast, Avatar Controls, Undo/Redo & Profile Bridge
import { isPersistableAvatarUrl, isPrivateCvPortraitUrl } from "./cv-photo-studio.js";

export const CV_TEMPLATE_CATEGORIES = [
  { key: "ALL", label: "Tất cả" },
  { key: "MINIMAL", label: "Tối giản" },
  { key: "MODERN", label: "Hiện đại" },
  { key: "CREATIVE", label: "Sáng tạo" },
  { key: "PROFESSIONAL", label: "Chuyên nghiệp" },
  { key: "TECH", label: "Công nghệ" },
  { key: "STUDENT", label: "Sinh viên" },
];

export const CV_LAYOUT_FILTERS = [
  { key: "ALL", label: "Mọi bố cục" },
  { key: "ONE_COL", label: "1 cột" },
  { key: "TWO_COL", label: "2 cột" },
];

export const CV_TIER_FILTERS = [
  { key: "ALL", label: "Tất cả" },
  { key: "FREE", label: "Miễn phí" },
  { key: "PREMIUM", label: "Premium" },
];

// Backward-compatible aliases from earlier FE4.4A keys
export const TEMPLATE_KEY_ALIASES = {
  "minimal-pro": "ivory",
  "modern-developer": "midnight",
  "executive-navy": "executive",
  "fresh-graduate": "horizon",
  "creative-studio": "ocean",
  "ats-standard": "pure-ats",
};

const RAW_CV_TEMPLATES_V2 = [
  {
    key: "ivory",
    name: "IVORY",
    subtitle: "Minimal Professional",
    description: "Một cột nền trắng thanh lịch, phân cấp tên và chức danh rõ ràng với thanh nhấn mảnh biên tập — khác biệt hoàn toàn với ATS thuần văn bản.",
    layout: "ONE_COL",
    industry: "Kinh doanh · Phân tích · Quản trị",
    categories: ["FREE", "MINIMAL", "PROFESSIONAL"],
    badge: "Tối giản · 1 cột",
    isPremium: false,
    palettes: [
      { name: "Than chì cổ điển", value: "#1E293B" },
      { name: "Navy thanh lịch", value: "#12263F" },
      { name: "Xanh ngọc trầm", value: "#0F766E" },
      { name: "Nâu Espresso", value: "#5C4033" },
      { name: "Xám đá Slate", value: "#334155" },
    ],
    defaultTheme: {
      accentColor: "#1E293B",
      secondaryColor: "#64748B",
      fontFamily: "Manrope",
      fontSize: 13.5,
      lineHeight: 1.5,
      sectionSpacing: 13,
      pageMargin: 14,
      showAvatar: false,
      avatarShape: "circle",
      avatarZoom: 1,
      avatarPosX: 50,
      avatarPosY: 50,
      preset: "balanced",
    },
    defaultOrder: ["summary", "experience", "education", "skills", "projects", "certifications", "languages", "awards", "activities", "references", "custom"],
  },
  {
    key: "ocean",
    name: "OCEAN",
    subtitle: "Modern Professional",
    description: "Hai cột cân đối với sắc xanh biển hiện đại, header có nhận diện riêng, avatar tùy chọn và sidebar thông tin cá nhân, kỹ năng, ngoại ngữ.",
    layout: "TWO_COL",
    industry: "Sản phẩm · Marketing · Doanh nghiệp",
    categories: ["FREE", "MODERN", "PROFESSIONAL"],
    badge: "Hiện đại · 2 cột",
    isPremium: false,
    palettes: [
      { name: "Xanh đại dương", value: "#1D6FA5" },
      { name: "Xanh Tìm Việc Nhanh", value: "#2589BD" },
      { name: "Xanh Indigo", value: "#3730A3" },
      { name: "Xanh cổ vịt", value: "#0E7490" },
      { name: "Navy hiện đại", value: "#1E3A5F" },
    ],
    defaultTheme: {
      accentColor: "#1D6FA5",
      secondaryColor: "#E0F2FE",
      fontFamily: "Be Vietnam Pro",
      fontSize: 13,
      lineHeight: 1.5,
      sectionSpacing: 15,
      pageMargin: 14,
      showAvatar: true,
      avatarShape: "rounded",
      avatarZoom: 1,
      avatarPosX: 50,
      avatarPosY: 50,
      preset: "balanced",
    },
    defaultOrder: ["summary", "experience", "projects", "education", "skills", "languages", "certifications", "awards", "activities", "references", "custom"],
  },
  {
    key: "executive",
    name: "EXECUTIVE",
    subtitle: "Premium Leadership",
    description: "Phối màu Navy & Champagne sang trọng, sidebar đậm tạo chiều sâu, bố cục ưu tiên kinh nghiệm lãnh đạo và thành tích nổi bật.",
    layout: "TWO_COL",
    industry: "Quản lý · Tài chính · Kinh doanh",
    categories: ["FREE", "PROFESSIONAL"],
    badge: "Lãnh đạo · 2 cột",
    isPremium: false,
    palettes: [
      { name: "Navy & Champagne", value: "#12263F", secondary: "#C8A96A" },
      { name: "Đen than & Vàng đồng", value: "#1C1917", secondary: "#C8A96A" },
      { name: "Xanh rừng & Kem", value: "#143D33", secondary: "#D4B982" },
      { name: "Rượu vang & Champagne", value: "#4C1D24", secondary: "#D6B77C" },
      { name: "Xanh hoàng gia", value: "#1E2952", secondary: "#93C5FD" },
    ],
    defaultTheme: {
      accentColor: "#12263F",
      secondaryColor: "#C8A96A",
      fontFamily: "Manrope",
      fontSize: 13.5,
      lineHeight: 1.52,
      sectionSpacing: 16,
      pageMargin: 14,
      showAvatar: true,
      avatarShape: "rounded",
      avatarZoom: 1,
      avatarPosX: 50,
      avatarPosY: 50,
      preset: "balanced",
    },
    defaultOrder: ["summary", "experience", "awards", "education", "skills", "projects", "certifications", "languages", "activities", "references", "custom"],
  },
  {
    key: "midnight",
    name: "MIDNIGHT",
    subtitle: "Technology",
    description: "Thiết kế dành riêng cho lập trình viên với Navy, trắng và Cyan. Nổi bật mục Dự án, GitHub, portfolio và công nghệ phân nhóm rõ ràng.",
    layout: "TWO_COL",
    industry: "Công nghệ · Lập trình · Dữ liệu",
    categories: ["FREE", "TECH", "MODERN"],
    badge: "Công nghệ · 2 cột",
    isPremium: false,
    palettes: [
      { name: "Navy & Cyan", value: "#0891B2", secondary: "#0F172A" },
      { name: "Slate & Xanh điện", value: "#2563EB", secondary: "#0F172A" },
      { name: "Slate & Ngọc bích", value: "#059669", secondary: "#0F172A" },
      { name: "Slate & Tím Indigo", value: "#4F46E5", secondary: "#0F172A" },
      { name: "Than chì & Xanh biển", value: "#0284C7", secondary: "#1E293B" },
    ],
    defaultTheme: {
      accentColor: "#0891B2",
      secondaryColor: "#0F172A",
      fontFamily: "Inter",
      fontSize: 13,
      lineHeight: 1.48,
      sectionSpacing: 14,
      pageMargin: 14,
      showAvatar: true,
      avatarShape: "rounded",
      avatarZoom: 1,
      avatarPosX: 50,
      avatarPosY: 50,
      preset: "balanced",
    },
    defaultOrder: ["summary", "projects", "experience", "skills", "education", "certifications", "languages", "awards", "activities", "references", "custom"],
  },
  {
    key: "horizon",
    name: "HORIZON",
    subtitle: "Fresh Graduate",
    description: "Xanh ngọc và trắng trẻ trung, ưu tiên Học vấn, Dự án, Kỹ năng và Hoạt động — bố cục gọn gàng ngay cả khi chưa có nhiều kinh nghiệm.",
    layout: "ONE_COL",
    industry: "Sinh viên · Thực tập · Fresher",
    categories: ["FREE", "STUDENT", "MODERN"],
    badge: "Sinh viên · 1 cột",
    isPremium: false,
    palettes: [
      { name: "Xanh ngọc Horizon", value: "#0F766E" },
      { name: "Xanh biển tươi", value: "#0284C7" },
      { name: "Indigo trẻ trung", value: "#4338CA" },
      { name: "Xanh lá trầm", value: "#15803D" },
      { name: "Navy năng động", value: "#1E3A8A" },
    ],
    defaultTheme: {
      accentColor: "#0F766E",
      secondaryColor: "#F0FDFA",
      fontFamily: "Be Vietnam Pro",
      fontSize: 13.5,
      lineHeight: 1.5,
      sectionSpacing: 15,
      pageMargin: 15,
      showAvatar: true,
      avatarShape: "circle",
      avatarZoom: 1,
      avatarPosX: 50,
      avatarPosY: 50,
      preset: "balanced",
    },
    defaultOrder: ["summary", "education", "projects", "skills", "experience", "activities", "certifications", "awards", "languages", "references", "custom"],
  },
  {
    key: "pure-ats",
    name: "PURE ATS",
    subtitle: "Professional Readability",
    description: "Một cột lấy cảm hứng từ chuẩn Harvard, thứ tự văn bản logic, không phụ thuộc ảnh hay icon, giữ nguyên văn bản có thể chọn khi xuất PDF.",
    layout: "ONE_COL",
    industry: "Đa ngành · Tập đoàn · Kỹ thuật",
    categories: ["FREE", "MINIMAL", "PROFESSIONAL"],
    badge: "Chuẩn văn bản · 1 cột",
    isPremium: false,
    palettes: [
      { name: "Đen chuẩn mực", value: "#0F172A" },
      { name: "Xám than đậm", value: "#1F2937" },
      { name: "Navy tối giản", value: "#1E3A5F" },
      { name: "Xanh rừng đậm", value: "#14532D" },
    ],
    defaultTheme: {
      accentColor: "#0F172A",
      secondaryColor: "#334155",
      fontFamily: "Inter",
      fontSize: 13.5,
      lineHeight: 1.48,
      sectionSpacing: 14,
      pageMargin: 16,
      showAvatar: false,
      avatarShape: "square",
      avatarZoom: 1,
      avatarPosX: 50,
      avatarPosY: 50,
      preset: "compact",
    },
    defaultOrder: ["summary", "experience", "education", "skills", "projects", "certifications", "languages", "awards", "activities", "references", "custom"],
  },
  {
    key: "blossom",
    name: "BLOSSOM",
    subtitle: "Editorial Rose & Communications",
    description: "Thanh lịch, mềm mại với sắc hồng tro và nền phấn ấm, avatar tròn tùy chọn, bố cục bất đối xứng nhẹ — lý tưởng cho Nhân sự, Marketing và Truyền thông.",
    layout: "TWO_COL",
    industry: "Marketing · Nhân sự · Truyền thông",
    categories: ["FREE", "CREATIVE", "MODERN"],
    badge: "Sáng tạo · 2 cột",
    isPremium: false,
    palettes: [
      { name: "Hồng tro Blossom", value: "#A75D6A", secondary: "#D9A6A9" },
      { name: "Hồng rượu trầm", value: "#9D174D", secondary: "#FBCFE8" },
      { name: "San hô ấm", value: "#BC542F", secondary: "#FDBA74" },
      { name: "Tím mận dịu", value: "#7E22CE", secondary: "#E9D5FF" },
      { name: "Xanh ngọc trầm", value: "#0F766E", secondary: "#99F6E4" },
    ],
    defaultTheme: {
      accentColor: "#A75D6A",
      secondaryColor: "#D9A6A9",
      tintColor: "#FFF7F5",
      fontFamily: "Be Vietnam Pro",
      fontSize: 13.5,
      lineHeight: 1.52,
      sectionSpacing: 15,
      pageMargin: 14,
      showAvatar: true,
      avatarShape: "circle",
      avatarZoom: 1,
      avatarPosX: 50,
      avatarPosY: 50,
      preset: "balanced",
    },
    defaultOrder: ["summary", "experience", "projects", "education", "skills", "languages", "awards", "certifications", "activities", "references", "custom"],
  },
  {
    key: "forest",
    name: "FOREST",
    subtitle: "Organic Moss & Education",
    description: "Trưởng thành và tự nhiên với header xanh rêu trầm, trục dọc rõ ràng cùng timeline kinh nghiệm tinh tế — phù hợp Chuyên viên Đào tạo, Giáo dục và Nhân sự.",
    layout: "TWO_COL",
    industry: "Đào tạo · Giáo dục · Nhân sự",
    categories: ["FREE", "PROFESSIONAL", "MODERN"],
    badge: "Tự nhiên · 2 cột",
    isPremium: false,
    palettes: [
      { name: "Xanh rêu Forest", value: "#335C4A", secondary: "#92AD96" },
      { name: "Lục bảo đậm", value: "#14532D", secondary: "#86EFAC" },
      { name: "Xanh ngọc bích", value: "#115E59", secondary: "#5EEAD4" },
      { name: "Navy trầm", value: "#1E3A5F", secondary: "#93C5FD" },
      { name: "Nâu ô liu", value: "#3F6212", secondary: "#BEF264" },
    ],
    defaultTheme: {
      accentColor: "#335C4A",
      secondaryColor: "#92AD96",
      tintColor: "#F2F6F0",
      fontFamily: "Manrope",
      fontSize: 13.5,
      lineHeight: 1.52,
      sectionSpacing: 15,
      pageMargin: 14,
      showAvatar: true,
      avatarShape: "rounded",
      avatarZoom: 1,
      avatarPosX: 50,
      avatarPosY: 50,
      preset: "balanced",
    },
    defaultOrder: ["summary", "experience", "education", "projects", "skills", "certifications", "languages", "awards", "activities", "references", "custom"],
  },
  {
    key: "atelier",
    name: "ATELIER",
    subtitle: "Creative Studio Editorial",
    description: "Bố cục biên tập tạp chí bất đối xứng với sắc cam đất Terracotta và nền kem ấm, phân cấp Portfolio & Dự án riêng biệt cho UI/UX và Brand Designer.",
    layout: "TWO_COL",
    industry: "UI/UX Designer · Brand · Sáng tạo",
    categories: ["FREE", "CREATIVE", "MODERN"],
    badge: "Studio · 2 cột",
    isPremium: false,
    palettes: [
      { name: "Cam đất Terracotta", value: "#BC542F", secondary: "#242424" },
      { name: "Đỏ son Editorial", value: "#B91C1C", secondary: "#242424" },
      { name: "Xanh Cobalt Studio", value: "#1D4ED8", secondary: "#1E293B" },
      { name: "Vàng hổ phách", value: "#B45309", secondary: "#1C1917" },
      { name: "Tím Iris sáng tạo", value: "#6D28D9", secondary: "#18181B" },
    ],
    defaultTheme: {
      accentColor: "#BC542F",
      secondaryColor: "#242424",
      tintColor: "#FAF7F2",
      fontFamily: "Manrope",
      fontSize: 13.5,
      lineHeight: 1.5,
      sectionSpacing: 15,
      pageMargin: 14,
      showAvatar: true,
      avatarShape: "square",
      avatarZoom: 1,
      avatarPosX: 50,
      avatarPosY: 50,
      preset: "balanced",
    },
    defaultOrder: ["summary", "projects", "experience", "skills", "education", "awards", "languages", "certifications", "activities", "references", "custom"],
  },
  {
    key: "lavender",
    name: "LAVENDER",
    subtitle: "Modern Violet & Gen Z",
    description: "Trẻ trung và nhẹ nhàng với sắc tím oải hương, avatar bo góc hiện đại và tiêu đề mục nổi bật — tối ưu Học vấn, Dự án, Hoạt động cho Sinh viên và Content Creator.",
    layout: "ONE_COL",
    industry: "Sinh viên · Truyền thông · Content",
    categories: ["FREE", "CREATIVE", "STUDENT"],
    badge: "Trẻ trung · 1 cột",
    isPremium: false,
    palettes: [
      { name: "Tím Lavender", value: "#6952A3", secondary: "#B9A7E1" },
      { name: "Tím Indigo", value: "#4F46E5", secondary: "#A5B4FC" },
      { name: "Hồng tím Orchid", value: "#86198F", secondary: "#F0ABFC" },
      { name: "Xanh biển sáng", value: "#0284C7", secondary: "#7DD3FC" },
      { name: "Xanh ngọc tươi", value: "#0D9488", secondary: "#5EEAD4" },
    ],
    defaultTheme: {
      accentColor: "#6952A3",
      secondaryColor: "#B9A7E1",
      tintColor: "#F8F5FF",
      fontFamily: "Be Vietnam Pro",
      fontSize: 13.5,
      lineHeight: 1.52,
      sectionSpacing: 14,
      pageMargin: 15,
      showAvatar: true,
      avatarShape: "rounded",
      avatarZoom: 1,
      avatarPosX: 50,
      avatarPosY: 50,
      preset: "balanced",
    },
    defaultOrder: ["summary", "education", "projects", "experience", "activities", "skills", "languages", "certifications", "awards", "references", "custom"],
  },
  {
    key: "blueprint",
    name: "BLUEPRINT",
    subtitle: "Architectural Technical Grid",
    description: "Lưới kỹ thuật chính xác với sắc xanh bản vẽ Cobalt, phân nhóm kỹ năng công nghệ và nổi bật dự án dữ liệu có số liệu minh họa — cho Data Analyst & Data Engineer.",
    layout: "TWO_COL",
    industry: "Data Analyst · Data Engineer · Kỹ thuật",
    categories: ["FREE", "TECH", "PROFESSIONAL"],
    badge: "Kỹ thuật · 2 cột",
    isPremium: false,
    palettes: [
      { name: "Xanh bản vẽ Cobalt", value: "#1949A1", secondary: "#5689D8" },
      { name: "Xanh thép Steel", value: "#1E40AF", secondary: "#60A5FA" },
      { name: "Xanh Cyan kỹ thuật", value: "#0E7490", secondary: "#22D3EE" },
      { name: "Xám chì Graphite", value: "#334155", secondary: "#94A3B8" },
      { name: "Xanh đậm Navy", value: "#0F172A", secondary: "#64748B" },
    ],
    defaultTheme: {
      accentColor: "#1949A1",
      secondaryColor: "#5689D8",
      tintColor: "#F3F7FF",
      fontFamily: "Inter",
      fontSize: 13.5,
      lineHeight: 1.5,
      sectionSpacing: 14,
      pageMargin: 14,
      showAvatar: false,
      avatarShape: "square",
      avatarZoom: 1,
      avatarPosX: 50,
      avatarPosY: 50,
      preset: "balanced",
    },
    defaultOrder: ["summary", "experience", "projects", "skills", "education", "certifications", "languages", "awards", "activities", "references", "custom"],
  },
  {
    key: "prestige",
    name: "PRESTIGE",
    subtitle: "Luxury Editorial Serif",
    description: "Sang trọng cổ điển hiện đại với sắc Burgundy & Champagne, typography Serif Lora tinh tế, bố cục ưu tiên thành tích cho Tài chính và Quản lý kinh doanh.",
    layout: "ONE_COL",
    industry: "Tài chính · Quản lý kinh doanh · Pháp chế",
    categories: ["FREE", "MINIMAL", "PROFESSIONAL"],
    badge: "Sang trọng · 1 cột",
    isPremium: false,
    palettes: [
      { name: "Burgundy & Champagne", value: "#762D42", secondary: "#B99968" },
      { name: "Navy & Champagne", value: "#1E293B", secondary: "#B99968" },
      { name: "Than chì & Vàng đồng", value: "#292524", secondary: "#B45309" },
      { name: "Xanh rừng & Kem", value: "#14532D", secondary: "#B99968" },
      { name: "Đen mun cổ điển", value: "#1C1917", secondary: "#78716C" },
    ],
    defaultTheme: {
      accentColor: "#762D42",
      secondaryColor: "#B99968",
      tintColor: "#FAF7F3",
      fontFamily: "Lora",
      fontSize: 13.8,
      lineHeight: 1.54,
      sectionSpacing: 15,
      pageMargin: 16,
      showAvatar: false,
      avatarShape: "circle",
      avatarZoom: 1,
      avatarPosX: 50,
      avatarPosY: 50,
      preset: "balanced",
    },
    defaultOrder: ["summary", "experience", "awards", "education", "skills", "certifications", "languages", "projects", "activities", "references", "custom"],
  },
];

// Visual rhythm order for Gallery: avoids clustering Navy/White templates in Row 1
const GALLERY_VISUAL_ORDER = [
  "horizon",
  "executive",
  "blossom",
  "midnight",
  "atelier",
  "ivory",
  "forest",
  "ocean",
  "lavender",
  "blueprint",
  "prestige",
  "pure-ats",
];

export const CV_TEMPLATES_V2 = GALLERY_VISUAL_ORDER.map((k) =>
  RAW_CV_TEMPLATES_V2.find((t) => t.key === k)
).filter(Boolean);

export const CV_ACCENT_SWATCHES = [
  { name: "Navy Tìm Việc Nhanh", value: "#12263F" },
  { name: "Xanh đại dương", value: "#1D6FA5" },
  { name: "Xanh Cyan công nghệ", value: "#0891B2" },
  { name: "Xanh ngọc Horizon", value: "#0F766E" },
  { name: "Tím Indigo", value: "#4338CA" },
  { name: "Đỏ rượu vang", value: "#7F1D1D" },
  { name: "Đen chuẩn mực", value: "#0F172A" },
];

export const CV_FONT_OPTIONS = [
  { value: "Be Vietnam Pro", label: "Be Vietnam Pro (Tiếng Việt hiện đại)", css: "var(--font-cv-be-vietnam), 'Be Vietnam Pro', system-ui, sans-serif" },
  { value: "Inter", label: "Inter (Tối giản chuẩn kỹ thuật)", css: "var(--font-cv-inter), 'Inter', system-ui, sans-serif" },
  { value: "Manrope", label: "Manrope (Biên tập hình học hiện đại)", css: "var(--font-cv-manrope), 'Manrope', 'Be Vietnam Pro', system-ui, sans-serif" },
  { value: "Lora", label: "Lora (Serif biên tập sang trọng)", css: "var(--font-cv-lora), 'Lora', 'Times New Roman', serif" },
];

export const CV_SPACING_PRESETS = {
  compact: { label: "Gọn (Compact)", fontSize: 12.5, lineHeight: 1.42, sectionSpacing: 11, pageMargin: 12 },
  balanced: { label: "Cân đối (Balanced)", fontSize: 13.5, lineHeight: 1.5, sectionSpacing: 16, pageMargin: 15 },
  comfortable: { label: "Thoáng (Comfortable)", fontSize: 14, lineHeight: 1.58, sectionSpacing: 20, pageMargin: 18 },
};

export const CV_SECTION_DEFS = [
  { key: "summary", label: "Giới thiệu bản thân", defaultEnabled: true, repeatable: false },
  { key: "experience", label: "Kinh nghiệm làm việc", defaultEnabled: true, repeatable: true },
  { key: "education", label: "Học vấn", defaultEnabled: true, repeatable: true },
  { key: "skills", label: "Kỹ năng chuyên môn", defaultEnabled: true, repeatable: true },
  { key: "projects", label: "Dự án nổi bật", defaultEnabled: true, repeatable: true },
  { key: "certifications", label: "Chứng chỉ", defaultEnabled: true, repeatable: true },
  { key: "languages", label: "Ngoại ngữ", defaultEnabled: true, repeatable: true },
  { key: "awards", label: "Giải thưởng", defaultEnabled: false, repeatable: true },
  { key: "activities", label: "Hoạt động", defaultEnabled: false, repeatable: true },
  { key: "references", label: "Người tham chiếu", defaultEnabled: false, repeatable: true },
  { key: "custom", label: "Mục tùy chỉnh", defaultEnabled: false, repeatable: true },
];

export function resolveTemplateKey(key) {
  if (!key) return CV_TEMPLATES_V2[0].key;
  const mapped = TEMPLATE_KEY_ALIASES[key] || key;
  return CV_TEMPLATES_V2.some((t) => t.key === mapped) ? mapped : CV_TEMPLATES_V2[0].key;
}

export function getTemplateByKey(key) {
  const canonical = resolveTemplateKey(key);
  return CV_TEMPLATES_V2.find((t) => t.key === canonical) || CV_TEMPLATES_V2[0];
}

export function getFontCss(fontFamily) {
  return CV_FONT_OPTIONS.find((f) => f.value === fontFamily)?.css || CV_FONT_OPTIONS[0].css;
}

// ==================== WCAG 2.1 CONTRAST CHECKER ====================

function hexToRgb(hex) {
  const clean = String(hex || "").trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function relativeLuminance({ r, g, b }) {
  const toLinear = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function getContrastRatio(hexA, hexB = "#FFFFFF") {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  if (!a || !b) return null;
  const l1 = relativeLuminance(a);
  const l2 = relativeLuminance(b);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export function checkAccentReadability(accentHex) {
  const ratio = getContrastRatio(accentHex, "#FFFFFF");
  if (ratio === null) {
    return { valid: false, ratio: null, warning: "Mã màu HEX không hợp lệ (ví dụ: #1D6FA5)." };
  }
  if (ratio < 3.0) {
    return {
      valid: true,
      ratio,
      warning: `Độ tương phản trên nền trắng khá thấp (${ratio}:1). Hãy chọn tông đậm hơn để dễ đọc khi in PDF.`,
    };
  }
  return { valid: true, ratio, warning: "" };
}

// ==================== 6 SYNTHETIC VIETNAMESE DEMO PROFILES ====================

const DEMO_CONTENT_BY_TEMPLATE = {
  ivory: {
    personal: {
      fullName: "Nguyễn Minh Anh",
      jobTitle: "Chuyên viên Phân tích Nghiệp vụ (Business Analyst)",
      email: "minhanh.nguyen@demo-cv.test",
      phone: "0908 412 630",
      location: "TP. Hồ Chí Minh",
      linkedin: "linkedin.com/in/minhanh-ba-demo",
      website: "",
      github: "",
    },
    summary:
      "Chuyên viên Phân tích Nghiệp vụ với 3,5 năm kinh nghiệm triển khai sản phẩm tài chính số và thương mại điện tử. Thành thạo phân tích quy trình BPMN, viết tài liệu BRD/SRS rõ ràng và kết nối hiệu quả giữa khối kinh doanh với đội kỹ thuật.",
    experience: [
      {
        id: "iv-exp-1",
        role: "Senior Business Analyst",
        company: "Công ty Tài chính Số An Phát (Minh họa)",
        location: "TP. Hồ Chí Minh",
        period: "03/2024 – Hiện tại",
        bullets: [
          "Chủ trì phân tích nghiệp vụ cho phân hệ thanh toán định kỳ và đối soát tự động, giảm 40% thời gian xử lý thủ công của bộ phận vận hành.",
          "Xây dựng bộ tiêu chuẩn tài liệu User Story & Acceptance Criteria áp dụng thống nhất cho 3 nhóm sản phẩm.",
        ],
      },
      {
        id: "iv-exp-2",
        role: "Business Analyst",
        company: "Nền tảng Bán lẻ Việt Commerce (Minh họa)",
        location: "TP. Hồ Chí Minh",
        period: "06/2022 – 02/2024",
        bullets: [
          "Phân tích dữ liệu hành vi khách hàng bằng SQL, đề xuất tối ưu luồng giỏ hàng giúp tăng 14% tỷ lệ hoàn tất đơn.",
          "Phối hợp chặt chẽ cùng QA và lập trình viên trong 18 đợt phát hành sản phẩm đúng tiến độ.",
        ],
      },
    ],
    education: [
      {
        id: "iv-edu-1",
        school: "Đại học Kinh tế TP. Hồ Chí Minh (Minh họa)",
        major: "Hệ thống Thông tin Quản lý",
        degree: "Cử nhân",
        period: "2018 – 2022",
        detail: "GPA: 3.64/4.0 · Tốt nghiệp loại Giỏi.",
      },
    ],
    skills: [
      { id: "iv-sk-1", group: "Phân tích & Tài liệu", items: "BRD/SRS, BPMN 2.0, UML, User Stories, Wireframing (Figma)" },
      { id: "iv-sk-2", group: "Dữ liệu & Công cụ", items: "SQL (MySQL/PostgreSQL), Power BI, Jira, Confluence, Excel nâng cao" },
    ],
    projects: [
      {
        id: "iv-pr-1",
        name: "Hệ thống Đối soát Giao dịch Tự động (Dự án minh họa)",
        role: "Lead BA",
        tech: "BPMN, SQL, REST API Specs",
        period: "2024",
        link: "",
        detail: "Thiết kế luồng đối soát đa cổng thanh toán và xử lý hoàn tiền, đảm bảo tính minh bạch dữ liệu kế toán.",
      },
    ],
    certifications: [
      { id: "iv-c-1", name: "PMI-PBA (Professional in Business Analysis) — Minh họa", issuer: "PMI", date: "2024" },
    ],
    languages: [
      { id: "iv-l-1", name: "Tiếng Việt", level: "Bản ngữ" },
      { id: "iv-l-2", name: "Tiếng Anh", level: "Thành thạo công việc (IELTS 7.0)" },
    ],
  },

  ocean: {
    personal: {
      fullName: "Trần Gia Huy",
      jobTitle: "Product Manager · Sản phẩm SaaS B2B",
      email: "giahuy.tran@demo-cv.test",
      phone: "0913 845 219",
      location: "TP. Hồ Chí Minh",
      linkedin: "linkedin.com/in/giahuy-pm-demo",
      website: "giahuy-product.demo.test",
      github: "",
    },
    summary:
      "Quản lý sản phẩm có 4 năm kinh nghiệm phát triển nền tảng SaaS tuyển dụng và quản trị nhân sự. Tập trung vào nghiên cứu người dùng, lộ trình sản phẩm dựa trên dữ liệu thực tế và tăng trưởng giữ chân khách hàng doanh nghiệp.",
    experience: [
      {
        id: "oc-exp-1",
        role: "Product Manager",
        company: "Công ty Phần mềm Nhân sự Minh Quang (Minh họa)",
        location: "TP. Hồ Chí Minh",
        period: "01/2024 – Hiện tại",
        bullets: [
          "Dẫn dắt đội liên chức năng 9 thành viên xây dựng module ATS giúp rút ngắn thời gian sàng lọc ứng viên trung bình 32%.",
          "Thiết lập hệ thống đo lường phễu sử dụng và phỏng vấn 40+ nhà tuyển dụng để ưu tiên roadmap theo quý.",
        ],
      },
      {
        id: "oc-exp-2",
        role: "Associate Product Manager",
        company: "Tập đoàn Công nghệ Phương Đông (Minh họa)",
        location: "TP. Hồ Chí Minh",
        period: "07/2021 – 12/2023",
        bullets: [
          "Triển khai gói dịch vụ tự phục vụ cho doanh nghiệp vừa và nhỏ, tăng tỷ lệ kích hoạt tài khoản mới thêm 22%.",
        ],
      },
    ],
    education: [
      {
        id: "oc-edu-1",
        school: "Đại học Ngoại thương — Cơ sở II (Minh họa)",
        major: "Kinh doanh Quốc tế",
        degree: "Cử nhân",
        period: "2017 – 2021",
        detail: "GPA: 3.58/4.0 · Học bổng khuyến khích học tập 4 kỳ.",
      },
    ],
    skills: [
      { id: "oc-sk-1", group: "Quản trị Sản phẩm", items: "Product Strategy, Roadmap, PRDs, A/B Testing, User Research" },
      { id: "oc-sk-2", group: "Phân tích & Thiết kế", items: "SQL, Mixpanel, GA4, Figma, Linear, Notion" },
    ],
    projects: [
      {
        id: "oc-pr-1",
        name: "Tái thiết kế luồng Onboarding Doanh nghiệp (Minh họa)",
        role: "Product Owner",
        tech: "Product Analytics, UX Research",
        period: "2024",
        link: "",
        detail: "Đơn giản hóa quy trình xác minh doanh nghiệp từ 7 bước xuống 3 bước rõ ràng.",
      },
    ],
    certifications: [
      { id: "oc-c-1", name: "Certified Scrum Product Owner (CSPO) — Minh họa", issuer: "Scrum Alliance", date: "2023" },
    ],
    languages: [
      { id: "oc-l-1", name: "Tiếng Việt", level: "Bản ngữ" },
      { id: "oc-l-2", name: "Tiếng Anh", level: "Thuyết trình & đàm phán (IELTS 7.5)" },
    ],
  },

  executive: {
    personal: {
      fullName: "Lê Hoàng Nam",
      jobTitle: "Giám đốc Vận hành & Phát triển Kinh doanh",
      email: "hoangnam.le@demo-cv.test",
      phone: "0909 731 558",
      location: "Hà Nội",
      linkedin: "linkedin.com/in/hoangnam-exec-demo",
      website: "",
      github: "",
    },
    summary:
      "Nhà quản lý cấp cao với 8 năm kinh nghiệm điều hành tăng trưởng kinh doanh B2B và tối ưu hóa vận hành chuỗi cung ứng tại thị trường Việt Nam. Giàu kinh nghiệm xây dựng đội ngũ 40+ nhân sự, kiểm soát P&L và mở rộng mạng lưới đối tác chiến lược.",
    experience: [
      {
        id: "ex-exp-1",
        role: "Giám đốc Phát triển Kinh doanh Miền Bắc",
        company: "Tập đoàn Giải pháp Doanh nghiệp Đại Việt (Minh họa)",
        location: "Hà Nội",
        period: "05/2022 – Hiện tại",
        bullets: [
          "Điều hành doanh số khu vực tăng trưởng 148% sau 2 năm, duy trì tỷ lệ gia hạn hợp đồng khách hàng doanh nghiệp đạt 91%.",
          "Tái cấu trúc quy trình bán hàng B2B và đào tạo 5 trưởng nhóm kinh doanh kế cận.",
        ],
      },
      {
        id: "ex-exp-2",
        role: "Trưởng phòng Vận hành Thương mại",
        company: "Công ty Cổ phần Logistics Đông Á (Minh họa)",
        location: "Hà Nội",
        period: "02/2019 – 04/2022",
        bullets: [
          "Chuẩn hóa SLA giao nhận toàn quốc, giảm 18% chi phí vận hành đơn vị thông qua tối ưu tuyến vận chuyển.",
        ],
      },
    ],
    education: [
      {
        id: "ex-edu-1",
        school: "Đại học Kinh tế Quốc dân (Minh họa)",
        major: "Quản trị Kinh doanh (MBA)",
        degree: "Thạc sĩ",
        period: "2019 – 2021",
        detail: "Luận văn xuất sắc về Chuyển đổi số trong bán hàng B2B.",
      },
    ],
    skills: [
      { id: "ex-sk-1", group: "Lãnh đạo & Chiến lược", items: "Quản trị P&L, Hoạch định OKR/KPI, Đàm phán hợp đồng lớn, Xây dựng đội ngũ" },
      { id: "ex-sk-2", group: "Vận hành", items: "CRM Enterprise, Quản trị rủi ro, Tối ưu quy trình B2B" },
    ],
    projects: [],
    certifications: [
      { id: "ex-c-1", name: "Executive Leadership Program — Minh họa", issuer: "VCCI", date: "2023" },
    ],
    languages: [
      { id: "ex-l-1", name: "Tiếng Việt", level: "Bản ngữ" },
      { id: "ex-l-2", name: "Tiếng Anh", level: "Chuyên nghiệp (TOEIC 890)" },
    ],
    awards: [
      { id: "ex-aw-1", name: "Nhà quản lý Xuất sắc của năm (Minh họa)", issuer: "Đại Việt Group", date: "2024" },
    ],
  },

  midnight: {
    personal: {
      fullName: "Phạm Ngọc Linh",
      jobTitle: "Full-stack Software Engineer (Next.js · Java Spring Boot)",
      email: "ngoclinh.dev@demo-cv.test",
      phone: "0932 618 402",
      location: "TP. Hồ Chí Minh",
      github: "github.com/ngoclinh-demo",
      website: "ngoclinh.dev.test",
      linkedin: "linkedin.com/in/ngoclinh-dev-demo",
    },
    summary:
      "Kỹ sư phần mềm Full-stack với 3 năm kinh nghiệm phát triển ứng dụng web hiệu năng cao bằng React, Next.js và kiến trúc Microservices Java Spring Boot. Đề cao mã nguồn sạch, kiểm thử tự động và bảo mật xác thực JWT.",
    experience: [
      {
        id: "md-exp-1",
        role: "Full-stack Software Engineer",
        company: "Công ty Công nghệ Sao Việt (Minh họa)",
        location: "TP. Hồ Chí Minh",
        period: "04/2024 – Hiện tại",
        bullets: [
          "Phát triển cổng quản lý tuyển dụng ATS với Next.js 16 và Spring Boot, hỗ trợ phân trang phía máy chủ và kiểm soát đồng thời optimistic locking.",
          "Xây dựng bộ 80+ unit & integration tests, giảm thiểu lỗi hồi quy trước khi phát hành Docker production.",
        ],
      },
      {
        id: "md-exp-2",
        role: "Frontend Developer",
        company: "Giải pháp Số Nam Phương (Minh họa)",
        location: "TP. Hồ Chí Minh",
        period: "06/2022 – 03/2024",
        bullets: [
          "Tối ưu hóa tốc độ tải trang và khả năng truy cập bàn phím cho hệ thống thương mại điện tử phục vụ 15.000 người dùng/ngày.",
        ],
      },
    ],
    education: [
      {
        id: "md-edu-1",
        school: "Đại học Bách Khoa — ĐHQG TP.HCM (Minh họa)",
        major: "Kỹ thuật Phần mềm",
        degree: "Kỹ sư",
        period: "2018 – 2022",
        detail: "GPA: 3.55/4.0.",
      },
    ],
    skills: [
      { id: "md-sk-1", group: "Frontend", items: "React, Next.js, TypeScript, Tailwind CSS, Accessibility (WCAG)" },
      { id: "md-sk-2", group: "Backend & CSDL", items: "Java 21, Spring Boot, MySQL, PostgreSQL, Flyway, REST API" },
      { id: "md-sk-3", group: "DevOps & Kiểm thử", items: "Docker Compose, GitHub Actions, JUnit 5, Node Test Runner" },
    ],
    projects: [
      {
        id: "md-pr-1",
        name: "Trình tạo CV Trực tuyến Khổ A4 (Dự án minh họa)",
        role: "Kỹ sư chính",
        tech: "Next.js, React 19, CSS Print A4, Spring Boot",
        period: "2025",
        link: "github.com/ngoclinh-demo/cv-builder",
        detail: "Thiết kế kiến trúc 1 renderer dùng chung cho 6 bố cục CV, hỗ trợ kéo thả mục, Undo/Redo và xuất PDF vector sắc nét.",
      },
    ],
    certifications: [
      { id: "md-c-1", name: "AWS Certified Developer – Associate (Minh họa)", issuer: "Amazon Web Services", date: "2024" },
    ],
    languages: [
      { id: "md-l-1", name: "Tiếng Anh", level: "Đọc hiểu tài liệu & giao tiếp kỹ thuật tốt" },
    ],
  },

  horizon: {
    personal: {
      fullName: "Võ Thanh Trúc",
      jobTitle: "Sinh viên năm cuối CNTT · Thực tập sinh Frontend",
      email: "thanhtruc.vo@demo-cv.test",
      phone: "0974 228 915",
      location: "Đà Nẵng",
      github: "github.com/thanhtruc-sv-demo",
      website: "",
      linkedin: "linkedin.com/in/thanhtruc-demo",
    },
    summary:
      "Sinh viên năm cuối ngành Công nghệ Thông tin, đam mê phát triển giao diện web hiện đại bằng React và JavaScript. Chủ động học hỏi qua các dự án học thuật, thực tập thực tế và mong muốn đóng góp giá trị trong môi trường sản phẩm chuyên nghiệp.",
    experience: [
      {
        id: "hz-exp-1",
        role: "Thực tập sinh Frontend",
        company: "Studio Phần mềm Sông Hàn (Minh họa)",
        location: "Đà Nẵng",
        period: "06/2025 – 09/2025",
        bullets: [
          "Phát triển trang danh sách việc làm responsive và bộ lọc tìm kiếm theo từ khóa, địa điểm trên mobile.",
          "Phối hợp với đội thiết kế chuẩn hóa 12 thành phần nút bấm, thẻ nội dung và trạng thái tải dữ liệu.",
        ],
      },
    ],
    education: [
      {
        id: "hz-edu-1",
        school: "Đại học Bách Khoa — Đại học Đà Nẵng (Minh họa)",
        major: "Công nghệ Thông tin",
        degree: "Cử nhân (Dự kiến 2026)",
        period: "2022 – 2026",
        detail: "GPA hiện tại: 3.68/4.0 · Học bổng loại Giỏi 3 năm liên tiếp.",
      },
    ],
    skills: [
      { id: "hz-sk-1", group: "Lập trình Web", items: "HTML5, CSS3, JavaScript (ES6+), React, Tailwind CSS, Git" },
      { id: "hz-sk-2", group: "Nền tảng", items: "Cấu trúc dữ liệu & Giải thuật, SQL cơ bản, REST API, Figma" },
    ],
    projects: [
      {
        id: "hz-pr-1",
        name: "Ứng dụng Quản lý Lịch học & Bài tập Nhóm (Đồ án minh họa)",
        role: "Frontend Lead (Nhóm 4 sinh viên)",
        tech: "React, Vite, Node.js, MySQL",
        period: "2025",
        link: "github.com/thanhtruc-sv-demo/study-planner",
        detail: "Xây dựng lịch tuần tương tác và bảng theo dõi tiến độ bài tập nhóm đạt điểm 9.5/10 đồ án môn học.",
      },
    ],
    certifications: [
      { id: "hz-c-1", name: "Meta Front-End Developer Certificate (Minh họa)", issuer: "Coursera", date: "2025" },
    ],
    languages: [
      { id: "hz-l-1", name: "Tiếng Anh", level: "TOEIC 780" },
    ],
    activities: [
      { id: "hz-act-1", name: "CLB Lập trình Web Sinh viên", role: "Phó ban Chuyên môn", period: "2023 – 2025", detail: "Tổ chức 5 buổi hướng dẫn Git và React cơ bản cho sinh viên năm nhất." },
    ],
  },

  "pure-ats": {
    personal: {
      fullName: "Nguyễn Quốc Bảo",
      jobTitle: "Backend Java Developer (Spring Boot · Microservices)",
      email: "quocbao.java@demo-cv.test",
      phone: "0918 504 776",
      location: "TP. Hồ Chí Minh",
      github: "github.com/quocbao-java-demo",
      linkedin: "linkedin.com/in/quocbao-java-demo",
      website: "",
    },
    summary:
      "Kỹ sư Backend Java với 3 năm kinh nghiệm thiết kế RESTful API, tối ưu hóa truy vấn MySQL và triển khai dịch vụ Spring Boot trong môi trường Docker. Chú trọng độ ổn định hệ thống, bảo mật phân quyền và kiểm thử tích hợp.",
    experience: [
      {
        id: "pa-exp-1",
        role: "Java Backend Developer",
        company: "Công ty Công nghệ Tài chính Việt Tín (Minh họa)",
        location: "TP. Hồ Chí Minh",
        period: "08/2023 – Hiện tại",
        bullets: [
          "Thiết kế và bảo trì 4 microservice Spring Boot phục vụ xác thực JWT, quản lý gói dịch vụ và đối soát thanh toán.",
          "Tối ưu hóa chỉ mục MySQL và loại bỏ truy vấn N+1 trên API tìm kiếm, giảm thời gian phản hồi p95 từ 420ms xuống 95ms.",
        ],
      },
      {
        id: "pa-exp-2",
        role: "Junior Java Developer",
        company: "Công ty Phần mềm Á Châu (Minh họa)",
        location: "TP. Hồ Chí Minh",
        period: "06/2022 – 07/2023",
        bullets: [
          "Xây dựng migration Flyway và viết 120+ bài kiểm thử JUnit 5 / MockMvc cho module quản lý đơn hàng.",
        ],
      },
    ],
    education: [
      {
        id: "pa-edu-1",
        school: "Đại học Khoa học Tự nhiên — ĐHQG TP.HCM (Minh họa)",
        major: "Khoa học Máy tính",
        degree: "Cử nhân",
        period: "2018 – 2022",
        detail: "GPA: 3.48/4.0.",
      },
    ],
    skills: [
      { id: "pa-sk-1", group: "Ngôn ngữ & Framework", items: "Java 17/21, Spring Boot 3, Spring Security, JPA/Hibernate" },
      { id: "pa-sk-2", group: "Cơ sở dữ liệu & Hạ tầng", items: "MySQL 8, Flyway, Docker, Maven, Git, Linux" },
    ],
    projects: [
      {
        id: "pa-pr-1",
        name: "Dịch vụ Quản lý Hồ sơ & Xác thực Đa vai trò (Minh họa)",
        role: "Backend Engineer",
        tech: "Spring Boot 3, JWT HS256, MySQL, Flyway",
        period: "2024",
        link: "",
        detail: "Triển khai kiến trúc tách biệt quyền Ứng viên / Nhà tuyển dụng / Quản trị viên với kiểm thử bảo mật tự động.",
      },
    ],
    certifications: [
      { id: "pa-c-1", name: "Oracle Certified Associate, Java SE Programmer (Minh họa)", issuer: "Oracle", date: "2023" },
    ],
    languages: [
      { id: "pa-l-1", name: "Tiếng Anh", level: "Đọc hiểu tài liệu kỹ thuật & viết báo cáo tốt" },
    ],
  },
  blossom: {
    personal: {
      fullName: "Đặng Khánh Vy",
      jobTitle: "Trưởng nhóm Truyền thông Thương hiệu & PR",
      email: "khanhvy.brand@demo-cv.test",
      phone: "0905 612 840",
      location: "TP. Hồ Chí Minh",
      linkedin: "linkedin.com/in/khanhvy-pr-demo",
      website: "khanhvy-portfolio.demo.test",
      github: "",
    },
    summary:
      "Chuyên gia Truyền thông & Thương hiệu với 4 năm kinh nghiệm hoạch định chiến dịch tích hợp IMC, xây dựng nội dung biên tập và quản trị quan hệ báo chí cho các thương hiệu tiêu dùng và công nghệ tại Việt Nam.",
    experience: [
      {
        id: "bl-exp-1",
        role: "Brand Communications Lead",
        company: "Tập đoàn Mỹ phẩm Thảo Mộc Việt (Minh họa)",
        location: "TP. Hồ Chí Minh",
        period: "02/2024 – Hiện tại",
        bullets: [
          "Điều phối chiến dịch ra mắt dòng sản phẩm mới đạt 6,4 triệu lượt tiếp cận tự nhiên và tăng 38% độ nhận diện thương hiệu.",
          "Quản lý ngân sách truyền thông 1,8 tỷ VNĐ/quý, hợp tác cùng 25+ KOL/KOC và tối ưu chi phí mỗi lượt chuyển đổi giảm 21%.",
        ],
      },
      {
        id: "bl-exp-2",
        role: "Senior Content & PR Specialist",
        company: "Agency Truyền thông Sáng Tạo Ánh Dương (Minh họa)",
        location: "TP. Hồ Chí Minh",
        period: "07/2021 – 01/2024",
        bullets: [
          "Biên tập thông cáo báo chí, hồ sơ thương hiệu và kịch bản nội dung đa kênh cho 12 nhãn hàng F&B và bán lẻ.",
        ],
      },
    ],
    education: [
      {
        id: "bl-edu-1",
        school: "Đại học Khoa học Xã hội & Nhân văn — ĐHQG TP.HCM (Minh họa)",
        major: "Báo chí & Truyền thông",
        degree: "Cử nhân",
        period: "2017 – 2021",
        detail: "GPA: 3.62/4.0 · Giải Nhất Cuộc thi Sáng tạo Chiến dịch Truyền thông Sinh viên.",
      },
    ],
    skills: [
      { id: "bl-sk-1", group: "Chiến lược & PR", items: "IMC Planning, Brand Storytelling, Media Relations, Crisis PR" },
      { id: "bl-sk-2", group: "Công cụ & Phân tích", items: "Meta Business, Google Analytics 4, Notion, Canva Pro, Social Listening" },
    ],
    projects: [
      {
        id: "bl-pr-1",
        name: "Chiến dịch \"Sống Xanh Mỗi Ngày\" (Minh họa)",
        role: "Campaign Lead",
        tech: "PR, Social Video, Influencer Marketing",
        period: "2024",
        link: "",
        detail: "Thu hút 42.000 bài chia sẻ cộng đồng và đạt giải Chiến dịch Sáng tạo Quý IV nội bộ.",
      },
    ],
    languages: [
      { id: "bl-l-1", name: "Tiếng Việt", level: "Bản ngữ" },
      { id: "bl-l-2", name: "Tiếng Anh", level: "Giao tiếp & biên tập tốt (IELTS 7.0)" },
    ],
    awards: [
      { id: "bl-aw-1", name: "Top 5 Chiến dịch Thương hiệu Nổi bật (Minh họa)", issuer: "Hiệp hội Truyền thông Trẻ", date: "2024" },
    ],
  },
  forest: {
    personal: {
      fullName: "Hoàng Minh Quân",
      jobTitle: "Chuyên viên Đào tạo & Phát triển (L&D · Giáo dục Doanh nghiệp)",
      email: "minhquan.ld@demo-cv.test",
      phone: "0917 482 310",
      location: "Hà Nội",
      linkedin: "linkedin.com/in/minhquan-ld-demo",
      website: "",
      github: "",
    },
    summary:
      "Chuyên viên Đào tạo & Phát triển (L&D) với 4,5 năm kinh nghiệm thiết kế chương trình học tập, khung năng lực và hệ thống LMS cho doanh nghiệp công nghệ và tổ chức giáo dục. Tập trung vào hiệu quả chuyển hóa thực tế.",
    experience: [
      {
        id: "fo-exp-1",
        role: "Chuyên viên Đào tạo & Phát triển (L&D Specialist)",
        company: "Học viện Đào tạo Doanh nghiệp Xanh Bắc Việt (Minh họa)",
        location: "Hà Nội",
        period: "03/2023 – Hiện tại",
        bullets: [
          "Thiết kế và vận hành 18 lộ trình đào tạo hội nhập & kỹ năng quản lý cho 320+ nhân sự, tỷ lệ hoàn thành đạt 94%.",
          "Triển khai mô hình học tập kết hợp (Blended Learning) trên LMS, rút ngắn 30% thời gian hòa nhập của nhân sự mới.",
        ],
      },
      {
        id: "fo-exp-2",
        role: "Điều phối Chương trình Giáo dục",
        company: "Trung tâm Phát triển Kỹ năng Hòa Bình (Minh họa)",
        location: "Hà Nội",
        period: "06/2021 – 02/2023",
        bullets: [
          "Biên soạn giáo trình kỹ năng mềm và điều phối 40+ lớp học thực hành với điểm đánh giá học viên 4.8/5.",
        ],
      },
    ],
    education: [
      {
        id: "fo-edu-1",
        school: "Đại học Sư phạm Hà Nội (Minh họa)",
        major: "Quản lý Giáo dục & Đào tạo",
        degree: "Cử nhân",
        period: "2017 – 2021",
        detail: "GPA: 3.58/4.0 · Tốt nghiệp loại Giỏi.",
      },
    ],
    skills: [
      { id: "fo-sk-1", group: "Đào tạo & Thiết kế Học tập", items: "ADDIE, Instructional Design, Khung năng lực, Đánh giá Kirkpatrick" },
      { id: "fo-sk-2", group: "Công cụ & Vận hành", items: "LMS Administration, Articulate 360, Notion, Survey & Learning Analytics" },
    ],
    certifications: [
      { id: "fo-c-1", name: "ATD Associate Professional in Talent Development (Minh họa)", issuer: "ATD", date: "2024" },
    ],
    languages: [
      { id: "fo-l-1", name: "Tiếng Việt", level: "Bản ngữ" },
      { id: "fo-l-2", name: "Tiếng Anh", level: "Giảng dạy & biên soạn tài liệu (IELTS 7.0)" },
    ],
  },
  atelier: {
    personal: {
      fullName: "Bùi Thảo Nhi",
      jobTitle: "Senior UI/UX Product Designer · Design Systems",
      email: "thaonhi.design@demo-cv.test",
      phone: "0938 741 905",
      location: "TP. Hồ Chí Minh",
      website: "thaonhi-studio.demo.test",
      linkedin: "linkedin.com/in/thaonhi-ux-demo",
      github: "",
    },
    summary:
      "Nhà thiết kế Sản phẩm UI/UX với 4 năm kinh nghiệm kiến tạo hệ thống thiết kế (Design System) và trải nghiệm số cho ứng dụng Fintech và SaaS. Kết hợp tư duy nghiên cứu người dùng với thẩm mỹ biên tập sắc nét.",
    projects: [
      {
        id: "at-pr-1",
        name: "Hệ thống Thiết kế Đa nền tảng \"Mộc UI\" (Minh họa)",
        role: "Lead Product Designer",
        tech: "Figma Variables, Design Tokens, WCAG AA, Prototyping",
        period: "2024 – 2025",
        link: "thaonhi-studio.demo.test/moc-ui",
        detail: "Xây dựng 85+ component chuẩn hóa cho Web & Mobile, rút ngắn 40% thời gian bàn giao thiết kế sang Frontend.",
      },
      {
        id: "at-pr-2",
        name: "Tái thiết kế Ứng dụng Quản lý Tài chính Cá nhân (Minh họa)",
        role: "Senior UX Designer",
        tech: "User Testing, Wireframing, Micro-interaction",
        period: "2023",
        link: "thaonhi-studio.demo.test/fintech-redesign",
        detail: "Tối ưu hành trình tạo ngân sách hàng tháng từ 6 bước xuống 2 bước, nâng điểm hài lòng CSAT lên 4.7/5.",
      },
    ],
    experience: [
      {
        id: "at-exp-1",
        role: "Senior Product Designer",
        company: "Studio Công nghệ Tài chính Lạc Việt (Minh họa)",
        location: "TP. Hồ Chí Minh",
        period: "04/2023 – Hiện tại",
        bullets: [
          "Dẫn dắt nhóm 4 designer thực hiện nghiên cứu định tính, thiết kế luồng sản phẩm và kiểm định giao diện trước khi phát hành.",
          "Phối hợp chặt chẽ cùng đội kỹ sư React/Next.js chuẩn hóa spacing, typography tiếng Việt và trạng thái tương tác.",
        ],
      },
      {
        id: "at-exp-2",
        role: "UI/UX Designer",
        company: "Xưởng Thiết kế Số Phương Nam (Minh họa)",
        location: "TP. Hồ Chí Minh",
        period: "08/2021 – 03/2023",
        bullets: [
          "Thiết kế giao diện ứng dụng đặt lịch và thương mại điện tử cho 8 khách hàng doanh nghiệp vừa và nhỏ.",
        ],
      },
    ],
    education: [
      {
        id: "at-edu-1",
        school: "Đại học Kiến trúc TP. Hồ Chí Minh (Minh họa)",
        major: "Thiết kế Đồ họa & Tương tác",
        degree: "Cử nhân",
        period: "2017 – 2021",
        detail: "GPA: 3.60/4.0 · Đồ án tốt nghiệp loại Xuất sắc.",
      },
    ],
    skills: [
      { id: "at-sk-1", group: "Thiết kế Sản phẩm", items: "Figma, Design Systems, Interactive Prototyping, Responsive UI" },
      { id: "at-sk-2", group: "Nghiên cứu & Bàn giao", items: "Usability Testing, User Journey, HTML/CSS cơ bản, Design Tokens" },
    ],
    languages: [
      { id: "at-l-1", name: "Tiếng Anh", level: "Thuyết trình thiết kế & tài liệu chuyên ngành tốt" },
    ],
  },
  lavender: {
    personal: {
      fullName: "Phan Ngọc Hân",
      jobTitle: "Thực tập sinh Marketing Số & Sáng tạo Nội dung",
      email: "ngochan.social@demo-cv.test",
      phone: "0962 318 745",
      location: "TP. Hồ Chí Minh",
      linkedin: "linkedin.com/in/ngochan-content-demo",
      website: "ngochan-blog.demo.test",
      github: "",
    },
    summary:
      "Sinh viên năm cuối ngành Marketing năng động, yêu thích sáng tạo nội dung video ngắn, xây dựng cộng đồng trực tuyến và phân tích xu hướng truyền thông Gen Z. Sẵn sàng đóng góp ý tưởng mới mẻ và học hỏi nhanh.",
    education: [
      {
        id: "la-edu-1",
        school: "Đại học Tài chính – Marketing (Minh họa)",
        major: "Marketing Số",
        degree: "Cử nhân (Dự kiến 2026)",
        period: "2022 – 2026",
        detail: "GPA: 3.65/4.0 · Thành viên Ban Truyền thông Khoa Marketing.",
      },
    ],
    projects: [
      {
        id: "la-pr-1",
        name: "Chuỗi Nội dung \"Hành trang Thực tập Sinh viên\" (Minh họa)",
        role: "Content Creator & Editor",
        tech: "TikTok, CapCut, Canva, Copywriting",
        period: "2025",
        link: "ngochan-blog.demo.test/series",
        detail: "Sản xuất 24 video ngắn và bài viết hướng dẫn viết CV, đạt 180.000 lượt xem tự nhiên và 4.200 lượt lưu.",
      },
    ],
    experience: [
      {
        id: "la-exp-1",
        role: "Cộng tác viên Content Social",
        company: "Thương hiệu Đồ uống Thủ công Mây Xanh (Minh họa)",
        location: "TP. Hồ Chí Minh",
        period: "05/2025 – 10/2025",
        bullets: [
          "Lên lịch đăng bài hàng tuần cho Fanpage & Instagram, tăng tỷ lệ tương tác trung bình thêm 28% sau 3 tháng.",
          "Hỗ trợ chụp ảnh sản phẩm, viết bài giới thiệu bộ sưu tập theo mùa và tổng hợp báo cáo tương tác tháng.",
        ],
      },
    ],
    activities: [
      {
        id: "la-act-1",
        name: "CLB Truyền thông Trẻ Đại học Tài chính – Marketing",
        role: "Trưởng ban Nội dung",
        period: "2023 – 2025",
        detail: "Điều phối nhóm 10 sinh viên truyền thông cho sự kiện Ngày hội Việc làm thu hút 1.500 sinh viên.",
      },
    ],
    skills: [
      { id: "la-sk-1", group: "Nội dung & Thiết kế", items: "Copywriting, Kịch bản video ngắn, Canva, CapCut, Chụp ảnh sản phẩm" },
      { id: "la-sk-2", group: "Nền tảng & Đo lường", items: "Facebook Page Insights, TikTok Studio, Google Trends, Notion" },
    ],
    languages: [
      { id: "la-l-1", name: "Tiếng Anh", level: "IELTS 6.5 · Đọc tài liệu Marketing quốc tế tốt" },
    ],
  },
  blueprint: {
    personal: {
      fullName: "Trương Đức Mạnh",
      jobTitle: "Senior Data Engineer · Hệ thống Dữ liệu & Cloud",
      email: "ducmanh.data@demo-cv.test",
      phone: "0945 802 163",
      location: "Hà Nội",
      github: "github.com/ducmanh-data-demo",
      linkedin: "linkedin.com/in/ducmanh-de-demo",
      website: "",
    },
    summary:
      "Kỹ sư Dữ liệu với 4,5 năm kinh nghiệm thiết kế đường ống ETL/ELT quy mô lớn, xây dựng kho dữ liệu phân tích và tối ưu hóa truy vấn SQL/Spark cho doanh nghiệp thương mại điện tử và tài chính.",
    experience: [
      {
        id: "bp-exp-1",
        role: "Senior Data Engineer",
        company: "Trung tâm Dữ liệu Số Thăng Long (Minh họa)",
        location: "Hà Nội",
        period: "01/2024 – Hiện tại",
        bullets: [
          "Kiến trúc hóa pipeline xử lý 45 triệu bản ghi sự kiện/ngày bằng Apache Airflow, dbt và PostgreSQL/ClickHouse với SLA 99,8%.",
          "Tối ưu phân vùng bảng và lập chỉ mục kho dữ liệu, giảm 52% chi phí hạ tầng truy vấn báo cáo hàng tháng.",
        ],
      },
      {
        id: "bp-exp-2",
        role: "Data Engineer",
        company: "Công ty Công nghệ Bán lẻ Việt Nam (Minh họa)",
        location: "Hà Nội",
        period: "07/2021 – 12/2023",
        bullets: [
          "Xây dựng bộ kiểm soát chất lượng dữ liệu tự động (Data Quality Checks) phát hiện sớm sai lệch đồng bộ tồn kho.",
        ],
      },
    ],
    projects: [
      {
        id: "bp-pr-1",
        name: "Hệ thống Phân tích Dòng sự kiện Thời gian thực (Minh họa)",
        role: "Lead Data Engineer",
        tech: "Python, Apache Kafka, Spark, dbt, Docker",
        period: "2024",
        link: "github.com/ducmanh-data-demo/realtime-warehouse",
        detail: "Rút ngắn độ trễ cập nhật bảng điều khiển kinh doanh từ 24 giờ xuống dưới 5 phút.",
      },
    ],
    education: [
      {
        id: "bp-edu-1",
        school: "Đại học Bách khoa Hà Nội (Minh họa)",
        major: "Khoa học Dữ liệu & Trí tuệ Nhân tạo",
        degree: "Kỹ sư",
        period: "2017 – 2021",
        detail: "GPA: 3.56/4.0.",
      },
    ],
    skills: [
      { id: "bp-sk-1", group: "Ngôn ngữ & Xử lý", items: "Python, SQL (PostgreSQL, BigQuery, ClickHouse), PySpark, dbt" },
      { id: "bp-sk-2", group: "Điều phối & Hạ tầng", items: "Apache Airflow, Kafka, Docker, Linux, Terraform, CI/CD" },
    ],
    certifications: [
      { id: "bp-c-1", name: "Google Cloud Professional Data Engineer (Minh họa)", issuer: "Google Cloud", date: "2024" },
    ],
    languages: [
      { id: "bp-l-1", name: "Tiếng Anh", level: "Đọc hiểu tài liệu kỹ thuật & trao đổi dự án tốt" },
    ],
  },
  prestige: {
    personal: {
      fullName: "Nguyễn Hữu Thành",
      jobTitle: "Giám đốc Tài chính & Quản trị Rủi ro (CFO / Finance Director)",
      email: "huuthanh.finance@demo-cv.test",
      phone: "0903 519 882",
      location: "TP. Hồ Chí Minh",
      linkedin: "linkedin.com/in/huuthanh-cfo-demo",
      website: "",
      github: "",
    },
    summary:
      "Chuyên gia Tài chính Doanh nghiệp với hơn 10 năm kinh nghiệm hoạch định chiến lược vốn, kiểm soát tài chính tập đoàn, thẩm định đầu tư M&A và chuẩn hóa báo cáo theo chuẩn mực IFRS/VAS.",
    experience: [
      {
        id: "pr-exp-1",
        role: "Giám đốc Tài chính (Finance Director)",
        company: "Tập đoàn Đầu tư & Sản xuất Nam Việt (Minh họa)",
        location: "TP. Hồ Chí Minh",
        period: "06/2021 – Hiện tại",
        bullets: [
          "Điều hành khối Tài chính – Kế toán gồm 22 nhân sự, quản trị dòng tiền cho doanh thu hợp nhất trên 1.200 tỷ VNĐ/năm.",
          "Chủ trì tái cấu trúc hạn mức tín dụng và vốn lưu động giúp tiết giảm 14% chi phí lãi vay hằng năm.",
          "Dẫn dắt quá trình chuẩn hóa báo cáo quản trị theo IFRS phục vụ vòng gọi vốn chiến lược năm 2024.",
        ],
      },
      {
        id: "pr-exp-2",
        role: "Trưởng phòng Phân tích & Kiểm soát Tài chính (FP&A Manager)",
        company: "Công ty Cổ phần Hạ tầng Đông Nam (Minh họa)",
        location: "TP. Hồ Chí Minh",
        period: "03/2017 – 05/2021",
        bullets: [
          "Xây dựng mô hình dự báo ngân sách 5 năm và hệ thống cảnh báo sớm biến động biên lợi nhuận theo từng đơn vị thành viên.",
        ],
      },
    ],
    awards: [
      { id: "pr-aw-1", name: "Lãnh đạo Tài chính Tiêu biểu Tập đoàn (Minh họa)", issuer: "HĐQT Nam Việt", date: "2024" },
    ],
    education: [
      {
        id: "pr-edu-1",
        school: "Đại học Kinh tế TP. Hồ Chí Minh (Minh họa)",
        major: "Tài chính Doanh nghiệp",
        degree: "Thạc sĩ Tài chính – Ngân hàng",
        period: "2015 – 2017",
        detail: "Luận văn xuất sắc về Quản trị Rủi ro Cấu trúc Vốn.",
      },
    ],
    skills: [
      { id: "pr-sk-1", group: "Quản trị Tài chính", items: "Hoạch định Chiến lược Vốn, FP&A, M&A Due Diligence, Quản trị Dòng tiền" },
      { id: "pr-sk-2", group: "Chuẩn mực & Hệ thống", items: "IFRS, VAS, Kiểm soát Nội bộ, SAP S/4HANA, Power BI Tài chính" },
    ],
    certifications: [
      { id: "pr-c-1", name: "ACCA Member — Association of Chartered Certified Accountants (Minh họa)", issuer: "ACCA", date: "2020" },
    ],
    languages: [
      { id: "pr-l-1", name: "Tiếng Việt", level: "Bản ngữ" },
      { id: "pr-l-2", name: "Tiếng Anh", level: "Thành thạo đàm phán & báo cáo tài chính (IELTS 7.5)" },
    ],
  },
};

/**
 * Sample illustrative CV data (explicitly synthetic & tailored to each of the 12 templates).
 */
export function createSampleCvDocument(templateKey = "midnight") {
  const tpl = getTemplateByKey(templateKey);
  const demo = DEMO_CONTENT_BY_TEMPLATE[tpl.key] || DEMO_CONTENT_BY_TEMPLATE.midnight;
  return {
    schemaVersion: 2,
    title: `CV Minh họa — ${tpl.name}`,
    templateKey: tpl.key,
    personal: {
      avatarUrl: "",
      ...demo.personal,
    },
    summary: demo.summary,
    experience: demo.experience || [],
    education: demo.education || [],
    skills: demo.skills || [],
    projects: demo.projects || [],
    certifications: demo.certifications || [],
    languages: demo.languages || [],
    awards: demo.awards || [],
    activities: demo.activities || [],
    references: [],
    custom: [],
    design: {
      templateKey: tpl.key,
      sections: tpl.defaultOrder.map((key, idx) => {
        const def = CV_SECTION_DEFS.find((d) => d.key === key);
        const hasDemo = key === "summary" ? Boolean(demo.summary) : Array.isArray(demo[key]) && demo[key].length > 0;
        return { type: key, order: (idx + 1) * 10, enabled: hasDemo || Boolean(def?.defaultEnabled) };
      }),
      theme: { ...tpl.defaultTheme },
      page: { size: "A4", margins: tpl.defaultTheme.pageMargin },
    },
  };
}

export function createMultiPageDemoCv(templateKey = "ivory", targetPages = 2) {
  const base = createSampleCvDocument(templateKey);
  const extraExpCount = targetPages >= 3 ? 7 : 3;
  const extraExperiences = Array.from({ length: extraExpCount }, (_, i) => ({
    id: `mp-exp-${i + 1}`,
    role: `Chuyên viên Kỹ thuật & Quản trị Dự án — Giai đoạn ${i + 1}`,
    company: `Doanh nghiệp Công nghệ Việt Nam #${i + 1} (Minh họa)`,
    location: i % 2 === 0 ? "TP. Hồ Chí Minh" : "Hà Nội",
    period: `${2019 + Math.floor(i / 2)} – ${2020 + Math.floor(i / 2)}`,
    bullets: [
      `Triển khai và tối ưu hóa hệ thống nghiệp vụ lõi phục vụ hơn ${(i + 2) * 5}.000 người dùng hoạt động hàng tháng với độ ổn định 99.9%.`,
      `Phối hợp chặt chẽ cùng đội ngũ Sản phẩm, Thiết kế và Kiểm thử để rút ngắn 25% chu kỳ phát hành phiên bản mới.`,
      `Chuẩn hóa tài liệu kiến trúc, quy trình code review và hướng dẫn thành viên mới nắm bắt nhanh hệ thống.`,
    ],
  }));
  const extraProjects = Array.from({ length: targetPages >= 3 ? 4 : 2 }, (_, i) => ({
    id: `mp-proj-${i + 1}`,
    name: `Hệ thống Quản trị Quy trình Doanh nghiệp Đa nền tảng #${i + 1} (Minh họa)`,
    role: "Trưởng nhóm Triển khai",
    tech: "Next.js, React, Spring Boot, MySQL, Docker",
    period: `${2022 + i}`,
    link: `https://github.com/demo-profile/enterprise-project-${i + 1}`,
    detail:
      "Thiết kế kiến trúc mô-đun, tối ưu tốc độ tải trang và đảm bảo trải nghiệm nhất quán trên desktop, tablet và thiết bị di động.",
  }));
  return {
    ...base,
    title: `CV Minh họa ${targetPages} trang — ${base.templateKey.toUpperCase()}`,
    experience: [...base.experience, ...extraExperiences],
    projects: [...base.projects, ...extraProjects],
  };
}

export function createEmptyCvDocument(templateKey = "ivory") {
  const sample = createSampleCvDocument(templateKey);
  return {
    ...sample,
    title: "CV chưa đặt tên",
    personal: {
      fullName: "",
      jobTitle: "",
      email: "",
      phone: "",
      location: "",
      website: "",
      github: "",
      linkedin: "",
      avatarUrl: "",
    },
    summary: "",
    experience: [],
    education: [],
    skills: [],
    projects: [],
    certifications: [],
    languages: [],
    awards: [],
    activities: [],
    references: [],
    custom: [],
  };
}

/**
 * Formats a Profile V2 date range (YYYY-MM-DD -> MM/YYYY – MM/YYYY or Hiện tại).
 */
function fmtV2Period(startDate, endDate, currentlyWorking = false) {
  const fmt = (d) => {
    if (!d) return "";
    const parts = String(d).split("-");
    return parts.length >= 2 ? `${parts[1]}/${parts[0]}` : String(d);
  };
  const s = fmt(startDate);
  const e = currentlyWorking ? "Hiện tại" : fmt(endDate);
  if (s && e) return `${s} – ${e}`;
  return s || e;
}

/**
 * Computes diff/preview entries between Candidate Profile (/api/users/me + /api/candidates/me + /api/candidates/me/profile-v2)
 * and the current CV document for controlled, record-level Import / Update from Profile.
 */
export function computeProfileCvDiff(doc, account, candidate, profileV2 = null) {
  const entries = [];
  const addEntry = (key, sectionLabel, label, profileVal, cvVal) => {
    const pText = String(profileVal ?? "").trim();
    const cText = String(cvVal ?? "").trim();
    if (!pText) return;
    let status = "same";
    if (!cText) status = "new";
    else if (pText !== cText) status = "different";
    entries.push({ key, sectionLabel, label, profileValue: pText, currentValue: cText, status });
  };

  addEntry("fullName", "Thông tin cá nhân", "Họ và tên", account?.fullName, doc?.personal?.fullName);
  addEntry("email", "Thông tin cá nhân", "Email", account?.email, doc?.personal?.email);
  addEntry("phone", "Thông tin cá nhân", "Số điện thoại", account?.phone, doc?.personal?.phone);
  addEntry("avatarUrl", "Thông tin cá nhân", "Ảnh đại diện (URL)", account?.avatarUrl, doc?.personal?.avatarUrl);
  addEntry("jobTitle", "Thông tin cá nhân", "Vị trí mong muốn", candidate?.desiredPosition, doc?.personal?.jobTitle);
  addEntry("location", "Thông tin cá nhân", "Địa điểm làm việc", candidate?.desiredLocation, doc?.personal?.location);
  addEntry("github", "Liên kết", "GitHub", candidate?.githubUrl, doc?.personal?.github);
  addEntry("linkedin", "Liên kết", "LinkedIn", candidate?.linkedinUrl, doc?.personal?.linkedin);
  addEntry(
    "website",
    "Liên kết",
    "Portfolio / Website",
    candidate?.portfolioUrl || candidate?.personalWebsite,
    doc?.personal?.website
  );
  addEntry("summary", "Giới thiệu", "Giới thiệu bản thân", candidate?.bio, doc?.summary);

  const currentSkillsText = (doc?.skills || []).map((s) => s.items).filter(Boolean).join(", ");
  addEntry("skills", "Kỹ năng", "Kỹ năng chuyên môn", candidate?.skills, currentSkillsText);

  const eduSummary = [candidate?.university, candidate?.major, candidate?.graduationYear ? `Tốt nghiệp ${candidate.graduationYear}` : ""]
    .filter(Boolean)
    .join(" · ");
  const currentEdu = doc?.education?.[0]
    ? [doc.education[0].school, doc.education[0].major, doc.education[0].period].filter(Boolean).join(" · ")
    : "";
  addEntry("education", "Học vấn", "Thông tin trường & chuyên ngành", eduSummary, currentEdu);

  // Record-level Profile V2 entries (individual selection)
  if (profileV2 && typeof profileV2 === "object") {
    for (const exp of profileV2.workExperience || []) {
      const exists = (doc?.experience || []).some(
        (e) =>
          String(e.company || "").trim().toLowerCase() === String(exp.company || "").trim().toLowerCase() &&
          String(e.role || "").trim().toLowerCase() === String(exp.position || "").trim().toLowerCase()
      );
      const val = [exp.position, exp.company, fmtV2Period(exp.startDate, exp.endDate, exp.currentlyWorking)]
        .filter(Boolean)
        .join(" · ");
      entries.push({
        key: `v2-exp-${exp.id}`,
        sectionLabel: "Kinh nghiệm làm việc",
        label: exp.position || "Kinh nghiệm",
        profileValue: val,
        currentValue: exists ? val : "",
        status: exists ? "same" : "new",
      });
    }
    for (const ed of profileV2.education || []) {
      const exists = (doc?.education || []).some(
        (e) => String(e.school || "").trim().toLowerCase() === String(ed.institution || "").trim().toLowerCase()
      );
      const val = [ed.institution, ed.degree, ed.major, fmtV2Period(ed.startDate, ed.endDate)].filter(Boolean).join(" · ");
      entries.push({
        key: `v2-edu-${ed.id}`,
        sectionLabel: "Học vấn (Profile V2)",
        label: ed.institution || "Học vấn",
        profileValue: val,
        currentValue: exists ? val : "",
        status: exists ? "same" : "new",
      });
    }
    for (const pr of profileV2.projects || []) {
      const exists = (doc?.projects || []).some(
        (p) => String(p.name || "").trim().toLowerCase() === String(pr.projectName || "").trim().toLowerCase()
      );
      const val = [pr.projectName, pr.role, pr.technologies].filter(Boolean).join(" · ");
      entries.push({
        key: `v2-proj-${pr.id}`,
        sectionLabel: "Dự án nổi bật",
        label: pr.projectName || "Dự án",
        profileValue: val,
        currentValue: exists ? val : "",
        status: exists ? "same" : "new",
      });
    }
    for (const cert of profileV2.certifications || []) {
      const exists = (doc?.certifications || []).some(
        (c) => String(c.name || "").trim().toLowerCase() === String(cert.certificateName || "").trim().toLowerCase()
      );
      const val = [cert.certificateName, cert.organization, cert.issueDate].filter(Boolean).join(" · ");
      entries.push({
        key: `v2-cert-${cert.id}`,
        sectionLabel: "Chứng chỉ",
        label: cert.certificateName || "Chứng chỉ",
        profileValue: val,
        currentValue: exists ? val : "",
        status: exists ? "same" : "new",
      });
    }
    for (const lang of profileV2.languages || []) {
      const exists = (doc?.languages || []).some(
        (l) => String(l.name || "").trim().toLowerCase() === String(lang.language || "").trim().toLowerCase()
      );
      const val = [lang.language, lang.proficiency, lang.certificate].filter(Boolean).join(" · ");
      entries.push({
        key: `v2-lang-${lang.id}`,
        sectionLabel: "Ngoại ngữ",
        label: lang.language || "Ngoại ngữ",
        profileValue: val,
        currentValue: exists ? val : "",
        status: exists ? "same" : "new",
      });
    }
  }

  return entries;
}

/**
 * Applies only user-selected profile fields & V2 records into a CV document.
 * Preserves template, theme, sectionOrder, hiddenSections and never mutates original.
 */
export function applyProfileFieldsToCv(doc, account, candidate, selectedKeys = [], profileV2 = null) {
  const selected = new Set(selectedKeys);
  const nextPersonal = { ...(doc.personal || {}) };
  if (selected.has("fullName") && account?.fullName) nextPersonal.fullName = account.fullName;
  if (selected.has("email") && account?.email) nextPersonal.email = account.email;
  if (selected.has("phone") && account?.phone) nextPersonal.phone = account.phone;
  if (selected.has("avatarUrl") && account?.avatarUrl) nextPersonal.avatarUrl = account.avatarUrl;
  if (selected.has("jobTitle") && candidate?.desiredPosition) nextPersonal.jobTitle = candidate.desiredPosition;
  if (selected.has("location") && candidate?.desiredLocation) nextPersonal.location = candidate.desiredLocation;
  if (selected.has("github") && candidate?.githubUrl) nextPersonal.github = candidate.githubUrl;
  if (selected.has("linkedin") && candidate?.linkedinUrl) nextPersonal.linkedin = candidate.linkedinUrl;
  if (selected.has("website") && (candidate?.portfolioUrl || candidate?.personalWebsite)) {
    nextPersonal.website = candidate.portfolioUrl || candidate.personalWebsite;
  }

  let nextSummary = doc.summary || "";
  if (selected.has("summary") && candidate?.bio) nextSummary = candidate.bio;

  let nextSkills = Array.isArray(doc.skills) ? [...doc.skills] : [];
  if (selected.has("skills") && candidate?.skills?.trim()) {
    const incomingTokens = candidate.skills
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const existingIdx = nextSkills.findIndex(
      (g) => String(g.group || "").trim().toLowerCase() === "kỹ năng chuyên môn"
    );
    if (existingIdx >= 0) {
      const merged = [];
      const seen = new Set();
      for (const tok of [
        ...String(nextSkills[existingIdx].items || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        ...incomingTokens,
      ]) {
        const k = tok.toLowerCase();
        if (!seen.has(k)) {
          seen.add(k);
          merged.push(tok);
        }
      }
      nextSkills[existingIdx] = { ...nextSkills[existingIdx], items: merged.join(", ") };
    } else {
      const allExisting = new Set(
        nextSkills
          .flatMap((g) => String(g.items || "").split(","))
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean)
      );
      const uniqueIncoming = incomingTokens.filter((t) => !allExisting.has(t.toLowerCase()));
      if (uniqueIncoming.length > 0 || nextSkills.length === 0) {
        nextSkills = [
          { id: `sk-profile-${Date.now()}`, group: "Kỹ năng chuyên môn", items: (uniqueIncoming.length > 0 ? uniqueIncoming : incomingTokens).join(", ") },
          ...nextSkills,
        ];
      }
    }
  }

  const normKey = (v) => String(v || "").trim().toLowerCase();

  let nextEducation = Array.isArray(doc.education) ? [...doc.education] : [];
  if (selected.has("education") && (candidate?.university || candidate?.major)) {
    const eduItem = {
      id: `edu-profile-${Date.now()}`,
      school: candidate.university || "",
      major: candidate.major || "",
      degree: candidate.educationLevel || "",
      period: candidate.graduationYear ? String(candidate.graduationYear) : "",
      detail: "",
    };
    const matchIdx = nextEducation.findIndex(
      (e) => normKey(e.school) === normKey(eduItem.school) && normKey(e.major) === normKey(eduItem.major)
    );
    if (matchIdx >= 0) {
      nextEducation[matchIdx] = { ...nextEducation[matchIdx], ...eduItem, id: nextEducation[matchIdx].id };
    } else {
      nextEducation = [eduItem, ...nextEducation];
    }
  }

  let nextExperience = Array.isArray(doc.experience) ? [...doc.experience] : [];
  let nextProjects = Array.isArray(doc.projects) ? [...doc.projects] : [];
  let nextCertifications = Array.isArray(doc.certifications) ? [...doc.certifications] : [];
  let nextLanguages = Array.isArray(doc.languages) ? [...doc.languages] : [];

  if (profileV2 && typeof profileV2 === "object") {
    for (const exp of profileV2.workExperience || []) {
      if (!selected.has(`v2-exp-${exp.id}`)) continue;
      const bullets = [
        ...(exp.description ? String(exp.description).split(/\r?\n/).map((s) => s.trim()).filter(Boolean) : []),
        ...(exp.achievements ? String(exp.achievements).split(/\r?\n/).map((s) => s.trim()).filter(Boolean) : []),
      ];
      const item = {
        id: `exp-v2-${exp.id}-${Date.now()}`,
        role: exp.position || "",
        company: exp.company || "",
        location: exp.location || "",
        period: fmtV2Period(exp.startDate, exp.endDate, exp.currentlyWorking),
        bullets,
      };
      const matchIdx = nextExperience.findIndex(
        (e) => normKey(e.company) === normKey(item.company) && normKey(e.role) === normKey(item.role)
      );
      if (matchIdx >= 0) {
        nextExperience[matchIdx] = { ...nextExperience[matchIdx], ...item, id: nextExperience[matchIdx].id };
      } else {
        nextExperience = [item, ...nextExperience];
      }
    }
    for (const ed of profileV2.education || []) {
      if (!selected.has(`v2-edu-${ed.id}`)) continue;
      const item = {
        id: `edu-v2-${ed.id}-${Date.now()}`,
        school: ed.institution || "",
        major: ed.major || "",
        degree: ed.degree || "",
        period: fmtV2Period(ed.startDate, ed.endDate),
        detail: [ed.gpa ? `GPA: ${ed.gpa}` : "", ed.description || ""].filter(Boolean).join(" · "),
      };
      const matchIdx = nextEducation.findIndex(
        (e) => normKey(e.school) === normKey(item.school) && normKey(e.major) === normKey(item.major)
      );
      if (matchIdx >= 0) {
        nextEducation[matchIdx] = { ...nextEducation[matchIdx], ...item, id: nextEducation[matchIdx].id };
      } else {
        nextEducation = [item, ...nextEducation];
      }
    }
    for (const pr of profileV2.projects || []) {
      if (!selected.has(`v2-proj-${pr.id}`)) continue;
      const item = {
        id: `proj-v2-${pr.id}-${Date.now()}`,
        name: pr.projectName || "",
        role: pr.role || "",
        tech: pr.technologies || "",
        period: fmtV2Period(pr.startDate, pr.endDate),
        link: pr.projectUrl || pr.repositoryUrl || "",
        detail: [pr.description || "", pr.achievements || ""].filter(Boolean).join(" "),
      };
      const matchIdx = nextProjects.findIndex((p) => normKey(p.name) === normKey(item.name));
      if (matchIdx >= 0) {
        nextProjects[matchIdx] = { ...nextProjects[matchIdx], ...item, id: nextProjects[matchIdx].id };
      } else {
        nextProjects = [item, ...nextProjects];
      }
    }
    for (const cert of profileV2.certifications || []) {
      if (!selected.has(`v2-cert-${cert.id}`)) continue;
      const item = {
        id: `cert-v2-${cert.id}-${Date.now()}`,
        name: cert.certificateName || "",
        issuer: cert.organization || "",
        date: cert.issueDate ? String(cert.issueDate).slice(0, 4) : "",
      };
      const matchIdx = nextCertifications.findIndex((c) => normKey(c.name) === normKey(item.name));
      if (matchIdx >= 0) {
        nextCertifications[matchIdx] = { ...nextCertifications[matchIdx], ...item, id: nextCertifications[matchIdx].id };
      } else {
        nextCertifications = [item, ...nextCertifications];
      }
    }
    for (const lang of profileV2.languages || []) {
      if (!selected.has(`v2-lang-${lang.id}`)) continue;
      const item = {
        id: `lang-v2-${lang.id}-${Date.now()}`,
        name: lang.language || "",
        level: [lang.proficiency, lang.certificate].filter(Boolean).join(" · "),
      };
      const matchIdx = nextLanguages.findIndex((l) => normKey(l.name) === normKey(item.name));
      if (matchIdx >= 0) {
        nextLanguages[matchIdx] = { ...nextLanguages[matchIdx], ...item, id: nextLanguages[matchIdx].id };
      } else {
        nextLanguages = [item, ...nextLanguages];
      }
    }
  }

  return {
    ...doc,
    personal: nextPersonal,
    summary: nextSummary,
    skills: nextSkills,
    experience: nextExperience,
    education: nextEducation,
    projects: nextProjects,
    certifications: nextCertifications,
    languages: nextLanguages,
  };
}

/**
 * Normalizes any persisted CV (V2, earlier FE4.4A keys, or legacy DeveloperCvBuilder)
 * into a clean V2 document without losing content.
 */
const BACKEND_SAFE_FONTS = new Set(["Inter", "Noto Sans", "Noto Serif", "Roboto", "Arial", "Times New Roman"]);

function toBackendSafeFont(fontFamily) {
  if (BACKEND_SAFE_FONTS.has(fontFamily)) return fontFamily;
  if (fontFamily === "Lora" || fontFamily === "Merriweather") return "Noto Serif";
  return "Inter";
}

export function normalizeCvDocument(raw, fallbackTemplateKey = "ivory") {
  if (!raw || typeof raw !== "object") return createSampleCvDocument(fallbackTemplateKey);
  const content = raw.structuredContent && typeof raw.structuredContent === "object" ? raw.structuredContent : raw;
  const designRaw = content?.design || content?.presentation || {};
  const layoutOpts = designRaw?.layoutOptions || {};
  const tplKey = resolveTemplateKey(layoutOpts.templateKey || designRaw.templateKey || raw.templateKey || fallbackTemplateKey);
  const tpl = getTemplateByKey(tplKey);

  const personalSrc = content.personal || {};
  const personal = {
    fullName: personalSrc.fullName ?? content.fullName ?? "",
    jobTitle: personalSrc.jobTitle ?? personalSrc.title ?? content.title ?? "",
    email: personalSrc.email ?? content.email ?? "",
    phone: personalSrc.phone ?? content.phone ?? "",
    location: personalSrc.location ?? personalSrc.address ?? content.location ?? "",
    website: personalSrc.website ?? "",
    github: personalSrc.github ?? "",
    linkedin: personalSrc.linkedin ?? "",
    avatarUrl: personalSrc.avatarUrl ?? "",
  };

  const toArray = (val) => (Array.isArray(val) ? val : []);
  const experience = toArray(content.experience || content.experiences).map((item, idx) => ({
    id: item.id || `exp-${idx + 1}`,
    role: item.role || item.position || "",
    company: item.company || "",
    location: item.location || "",
    period: item.period || "",
    bullets: Array.isArray(item.bullets)
      ? item.bullets
      : item.detail
        ? String(item.detail).split(/\r?\n/).filter((l) => l.trim())
        : [],
  }));

  const education = toArray(content.education).map((item, idx) => ({
    id: item.id || `edu-${idx + 1}`,
    school: item.school || "",
    major: item.major || "",
    degree: item.degree || "",
    period: item.period || "",
    detail: item.detail || "",
  }));

  let skills = toArray(content.skills);
  if (skills.length === 0 && typeof content.technicalSkills === "string" && content.technicalSkills.trim()) {
    skills = [{ id: "sk-legacy", group: "Kỹ năng chuyên môn", items: content.technicalSkills.trim() }];
  } else {
    skills = skills.map((item, idx) => ({
      id: item.id || `sk-${idx + 1}`,
      group: item.group || "Kỹ năng",
      items: item.items || item.name || "",
    }));
  }

  const projects = toArray(content.projects).map((item, idx) => ({
    id: item.id || `proj-${idx + 1}`,
    name: item.name || "",
    role: item.role || "",
    tech: item.tech || "",
    period: item.period || "",
    link: item.link || "",
    detail: item.detail || "",
  }));

  const hiddenSet = new Set(
    Array.isArray(designRaw?.hiddenSections)
      ? designRaw.hiddenSections.filter((k) => typeof k === "string" && k.trim())
      : []
  );

  const existingSections = Array.isArray(content?.sections)
    ? content.sections.map((s, idx) => {
        const rawEnabled = s.visible !== undefined ? Boolean(s.visible) : s.enabled !== undefined ? Boolean(s.enabled) : true;
        return {
          type: s.type,
          order: typeof s.order === "number" ? s.order : (idx + 1) * 10,
          enabled: rawEnabled && !hiddenSet.has(s.type),
        };
      })
    : Array.isArray(designRaw?.sections)
      ? designRaw.sections.map((s, idx) => {
          const rawEnabled = s.visible !== undefined ? Boolean(s.visible) : Boolean(s.enabled);
          return {
            type: s.type,
            order: typeof s.order === "number" ? s.order : (idx + 1) * 10,
            enabled: rawEnabled && !hiddenSet.has(s.type),
          };
        })
      : null;

  const sections = existingSections
    ? existingSections
    : tpl.defaultOrder.map((key, idx) => {
        const def = CV_SECTION_DEFS.find((d) => d.key === key);
        return { type: key, order: (idx + 1) * 10, enabled: def ? def.defaultEnabled : false };
      });

  const restoredTheme = {
    ...tpl.defaultTheme,
    ...(designRaw?.theme || {}),
    ...(designRaw?.primaryColor ? { accentColor: designRaw.primaryColor } : {}),
    ...(layoutOpts.secondaryColor ? { secondaryColor: layoutOpts.secondaryColor } : {}),
    ...(layoutOpts.displayFontFamily || designRaw?.fontFamily
      ? { fontFamily: layoutOpts.displayFontFamily || designRaw.fontFamily }
      : {}),
    ...(designRaw?.fontSize !== undefined ? { fontSize: Number(designRaw.fontSize) } : {}),
    ...(designRaw?.lineHeight !== undefined ? { lineHeight: Number(designRaw.lineHeight) } : {}),
    ...(designRaw?.sectionSpacing !== undefined ? { sectionSpacing: Number(designRaw.sectionSpacing) } : {}),
    ...(designRaw?.pageMargins !== undefined
      ? {
          pageMargin: Number(
            typeof designRaw.pageMargins === "object" && designRaw.pageMargins !== null
              ? designRaw.pageMargins.top ?? tpl.defaultTheme.pageMargin
              : designRaw.pageMargins
          ),
        }
      : {}),
    ...(layoutOpts.showAvatar !== undefined ? { showAvatar: Boolean(layoutOpts.showAvatar) } : {}),
    ...(layoutOpts.avatarShape ? { avatarShape: layoutOpts.avatarShape } : {}),
    ...(layoutOpts.avatarBorder ? { avatarBorder: layoutOpts.avatarBorder } : {}),
    ...(layoutOpts.avatarPadding !== undefined ? { avatarPadding: Number(layoutOpts.avatarPadding) } : {}),
    ...(layoutOpts.avatarSize ? { avatarSize: layoutOpts.avatarSize } : {}),
    ...(layoutOpts.avatarZoom !== undefined ? { avatarZoom: Number(layoutOpts.avatarZoom) } : {}),
    ...(layoutOpts.avatarPosX !== undefined ? { avatarPosX: Number(layoutOpts.avatarPosX) } : {}),
    ...(layoutOpts.avatarPosY !== undefined ? { avatarPosY: Number(layoutOpts.avatarPosY) } : {}),
    ...(layoutOpts.preset ? { preset: layoutOpts.preset } : {}),
  };

  return {
    schemaVersion: 2,
    id: raw.id ?? null,
    version: raw.version ?? null,
    backendTemplateId: raw.templateId ?? null,
    title: raw.title || content.title || `CV — ${tpl.name}`,
    templateKey: tpl.key,
    personal,
    summary: content.summary ?? personalSrc.summary ?? "",
    experience,
    education,
    skills,
    projects,
    certifications: toArray(content.certifications).map((c, i) => ({ id: c.id || `cert-${i + 1}`, name: c.name || "", issuer: c.issuer || "", date: c.date || "" })),
    languages: toArray(content.languages).map((l, i) => ({ id: l.id || `lang-${i + 1}`, name: l.name || "", level: l.level || "" })),
    awards: toArray(content.awards).map((a, i) => ({ id: a.id || `awd-${i + 1}`, name: a.name || "", issuer: a.issuer || "", date: a.date || "" })),
    activities: toArray(content.activities).map((a, i) => ({ id: a.id || `act-${i + 1}`, name: a.name || "", role: a.role || "", period: a.period || "", detail: a.detail || "" })),
    references: toArray(content.references).map((r, i) => ({ id: r.id || `ref-${i + 1}`, name: r.name || "", title: r.title || "", contact: r.contact || "" })),
    custom: toArray(content.custom).map((c, i) => ({ id: c.id || `cust-${i + 1}`, heading: c.heading || "", detail: c.detail || "" })),
    design: {
      templateKey: tpl.key,
      sections,
      theme: restoredTheme,
      page: { size: "A4", margins: restoredTheme.pageMargin },
    },
  };
}

export function toBackendCvPayload(doc, { templateId = null, expectedVersion = null } = {}) {
  const technicalSkills = (doc.skills || [])
    .map((s) => s.items)
    .filter(Boolean)
    .join(", ");

  const theme = doc.design?.theme || {};
  const tplKey = resolveTemplateKey(doc.design?.templateKey || doc.templateKey);
  const rawSections = Array.isArray(doc.design?.sections) ? doc.design.sections : [];
  const sortedSections = [...rawSections].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const primaryColor = /^#[0-9A-Fa-f]{6}$/.test(theme.accentColor || "") ? theme.accentColor : "#12263F";
  const fontSizeInt = Math.min(24, Math.max(10, Math.round(Number(theme.fontSize ?? 14))));
  const lineHeightNum = Math.min(2.5, Math.max(1, Number(theme.lineHeight ?? 1.5)));
  const spacingInt = Math.min(64, Math.max(0, Math.round(Number(theme.sectionSpacing ?? 16))));
  const marginInt = Math.min(40, Math.max(8, Math.round(Number(theme.pageMargin ?? 15))));

  // Strictly strip ephemeral blob: or data: URLs so base64/objectURLs are NEVER saved to MySQL or version history
  const safeAvatarUrl = isPersistableAvatarUrl(doc.personal?.avatarUrl) ? doc.personal.avatarUrl.trim() : "";

  const structuredContent = {
    schemaVersion: 2,
    fullName: doc.personal?.fullName || "",
    email: doc.personal?.email || "",
    summary: doc.summary || "",
    personal: {
      ...doc.personal,
      avatarUrl: safeAvatarUrl,
      title: doc.personal?.jobTitle || "",
      address: doc.personal?.location || "",
      summary: doc.summary || "",
    },
    experience: (doc.experience || []).map((e) => ({
      ...e,
      detail: Array.isArray(e.bullets) ? e.bullets.join("\n") : "",
    })),
    education: doc.education || [],
    skills: doc.skills || [],
    technicalSkills,
    projects: doc.projects || [],
    certifications: doc.certifications || [],
    languages: doc.languages || [],
    awards: doc.awards || [],
    activities: doc.activities || [],
    references: doc.references || [],
    custom: doc.custom || [],
    // Compliant with CvService.validatePresentation (allowed top-level sections + whitelisted design keys)
    sections: sortedSections.map((s, idx) => ({
      id: `sec-${s.type}`,
      type: s.type,
      order: typeof s.order === "number" ? s.order : (idx + 1) * 10,
      visible: Boolean(s.enabled),
    })),
    design: {
      templateVersion: 2,
      primaryColor,
      fontFamily: toBackendSafeFont(theme.fontFamily),
      fontSize: fontSizeInt,
      lineHeight: lineHeightNum,
      sectionSpacing: spacingInt,
      pageMargins: { top: marginInt, right: marginInt, bottom: marginInt, left: marginInt },
      pageSize: "A4",
      sectionOrder: sortedSections.map((s) => s.type),
      hiddenSections: sortedSections.filter((s) => !s.enabled).map((s) => s.type),
      layoutOptions: {
        templateKey: tplKey,
        secondaryColor: theme.secondaryColor || null,
        displayFontFamily: theme.fontFamily || "Be Vietnam Pro",
        showAvatar: Boolean(theme.showAvatar),
        avatarShape: theme.avatarShape || "rounded",
        avatarBorder: theme.avatarBorder || "thin",
        avatarPadding: Number(theme.avatarPadding ?? 0),
        avatarSize: theme.avatarSize || "md",
        avatarZoom: Number(theme.avatarZoom ?? 1),
        avatarPosX: Number(theme.avatarPosX ?? 50),
        avatarPosY: Number(theme.avatarPosY ?? 50),
        preset: theme.preset || "balanced",
      },
    },
  };

  const payload = {
    title: (doc.title || "CV của tôi").trim().slice(0, 200),
    templateId: templateId || doc.backendTemplateId || null,
    structuredContent,
    skills: [],
    totalExperienceMonths: Math.min(960, Math.max(0, (doc.experience?.length || 0) * 12)),
    projectCount: Math.min(1000, Math.max(0, doc.projects?.length || 0)),
  };

  if (expectedVersion !== null && expectedVersion !== undefined) {
    payload.expectedVersion = Number(expectedVersion);
  }
  return payload;
}

export function switchCvTemplate(doc, nextTemplateKey) {
  const tpl = getTemplateByKey(nextTemplateKey);
  const enabledMap = new Map((doc.design?.sections || []).map((s) => [s.type, s.enabled]));
  const sections = tpl.defaultOrder.map((key, idx) => {
    const def = CV_SECTION_DEFS.find((d) => d.key === key);
    return {
      type: key,
      order: (idx + 1) * 10,
      enabled: enabledMap.has(key) ? enabledMap.get(key) : Boolean(def?.defaultEnabled),
    };
  });
  const prevTheme = doc.design?.theme || {};
  const hasPhoto = Boolean(doc.personal?.avatarUrl);
  const keepShowAvatar = tpl.key === "pure-ats" ? false : hasPhoto ? true : tpl.defaultTheme.showAvatar;
  return {
    ...doc,
    templateKey: tpl.key,
    design: {
      ...doc.design,
      templateKey: tpl.key,
      sections,
      theme: {
        ...tpl.defaultTheme,
        showAvatar: keepShowAvatar,
        ...(prevTheme.avatarShape ? { avatarShape: prevTheme.avatarShape } : {}),
        ...(prevTheme.avatarBorder ? { avatarBorder: prevTheme.avatarBorder } : {}),
        ...(prevTheme.avatarPadding !== undefined ? { avatarPadding: prevTheme.avatarPadding } : {}),
        ...(prevTheme.avatarSize ? { avatarSize: prevTheme.avatarSize } : {}),
      },
      page: { size: "A4", margins: tpl.defaultTheme.pageMargin },
    },
  };
}

export function reorderList(list, fromIndex, toIndex) {
  if (!Array.isArray(list)) return [];
  if (fromIndex < 0 || toIndex < 0 || fromIndex >= list.length || toIndex >= list.length || fromIndex === toIndex) {
    return list;
  }
  const copy = [...list];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy;
}

export function validateCvDocument(doc) {
  const errors = {};
  if (!doc?.title?.trim()) errors.title = "Vui lòng đặt tên cho CV.";
  else if (doc.title.trim().length > 200) errors.title = "Tên CV tối đa 200 ký tự.";

  if (!doc?.personal?.fullName?.trim()) errors.fullName = "Vui lòng nhập họ và tên trên CV.";
  if (doc?.personal?.email?.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(doc.personal.email.trim())) {
    errors.email = "Định dạng email chưa hợp lệ.";
  }
  if (doc?.summary && doc.summary.length > 5000) {
    errors.summary = "Phần giới thiệu tối đa 5.000 ký tự.";
  }
  return errors;
}

const MAX_HISTORY = 50;

export function createHistoryState(initial) {
  return { past: [], present: initial, future: [] };
}

export function pushHistory(history, nextPresent) {
  if (nextPresent === history.present) return history;
  const past = [...history.past, history.present].slice(-MAX_HISTORY);
  return { past, present: nextPresent, future: [] };
}

export function undoHistory(history) {
  if (history.past.length === 0) return history;
  const previous = history.past[history.past.length - 1];
  const past = history.past.slice(0, -1);
  return { past, present: previous, future: [history.present, ...history.future].slice(0, MAX_HISTORY) };
}

export function redoHistory(history) {
  if (history.future.length === 0) return history;
  const next = history.future[0];
  const future = history.future.slice(1);
  return { past: [...history.past, history.present].slice(-MAX_HISTORY), present: next, future };
}


/**
 * Prepares a safe duplicate copy of a CV document before POST /api/cvs:
 * strips private portrait URLs belonging to the original CV so the new CV
 * never references another CV's private portrait asset.
 */
export function prepareDuplicateCvDocument(doc) {
  const baseTitle = (doc?.title || "CV mới").trim();
  const currentAvatar = doc?.personal?.avatarUrl || "";
  const strippedPrivate = isPrivateCvPortraitUrl(currentAvatar);
  return {
    ...doc,
    title: `${baseTitle} (Bản sao)`,
    personal: {
      ...(doc?.personal || {}),
      avatarUrl: strippedPrivate ? "" : currentAvatar,
    },
  };
}
