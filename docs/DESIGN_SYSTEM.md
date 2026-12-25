# DESIGN SYSTEM – PORTAL ADMIN & NHÀ TUYỂN DỤNG (TÌM VIỆC NHANH)

> **Phạm vi:** Áp dụng riêng cho `/recruiter/**`, `/admin/**`, `PortalShell`, `Portal UI` (`frontend/components/portal-ui.jsx`, `frontend/components/portal-shell.module.css`, `frontend/components/portal-motion.module.css`). Không ảnh hưởng `globals.css` hoặc giao diện Ứng viên.

---

## 1. Bảng màu chuẩn (Color Palette & Semantic Tokens)

| Token | Giá trị | Vai trò |
| --- | --- | --- |
| `--portal-canvas` | `#F7F9FC` | Nền không gian làm việc (canvas) |
| `--portal-surface` | `#FFFFFF` | Nền bề mặt Card, Table, Modal, Drawer, Sidebar |
| `--portal-ink` | `#172033` | Văn bản chính (contrast > 13:1 trên `#FFFFFF`) |
| `--portal-muted` | `#64748B` | Văn bản phụ, mô tả, metadata (contrast > 4.6:1) |
| `--portal-line` | `#E5EAF1` | Đường viền tinh tế cho Card, Sidebar, Header, Table |
| `--portal-accent` (Recruiter) | `#147D9B` / Soft `#E7F5F8` | Nhận diện thương hiệu Không gian Tuyển dụng |
| `--portal-accent` (Admin) | `#5B52C7` / Soft `#F0EFFF` | Nhận diện thương hiệu Control Center |
| `--portal-ai` | `#7C3AED` | Nhấn nhẹ cho khu vực AI Assistant (không lạm dụng gradient) |
| Semantic Success | `#16A34A` (`emerald-600`) | Đã duyệt, Đã xác minh, Đang hoạt động |
| Semantic Warning | `#D97706` (`amber-600`) | Chờ duyệt, Sắp hết hạn, Tiềm năng |
| Semantic Danger | `#DC2626` (`danger-600`) | Từ chối, Bị ẩn, Lỗi API, Thao tác xóa |

---

## 2. Typography & Tabular Numerals

- **Font chính:** `var(--font-jakarta), system-ui, sans-serif` (hỗ trợ dấu tiếng Việt sắc nét).
- **Phân cấp:**
  - Page title: `24–28px`, bold, tracking `-0.025em`.
  - Section title / Card title: `15–18px`, semibold.
  - KPI value: `24–32px`, bold, `font-variant-numeric: tabular-nums` (không giật ngang khi số liệu cập nhật).
  - Body text: `14px`, line-height `1.6`.
  - Caption / Metadata / Badge: `11–12px`, medium/semibold.

---

## 3. Spacing, Radius, Elevation & Z-Index

- **Spacing grid:** Hệ `4px / 8px` (`--portal-space-1` đến `--portal-space-4`).
- **Border Radius:**
  - Control (Button, Input, Select, Search): `0.75rem` (`rounded-xl`).
  - Surface (Card, Table container, Modal): `1rem` (`rounded-2xl`).
  - Badge / Pill: `9999px` (`rounded-full`).
- **Elevation:** Ưu tiên đường viền mảnh `1px solid #E5EAF1` + shadow cực nhẹ (`shadow-xs`), chỉ dùng `shadow-xl`/`shadow-2xl` cho Dropdown, Modal, Drawer và Toast.
- **Z-Index Layering:**
  - `10`: Sticky table headers & form quick-jump bar.
  - `20`: Sticky Portal Header.
  - `30`: Fixed Desktop Sidebar.
  - `40`: Dropdown / Popover menu & backdrop.
  - `50`: Account menu.
  - `55`: Modal & Drawer overlays.
  - `60`: Mobile Navigation Drawer & collapsed Sidebar Tooltip.
  - `65`: Toast notifications.

---

## 4. Breakpoints & Responsive Rules

- Mobile: `375px`, `390px` (1 cột, Drawer chuyển sang bottom-sheet `max-height: 92vh`, bảng dữ liệu cuộn ngang có chủ đích).
- Tablet: `768px`, `1024px` (2 cột KPI, sidebar drawer dưới `1024px`).
- Desktop: `1440px`, `1920px` (Sidebar cố định `16.75rem`, thu gọn `5rem`, vùng nội dung tối đa `92rem`).

---

## 5. Bộ Primitive Portal UI (`frontend/components/portal-ui.jsx`)

- **Actions:** `Button` (loading spinner không đổi chiều rộng, press `scale(0.98)`, feedback `success`/`error`), `PortalDropdown` (Escape, click-outside, focus restore).
- **Overlays:** `Modal` (enter/exit animation, focus trap, scroll lock bù thanh cuộn không nhảy ngang), `PortalConfirmModal`, `PortalDrawer` (desktop side-drawer + mobile bottom-sheet + `headerActions`), `PortalTooltip` (delay `120ms`, hỗ trợ keyboard focus), `PortalToastHost` (stacking, dedupe, nút đóng bằng bàn phím).
- **Data Display:** `PortalStatCard` (`tabular-nums`, `refreshing` state), `Table` (`stickyHeader`, row hover), `Tabs`, `PortalTimeline`, `PortalPagination`, `PortalBarChart`, `StatusBadge`, `Badge`, `SkillChip`.
- **Feedback:** `PortalSkeleton`, `PortalEmptyState`, `PortalErrorState`, `PortalRefreshingBadge`, `Alert`.
- **Filters & Inputs:** `PortalSearchInput`, `PortalFilterBar`, `Field`, `Input`, `Textarea`, `Select`, `Toggle`.
