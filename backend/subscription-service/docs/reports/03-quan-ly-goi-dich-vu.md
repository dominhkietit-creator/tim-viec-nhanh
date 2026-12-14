# [03] Quản lý Gói dịch vụ (Public & Admin) — `subscription-service`

- **Ngày thực hiện:** 2026-12-08
- **Nhánh Git:** `lethanhhoang`
- **Tham chiếu tài liệu:** FR-09 (Quản lý động quyền lợi gói), Mục 2.1 (A4 Admin quản trị gói dịch vụ), Mục 6.1 STT 18 (`GET /api/plans`).

## 1. Mục tiêu
Cung cấp API công khai xem danh sách và chi tiết các gói dịch vụ đang mở bán (hỗ trợ lọc theo vai trò `CANDIDATE` / `RECRUITER`) và bộ API dành cho `ADMIN` tạo, cập nhật, bật/tắt trạng thái mở bán gói mà không cần sửa code cứng.

## 2. File đã tạo / sửa
- [PlanResponse.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/plan/dto/response/PlanResponse.java)
- [CreatePlanRequest.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/plan/dto/request/CreatePlanRequest.java) & [UpdatePlanRequest.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/plan/dto/request/UpdatePlanRequest.java)
- [PlanMapper.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/plan/mapper/PlanMapper.java)
- [PlanService.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/plan/service/PlanService.java) & [PlanServiceImpl.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/plan/service/impl/PlanServiceImpl.java)
- [PlanController.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/plan/controller/PlanController.java) & [AdminPlanController.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/plan/controller/AdminPlanController.java)
- [PlanServiceImplTest.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/test/java/com/timviecnhanh/subscription/plan/PlanServiceImplTest.java) & [PlanControllerWebMvcTest.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/test/java/com/timviecnhanh/subscription/plan/PlanControllerWebMvcTest.java)
- Cập nhật [API_CONTRACT.md](file:///d:/tim-viec-nhanh/backend/subscription-service/docs/API_CONTRACT.md) và [THAY_DOI_SO_VOI_TAI_LIEU.md](file:///d:/tim-viec-nhanh/backend/subscription-service/docs/THAY_DOI_SO_VOI_TAI_LIEU.md).

## 3. API
- `GET /api/plans` (Public, tùy chọn `?targetRole=CANDIDATE|RECRUITER`) — Danh sách gói đang mở bán, sắp xếp theo giá tăng dần.
- `GET /api/plans/{code}` (Public) — Chi tiết 1 gói đang mở bán; trả `404 SUB_404_PLAN` nếu không tồn tại hoặc đã bị ẩn.
- `GET /api/admin/plans` (`ADMIN`) — Xem toàn bộ gói (kể cả gói đang ẩn).
- `POST /api/admin/plans` (`ADMIN`) — Tạo gói mới (`201 Created`, chống trùng `code` -> `409 SUB_409`).
- `PUT /api/admin/plans/{id}` (`ADMIN`) — Cập nhật giá và hạn mức gói.
- `PATCH /api/admin/plans/{id}/status?active=true|false` (`ADMIN`) — Bật/tắt mở bán.

## 4. Quy tắc nghiệp vụ & bảo mật đã áp dụng
- Phân tách DTO hoàn toàn, không trả trực tiếp Entity `SubscriptionPlan`.
- Chuẩn hóa `code` sang chữ in hoa không khoảng trắng; không cho sửa `code` và `targetRole` khi cập nhật để bảo toàn dữ liệu đăng ký lịch sử.
- Validate chặt toàn bộ đầu vào (`@Valid`: định dạng `code`, giá `>= 0`, `durationDays` 1–3650, giới hạn quota hợp lý).
- Chặn `403 SUB_403` cho mọi vai trò không phải `ADMIN` trên `/api/admin/plans/**` ở cả tầng `SecurityConfig` lẫn `@PreAuthorize`.

## 5. Kiểm thử
- **Lệnh chạy:** `.\mvnw.cmd test`
- **Kết quả:** **34/34 PASS** (0 Failures, 0 Errors, 0 Skipped), trong đó thêm **12 test mới** cho bước A3:
  - `PlanServiceImplTest` (6 PASS): lọc theo `targetRole`, từ chối gói ẩn `isActive = false`, chuẩn hóa `code` khi tạo, chặn trùng `code` 409, cập nhật & bật/tắt trạng thái.
  - `PlanControllerWebMvcTest` (6 PASS): public `GET /api/plans`, 400 sai enum `targetRole`, 403 `CANDIDATE` gọi API Admin, 400 sai validate kèm field map, 201 tạo gói hợp lệ, 200 đổi trạng thái.

## 6. Khác biệt so với tài liệu
Đã ghi bổ sung 1 dòng vào [THAY_DOI_SO_VOI_TAI_LIEU.md](file:///d:/tim-viec-nhanh/backend/subscription-service/docs/THAY_DOI_SO_VOI_TAI_LIEU.md): bổ sung `GET /api/plans/{code}` và bộ `/api/admin/plans/**` phục vụ vai trò Admin A4 trong ma trận RBAC.

## 7. Việc tiếp theo
Bước **A4**: Gói hiện tại của người dùng (`GET /api/subscriptions/me`, tự áp quyền lợi gói Free mặc định khi chưa mua gói) + 2 API nội bộ theo hợp đồng Mục 6.2 (`GET /internal/subs/{userId}/quota`, `GET /internal/subs/{userId}/cv-access`).
