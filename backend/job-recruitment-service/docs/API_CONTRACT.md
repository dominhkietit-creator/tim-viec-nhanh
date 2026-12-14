# Hợp đồng API — `job-recruitment-service` (Port `8083`)

Tài liệu này mô tả các API Public (qua API Gateway `/api/**`), Internal cung cấp cho service khác (`/internal/**`) và các Internal API mà `job-recruitment-service` cần gọi sang service lân cận.

## 1. Quy ước chung

- **Xác thực qua Gateway:** Các API yêu cầu đăng nhập đọc header `X-User-Id` (số nguyên dương) và `X-User-Role` (`CANDIDATE` | `RECRUITER` | `ADMIN`).
- **Xác thực nội bộ:** Toàn bộ endpoint `/internal/**` yêu cầu header `X-Internal-Token` khớp cấu hình `INTERNAL_API_TOKEN`.
- **Định dạng phản hồi chuẩn (`ApiResponse<T>`):** đồng bộ 100% với `subscription-service` (`{ success, code, message, data, timestamp }`).
- **Swagger UI (profile `dev`):** `http://localhost:8083/swagger-ui.html`
- **Health Check:** `GET /actuator/health` (Public)

## 2. Public & Authenticated API

### 2.1. Từ điển Kỹ năng chuẩn hóa (Bước B3)

| Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|
| `GET` | `/api/skills?keyword=...&category=TECHNICAL\|SOFT_SKILL\|LANGUAGE\|TOOL\|DOMAIN` | Public | Tìm kiếm / gợi ý kỹ năng theo tên chuẩn, slug hoặc từ đồng nghĩa (`aliases`). |
| `GET` | `/api/skills/{id}` | Public | Xem chi tiết một kỹ năng theo ID. |
| `POST` | `/api/admin/skills` | `ADMIN` | Thêm kỹ năng mới (`201 Created`, tự sinh `normalizedName`, chống trùng `409 JOB_409`). |
| `PUT` | `/api/admin/skills/{id}` | `ADMIN` | Cập nhật tên, nhóm và danh sách `aliases` của kỹ năng. |
| `DELETE` | `/api/admin/skills/{id}` | `ADMIN` | Xóa kỹ năng (chặn `409` nếu đang được JD tham chiếu). |

## 3. Internal API cung cấp cho service khác (Bắt buộc `X-Internal-Token`)

- `GET /internal/skills?ids=1,2&names=React.js,Spring` — cho `cv-service` tra cứu theo ID hoặc ánh xạ tên thô (khớp cả `aliases`) về bộ kỹ năng chuẩn *(đã hoàn thiện ở bước B3)*.
- `GET /internal/jobs/published-summary` — cho `ai-service` (sẽ triển khai ở bước B7).

## 4. Internal API mà `job-recruitment-service` cần gọi sang service khác (Bước B10)

- `subscription-service`: `GET /internal/subs/{userId}/quota?role=RECRUITER` *(đã hoàn thiện ở Giai đoạn A)*.
- `auth-user-service`: `GET /internal/candidates/discoverable`, `GET /internal/candidates/{userId}/contact`.
- `cv-service`: `GET /internal/cvs/{cvId}/summary` *(đề xuất bổ sung theo Mục 1.3)*.
