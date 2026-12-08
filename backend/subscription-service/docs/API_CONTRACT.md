# Hợp đồng API — `subscription-service` (Port `8085`)

Tài liệu này mô tả các API Public (đi qua API Gateway `/api/**`) và Internal (`/internal/**`) của `subscription-service` để nhóm Frontend và các service Backend khác tích hợp.

## 1. Quy ước chung

- **Xác thực qua Gateway:** Các API yêu cầu đăng nhập đọc header `X-User-Id` (số nguyên dương) và `X-User-Role` (`CANDIDATE` | `RECRUITER` | `ADMIN`).
- **Xác thực nội bộ:** Toàn bộ endpoint `/internal/**` yêu cầu header `X-Internal-Token` khớp cấu hình `INTERNAL_API_TOKEN`.
- **Định dạng phản hồi chuẩn (`ApiResponse<T>`):**
```json
{
  "success": true,
  "code": "SUCCESS",
  "message": "Thành công",
  "data": {},
  "timestamp": "2026-12-08T09:30:00Z"
}
```
- **Swagger UI (môi trường dev):** `http://localhost:8085/swagger-ui.html`
- **Health Check:** `GET /actuator/health` (Public)

## 2. Public API (đang cập nhật theo từng chức năng)

*(Chưa có endpoint nghiệp vụ ở bước A1 — sẽ bổ sung từ bước A3 trở đi.)*

## 3. Internal API (đang cập nhật theo từng chức năng)

*(Sẽ bổ sung ở bước A4 và A7.)*
