# [01] Khởi tạo project & Khung nền bảo mật — `subscription-service`

- **Ngày thực hiện:** 2026-12-08
- **Nhánh Git:** `feature/job-subscription-backend`
- **Tham chiếu tài liệu:** Chương 1 (Kiến trúc Microservices, Port `8085`, DB `tvn_sub_db`), Mục 2.3 (NFR Bảo mật), Mục 6.3.4 (Gateway-Offloaded Authentication).

## 1. Mục tiêu
Khởi tạo dự án Maven độc lập cho `subscription-service` kế thừa phiên bản từ `backend/pom.xml` (Spring Boot `3.5.16`, Java `17`, Spring Cloud `2025.0.3`), thiết lập khung phản hồi chuẩn (`ApiResponse`, `PageResponse`), xử lý ngoại lệ tập trung, tầng bảo mật đọc header từ API Gateway, bảo vệ endpoint `/internal/**`, cấu hình Swagger UI và kiểm thử tự động.

## 2. File đã tạo / sửa
- [pom.xml](file:///d:/tim-viec-nhanh/backend/subscription-service/pom.xml) — Khai báo kế thừa `backend/pom.xml`, đầy đủ dependencies (Web, JPA, Validation, Security, MySQL, Flyway, OpenFeign, Eureka, Actuator, springdoc-openapi, Lombok).
- [application.yml](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/resources/application.yml), [application-dev.yml](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/resources/application-dev.yml), [application-prod.yml](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/resources/application-prod.yml), [.env.example](file:///d:/tim-viec-nhanh/backend/subscription-service/.env.example) — Cấu hình đa môi trường, biến môi trường cho secret, `ddl-auto: validate`, múi giờ `UTC`.
- [SubscriptionServiceApplication.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/SubscriptionServiceApplication.java) — Bật `@EnableScheduling`.
- [ApiResponse.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/common/dto/ApiResponse.java) & [PageResponse.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/common/dto/PageResponse.java) — Định dạng response và phân trang chuẩn (giới hạn `MAX_PAGE_SIZE = 50`).
- [ErrorCode.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/common/exception/ErrorCode.java), [BusinessException.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/common/exception/BusinessException.java), [GlobalExceptionHandler.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/common/exception/GlobalExceptionHandler.java) — Quản lý mã lỗi và xử lý lỗi tập trung không làm lộ stack trace.
- [UserRole.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/common/security/UserRole.java), [CurrentUser.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/common/security/CurrentUser.java), [SecurityConstants.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/common/security/SecurityConstants.java), [SecurityUtils.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/common/security/SecurityUtils.java)
- [GatewayHeaderAuthFilter.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/common/security/GatewayHeaderAuthFilter.java) & [InternalTokenAuthFilter.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/common/security/InternalTokenAuthFilter.java)
- [SecurityConfig.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/config/SecurityConfig.java) & [OpenApiConfig.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/config/OpenApiConfig.java)
- [SecurityAndExceptionWebMvcTest.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/test/java/com/timviecnhanh/subscription/common/SecurityAndExceptionWebMvcTest.java) & [CommonUtilsUnitTest.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/test/java/com/timviecnhanh/subscription/common/CommonUtilsUnitTest.java)
- [THAY_DOI_SO_VOI_TAI_LIEU.md](file:///d:/tim-viec-nhanh/backend/subscription-service/docs/THAY_DOI_SO_VOI_TAI_LIEU.md) & [API_CONTRACT.md](file:///d:/tim-viec-nhanh/backend/subscription-service/docs/API_CONTRACT.md)

*(File `README.md` có sẵn trong `subscription-service` và toàn bộ các thư mục khác ngoài `subscription-service` không bị sửa.)*

## 3. API (hạ tầng ở bước A1)
- `GET /actuator/health` — Public (kiểm tra tình trạng sống của service).
- `GET /swagger-ui.html`, `GET /v3/api-docs` — Public ở profile `dev` (tắt ở `prod`).

## 4. Quy tắc nghiệp vụ & bảo mật đã áp dụng
- **Gateway-Offloaded Authentication:** Đọc `X-User-Id` (bắt buộc số nguyên dương) và `X-User-Role` (`CANDIDATE` / `RECRUITER` / `ADMIN`), không tự verify JWT.
- **Bảo vệ `/internal/**`:** Yêu cầu `X-Internal-Token` so sánh constant-time (`MessageDigest.isEqual`) chống timing attack.
- **Phân quyền rõ ràng:** Public cho `GET /api/plans`, `POST /api/payments/webhook`, `/actuator/health`; `ROLE_ADMIN` cho `/api/admin/**`; `ROLE_INTERNAL` cho `/internal/**`; còn lại yêu cầu đăng nhập.
- **Chống rò rỉ lỗi:** `GlobalExceptionHandler` trả về mã lỗi chuẩn `SUB_500` cho ngoại lệ không mong muốn, không trả message nội bộ hay SQL.
- **An toàn dữ liệu:** Không lưu secret cứng cho production; tắt Swagger ở profile `prod`; `ddl-auto=validate`.

## 5. Kiểm thử
- **Lệnh chạy:** `.\mvnw.cmd clean test`
- **Kết quả:** **15/15 PASS** (0 Failures, 0 Errors, 0 Skipped):
  - `CommonUtilsUnitTest`: 3 test (giới hạn `PageResponse.sanitizeSize`, `sanitizePage`, phân tích `UserRole.fromHeader`).
  - `SecurityAndExceptionWebMvcTest`: 12 test (public endpoint, 401 thiếu header, 401 sai định dạng `X-User-Id`, 200 hợp lệ, 403 `CANDIDATE` gọi `/api/admin/**`, 200 `ADMIN`, 401 thiếu/sai `X-Internal-Token`, 200 đúng token, `BusinessException`, `@Valid` 400 kèm field map, 500 không rò rỉ message nội bộ).

## 6. Khác biệt so với tài liệu
Đã ghi chi tiết 4 mục vào [THAY_DOI_SO_VOI_TAI_LIEU.md](file:///d:/tim-viec-nhanh/backend/subscription-service/docs/THAY_DOI_SO_VOI_TAI_LIEU.md):
1. Khởi tạo wrapper từ Initializr 4.0.10 rồi kế thừa `backend/pom.xml` (Spring Boot 3.5.16).
2. Bổ sung header `X-Internal-Token` cho `/internal/**`.
3. Chuẩn hóa wrapper `ApiResponse<T>` / `PageResponse<T>` và múi giờ `UTC`.
4. Mặc định tắt Eureka (`EUREKA_ENABLED=false`) khi chạy độc lập.

## 7. Hạn chế / việc tiếp theo
- Chưa có bảng CSDL (Flyway migration `V1__init_schema.sql` và seed 3 gói sẽ làm ở bước **A2**).
- Máy hiện không có Docker (sẽ dùng MySQL 8.4.3 cục bộ cho kiểm thử tích hợp Flyway/JPA).
