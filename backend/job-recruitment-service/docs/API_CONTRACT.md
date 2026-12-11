# Hợp đồng API — `job-recruitment-service` (Port `8083`)

Tài liệu này mô tả các API Public (qua API Gateway `/api/**`), Internal cung cấp cho service khác (`/internal/**`) và các Internal API mà `job-recruitment-service` cần gọi sang service lân cận.

## 1. Quy ước chung

- **Xác thực qua Gateway:** Các API yêu cầu đăng nhập đọc header `X-User-Id` (số nguyên dương) và `X-User-Role` (`CANDIDATE` | `RECRUITER` | `ADMIN`).
- **Xác thực nội bộ:** Toàn bộ endpoint `/internal/**` yêu cầu header `X-Internal-Token` khớp cấu hình `INTERNAL_API_TOKEN`.
- **Định dạng phản hồi chuẩn (`ApiResponse<T>`):** đồng bộ 100% với `subscription-service` (`{ success, code, message, data, timestamp }`).
- **Swagger UI (profile `dev`):** `http://localhost:8083/swagger-ui.html`
- **Health Check:** `GET /actuator/health` (Public)

## 2. Public & Authenticated API (đang cập nhật theo từng bước B3 → B12)

*(Chưa có endpoint nghiệp vụ ở bước B1 — sẽ cập nhật chi tiết từ bước B3 trở đi.)*

## 3. Internal API cung cấp cho service khác (Bắt buộc `X-Internal-Token`)

- `GET /internal/jobs/published-summary` — cho `ai-service` (sẽ triển khai ở bước B7).
- `GET /internal/skills` — cho `cv-service` (sẽ triển khai ở bước B3).

## 4. Internal API mà `job-recruitment-service` cần gọi sang service khác (Bước B10)

- `subscription-service`: `GET /internal/subs/{userId}/quota?role=RECRUITER` *(đã hoàn thiện ở Giai đoạn A)*.
- `auth-user-service`: `GET /internal/candidates/discoverable`, `GET /internal/candidates/{userId}/contact`.
- `cv-service`: `GET /internal/cvs/{cvId}/summary` *(đề xuất bổ sung theo Mục 1.3)*.
