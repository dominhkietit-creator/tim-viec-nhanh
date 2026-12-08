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

## 2. Public & Authenticated API

### 2.1. Quản lý Gói dịch vụ (Bước A3)

| Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|
| `GET` | `/api/plans` | Public | Lấy danh sách gói đang mở bán (`isActive = true`), sắp xếp giá tăng dần. Query tùy chọn: `targetRole=CANDIDATE\|RECRUITER`. |
| `GET` | `/api/plans/{code}` | Public | Xem chi tiết 1 gói đang mở bán theo `code` (vd: `PRO_STUDENT_MONTHLY`). Trả `404 SUB_404_PLAN` nếu không tồn tại hoặc đã ẩn. |
| `GET` | `/api/admin/plans` | `ADMIN` | Lấy toàn bộ danh sách gói (bao gồm cả gói đang ẩn). |
| `POST` | `/api/admin/plans` | `ADMIN` | Tạo gói dịch vụ mới. Validate đầu vào (`400 SUB_400_VALIDATION`), chống trùng mã `code` (`409 SUB_409`). |
| `PUT` | `/api/admin/plans/{id}` | `ADMIN` | Cập nhật cấu hình giá/quyền lợi của gói (không sửa `code` và `targetRole`). |
| `PATCH` | `/api/admin/plans/{id}/status?active=true\|false` | `ADMIN` | Bật/tắt trạng thái mở bán nhanh. |

**Ví dụ Response `GET /api/plans?targetRole=CANDIDATE`:**
```json
{
  "success": true,
  "code": "SUCCESS",
  "message": "Thành công",
  "data": [
    {
      "id": 1,
      "code": "FREE_CANDIDATE",
      "name": "Miễn phí (Sinh viên)",
      "targetRole": "CANDIDATE",
      "priceVnd": 0,
      "durationDays": 30,
      "maxMatchResults": 5,
      "autoRematchEnabled": false,
      "allowPremiumCvTemplates": false,
      "monthlyAiInterviews": 2,
      "bonusAiCredits": 0,
      "maxCandidateDiscoveryViews": 0,
      "isActive": true,
      "createdAt": "2026-12-08T12:29:50Z"
    }
  ],
  "timestamp": "2026-12-08T12:35:00Z"
}
```

## 3. Internal API (đang cập nhật theo từng chức năng)

*(Sẽ bổ sung ở bước A4 và A7.)*
