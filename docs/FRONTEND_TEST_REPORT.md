# FRONTEND TEST REPORT – PHASE 1.5 (ADMIN & RECRUITER PORTAL)

> **Ngày kiểm thử:** 2026-12-23  
> **Phạm vi:** `/recruiter/**`, `/admin/**`, `PortalShell`, `Portal UI`, `portal-motion.module.css`, `/forbidden`.

---

## 1. Kết quả kiểm thử tự động (Automated Checks)

| Hạng mục | Lệnh chạy | Kết quả | Chi tiết |
| --- | --- | --- | --- |
| ESLint | `npm run lint` | **PASS** | 0 lỗi, 0 cảnh báo |
| Unit / Integration Tests | `npm test` | **PASS** | **40 / 40** test cases đạt (~4.0s) |
| Production Build + TypeScript | `npm run build` | **PASS** | Next.js 16.5.0 Turbopack, TypeScript 7–9ms, **58 / 58** route biên dịch thành công (gồm `/admin/[...notFound]` & `/recruiter/[...notFound]`) |

---

## 2. Kết quả kiểm thử trình duyệt thực tế (`http://localhost:3000`)

| Trang / Luồng | Viewports đã kiểm tra | Console Errors | Tràn ngang | Accessibility | Trạng thái |
| --- | --- | --- | --- | --- | --- |
| `/forbidden` | `375×812`, `768×1024`, `1440×900`, `1920×1080` | `0` | Không (`scrollWidth <= innerWidth`) | Có `1` landmark `<main>`, vòng `:focus-visible` rõ khi nhấn `Tab` | **DONE** |
| `/admin/non-existent-route-check` (chưa đăng nhập) | `1440×900` | `0` | — | Redirect an toàn sang `/login?next=%2Fadmin%2Fnon-existent-route-check` | **DONE** |
| `/recruiter/non-existent-route-check` (chưa đăng nhập) | `1440×900` | `0` | — | Redirect an toàn sang `/login?next=%2Frecruiter%2Fnon-existent-route-check` | **DONE** |
| `/recruiter/dashboard` & `/recruiter/subscription` (chưa đăng nhập) | `1440×900` | `0` | — | Auth guard redirect đúng sang `/login?next=...` | **DONE** |
| 22 trang nội bộ sau đăng nhập (`/recruiter/**`, `/admin/**`) | — | — | — | Chưa thể đăng nhập E2E do 5 microservices backend (ports `8081–8085`) chưa chạy trên máy local (`/api/plans`, `/api/skills`, `/api/jobs` trả HTTP 500) | **BLOCKED (Backend offline)** |

---

## 3. Lỗi phát hiện & trạng thái xử lý

1. **Đã sửa trong Phase 1.5:**
   - **Bug khóa nút vĩnh viễn tại `/admin/companies`:** `setBusyCompanyId(company.id)` được gọi trước bước validate `rejectionReason`, khiến nút bị khóa nếu Admin bấm từ chối khi chưa nhập lý do → đã đưa bước validate lên trước.
   - **Nháy trắng màn hình khi đổi bộ lọc** tại `/recruiter/dashboard` và `/recruiter/jobs` → đã giữ dữ liệu cũ kết hợp `PortalRefreshingBadge`.
   - **Thiếu `PortalSearchInput`** tại `/admin/companies` và import rải rác `@/components/ui` tại `/recruiter/discovery` → đã chuẩn hóa 100% về `@/components/portal-ui`.
   - **Nhãn cột Kanban** `"Đề nghị / Đã tuyển"` → đã chuẩn hóa thành `"Đề nghị tuyển dụng"` (không gộp `OFFERED` thành `HIRED`).
2. **Ghi nhận ngoài phạm vi (chờ xác nhận):**
   - **`/login` Desktop (`1440×900`):** Ảnh nền `<Image fill>` che khuất toàn bộ form đăng nhập do `.career-auth-image` thiếu `position: relative` và layout 2 cột. Không tự ý sửa vì thuộc thành phần Auth/Candidate dùng chung; bản đề xuất CSS tối thiểu đã được ghi rõ trong báo cáo.


---

## 4. Cập nhật Kiểm thử Phase 1.6 (Auth Integration, Proxy, Candidate AI & Login Desktop)

| Hạng mục | Kết quả | Chi tiết |
| --- | --- | --- |
| ESLint (`npm run lint`) | **PASS** | 0 lỗi, 0 cảnh báo |
| Behavioral & Unit Tests (`npm test`) | **PASS** | **49 / 49** test cases đạt (bổ sung 6 behavioral tests trong `tests/auth-integration.test.mjs`) |
| Production Build (`npm run build`) | **PASS** | Next.js 16.5.0 Turbopack, **58 / 58** route |
| Live `/login` Desktop (`1440×900`, `1920×1080`) | **PASS** | Bố cục 2 cột chuẩn, ảnh nằm gọn cột phải, form nhập liệu & nút bấm thao tác bình thường, 0 lỗi console, 0 tràn ngang |
| Live `/login` Tablet (`768×1024`) & Mobile (`375×812`) | **PASS** | 1 cột căn giữa, ẩn ảnh cột phải, input/button thao tác tốt, 0 tràn ngang |
| Live `GET /api/internal/probe` | **PASS** | `proxy.js` chặn trả `403 Forbidden` |
| Live `POST /api/ai-chat` (header giả mạo `x-user-id`/`x-user-role`) | **PASS** | Trả `401 Unauthorized` (không tin identity header từ browser) |
| Browser E2E 22 trang nội bộ sau đăng nhập | **BLOCKED** | Chờ Docker / Backend microservices (ports `8081–8085`) khởi chạy để đăng nhập thực tế |
