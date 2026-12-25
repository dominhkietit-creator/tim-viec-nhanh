# FRONTEND STATUS – ADMIN & RECRUITER PORTALS (PHASE 1)

Cập nhật: 2026-12-23 | Phạm vi: Portal Layout, Design System, Employer Portal (`/recruiter/**`), Admin Portal (`/admin/**`). Không bao gồm Candidate và không chỉnh sửa Backend/AI.

## 1. Nền tảng Design System & Portal Layout

| Thành phần | Tệp | Trạng thái | Ghi chú |
|---|---|---|---|
| Portal Shell | `frontend/components/portal-shell.jsx`, `portal-shell.module.css` | **DONE** | Sidebar thu gọn desktop, drawer mobile `<1024px`, active indicator bar, focus-visible WCAG, breadcrumb động, route guard 403/404/error/loading, `<main>` landmark cho các trang trạng thái, hỗ trợ `prefers-reduced-motion`. |
| Portal UI Primitives | `frontend/components/portal-ui.jsx` | **DONE** | `PortalSearchInput` (có nút xóa nhanh), `PortalFilterBar`, `PortalTimeline`, `PortalConfirmModal`, `PortalDrawer`, `PortalPagination`, `PortalSkeleton`, `PortalErrorState`, `PortalEmptyState`, `PortalStatCard`, `PortalBarChart`, `PortalDropdown`, `PortalTooltip`. |

## 2. Hiện trạng theo từng module (Employer Portal)

| Module | Route | Trạng thái | API thật | Mock data | Loading / Empty / Error | Đồng nhất Portal UI |
|---|---|---|---|---|---|---|
| Employer Dashboard V2 | `/recruiter/dashboard` | **DONE** | Có (`/api/recruiter/dashboard`) | Không | Đầy đủ | Có |
| Hồ sơ & Xác minh DN | `/recruiter/company` | **DONE** | Có (`/api/companies/me`, assets) | Không | Đầy đủ | Có |
| Quản lý tin tuyển dụng V2 | `/recruiter/jobs` | **DONE** | Có (`/api/recruiter/jobs`, `bulk-close`, `duplicate`, `extend`, `reopen`) | Không | Đầy đủ | Có |
| Chi tiết tin (Job Detail) | `/recruiter/jobs/detail` | **DONE** | Có (`/api/recruiter/jobs/{id}/detail`) | Không | Đầy đủ | Có |
| Tạo & Chỉnh sửa tin + AI | `/recruiter/jobs/new`, `/recruiter/jobs/edit` | **DONE** | Có (`POST/PUT /api/jobs`, `/api/ai/recruiter/**`) | Không | Đầy đủ | Có |
| ATS – Hồ sơ ứng tuyển | `/recruiter/applications` | **DONE** | Có (Table + Kanban, `detail`, `ats`, `bulk-status`, `cv/download`) | Không | Đầy đủ | Có |
| Candidate Discovery | `/recruiter/discovery` | **PARTIAL** | Có (`/api/recruiter/discovery`) | Không | Có skeleton/empty | Có (còn `SkillChip` từ `ui.jsx`) |
| Lời mời đã gửi | `/recruiter/invitations` | **PARTIAL** | Có (`/api/recruiter/invitations`) | Không | Có empty | Có (phân trang client) |
| Gói dịch vụ & Thanh toán | `/recruiter/subscription` | **DONE** | Có (`/api/plans`, `/api/subscriptions/me`, `/api/payments/**`) | Không | Đầy đủ | Có (đã tách riêng khỏi Candidate) |
| Lịch phỏng vấn | `/recruiter/interviews` | **MISSING** | Chưa có API | Không | — | Chờ API từ Copilot |

## 3. Hiện trạng theo từng module (Admin Portal)

| Module | Route | Trạng thái | API thật | Mock data | Loading / Empty / Error | Đồng nhất Portal UI |
|---|---|---|---|---|---|---|
| Admin Dashboard | `/admin/dashboard` | **DONE** | Tổng hợp từ các service | Không | Đầy đủ | Có (chờ API analytics tổng hợp) |
| Xác minh doanh nghiệp | `/admin/companies` | **PARTIAL** | Có (`/api/admin/companies`) | Không | Đầy đủ | Có (chờ lịch sử xác minh + filter server) |
| Kiểm duyệt tin tuyển dụng | `/admin/jobs` | **PARTIAL** | Có (`/api/admin/jobs`) | Không | Đầy đủ | Có (chờ filter/pagination server) |
| Báo cáo vi phạm | `/admin/reports` | **PARTIAL** | Có (`/api/admin/reports`) | Không | Đầy đủ | Có (chờ filter/pagination server) |
| Quản lý người dùng | `/admin/users` | **PARTIAL** | Có (`/api/admin/users`) | Không | Đầy đủ | Có (chờ filter/pagination server) |
| Từ điển kỹ năng | `/admin/skills` | **DONE** | Có (`/api/admin/skills`) | Không | Đầy đủ | Có |
| Mẫu CV | `/admin/cv-templates` | **DONE** | Có (`/api/admin/cv-templates`) | Không | Đầy đủ | Có |
| Cấu hình gói dịch vụ | `/admin/plans` | **DONE** | Có (`GET/POST/PUT/PATCH /api/admin/plans`) | Không | Đầy đủ | Có |
| Đối soát giao dịch | `/admin/payments` | **DONE** | Có (`GET /api/admin/payments` server-side) | Không | Đầy đủ | Có |
| AI & chi phí | `/admin/ai-usage` | **DONE** | Có (`/api/admin/ai/usage`, `stats`) | Không | Đầy đủ | Có |
| Nhật ký truy cập hồ sơ | `/admin/access-logs` | **DONE** | Có (`/api/admin/access-logs`) | Không | Đầy đủ | Có |
| Quản lý doanh thu | `/admin/revenue` | **MISSING** | Chưa có API | Không | — | Chờ API từ Copilot |
| Trung tâm rủi ro (Risk Center) | `/admin/risk-center` | **MISSING** | Chưa có API | Không | — | Chờ API từ Copilot |
| Cấu hình hệ thống | `/admin/settings` | **MISSING** | Chưa có API | Không | — | Chờ API từ Copilot |
