# [01] Khởi tạo project & Khung nền bảo mật — `job-recruitment-service`

- **Ngày thực hiện:** 2026-12-11
- **Nhánh Git:** `lethanhhoang`
- **Tham chiếu tài liệu:** Chương 1 (Kiến trúc Microservices, Port `8083`, DB `tvn_job_db`), Mục 2.3 (NFR Bảo mật, Timeout OpenFeign 3–5s), Mục 6.3.4 (Gateway-Offloaded Authentication).

## 1. Mục tiêu
Khởi tạo dự án Maven độc lập cho `job-recruitment-service` kế thừa `backend/pom.xml` (Spring Boot `3.5.16`, Java `17`, Spring Cloud `2025.0.3`), thiết lập khung phản hồi chuẩn đồng bộ với `subscription-service`, tiện ích chuẩn hóa tiếng Việt (`SlugUtil`), tầng bảo mật đọc header Gateway + `X-Internal-Token`, cấu hình OpenFeign timeout 3–5s và ghi nhận đầy đủ các quyết định phân tích/thiết kế cần báo nhóm.

## 2. File đã tạo / sửa
- [pom.xml](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/pom.xml) — Kế thừa `backend/pom.xml`, đầy đủ dependencies (Web, JPA, Validation, Security, MySQL, Flyway, OpenFeign, Eureka, Actuator, springdoc-openapi, Lombok).
- [application.yml](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/resources/application.yml), [application-dev.yml](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/resources/application-dev.yml), [application-prod.yml](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/resources/application-prod.yml), [.env.example](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/.env.example)
- [JobRecruitmentServiceApplication.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/JobRecruitmentServiceApplication.java) — Bật `@EnableFeignClients` và `@EnableScheduling`.
- [ApiResponse.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/common/dto/ApiResponse.java), [PageResponse.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/common/dto/PageResponse.java), [SlugUtil.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/common/util/SlugUtil.java)
- [ErrorCode.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/common/exception/ErrorCode.java), [BusinessException.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/common/exception/BusinessException.java), [GlobalExceptionHandler.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/common/exception/GlobalExceptionHandler.java)
- [UserRole.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/common/security/UserRole.java), [CurrentUser.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/common/security/CurrentUser.java), [SecurityConstants.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/common/security/SecurityConstants.java), [SecurityUtils.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/common/security/SecurityUtils.java), [GatewayHeaderAuthFilter.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/common/security/GatewayHeaderAuthFilter.java), [InternalTokenAuthFilter.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/common/security/InternalTokenAuthFilter.java)
- [SecurityConfig.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/config/SecurityConfig.java), [OpenApiConfig.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/config/OpenApiConfig.java), [FeignInternalTokenConfig.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/main/java/com/timviecnhanh/job/config/FeignInternalTokenConfig.java)
- [CommonUtilsUnitTest.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/test/java/com/timviecnhanh/job/common/CommonUtilsUnitTest.java), [SecurityAndExceptionWebMvcTest.java](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/src/test/java/com/timviecnhanh/job/common/SecurityAndExceptionWebMvcTest.java)
- [THAY_DOI_SO_VOI_TAI_LIEU.md](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/docs/THAY_DOI_SO_VOI_TAI_LIEU.md) & [API_CONTRACT.md](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/docs/API_CONTRACT.md)

*(Giữ nguyên `README.md` có sẵn, không đụng file nào ngoài `backend/job-recruitment-service/`.)*

## 3. API (hạ tầng ở bước B1)
- `GET /actuator/health` (Public)
- `GET /swagger-ui.html`, `GET /v3/api-docs` (Public ở profile `dev`, tắt ở `prod`)

## 4. Quy tắc nghiệp vụ & bảo mật đã áp dụng
- **Phân quyền route rõ ràng:** Public cho `GET /api/jobs/**`, `GET /api/skills/**`; `ROLE_RECRUITER` cho `/api/recruiter/**`; `ROLE_ADMIN` cho `/api/admin/**`; `ROLE_INTERNAL` (kèm `X-Internal-Token` constant-time) cho `/internal/**`.
- **OpenFeign an toàn:** Timeout CRUD cố định `connectTimeout=3000ms`, `readTimeout=5000ms` (đúng NFR Mục 2.3), tự động gắn header `X-Internal-Token` cho mọi lời gọi nội bộ.
- **Chống rò rỉ thông tin:** `GlobalExceptionHandler` trả mã lỗi tiền tố `JOB_` chuẩn hóa, che toàn bộ lỗi hệ thống 500.

## 5. Kiểm thử
- **Lệnh chạy:** `.\mvnw.cmd clean test`
- **Kết quả:** **9/9 PASS** (0 Failures, 0 Errors, 0 Skipped):
  - `CommonUtilsUnitTest` (3 PASS): chuẩn hóa tiếng Việt có dấu & chữ `đ/Đ` của `SlugUtil`, giới hạn phân trang `PageResponse`, phân tích `UserRole.fromHeader`.
  - `SecurityAndExceptionWebMvcTest` (6 PASS): public `/api/jobs` & `/api/skills`, 401 `POST /api/jobs` thiếu header, 403/200 `/api/recruiter/**`, 403/200 `/api/admin/**`, 401/200 `/internal/**` với `X-Internal-Token`, xử lý `BusinessException` / Validation 400 / che lỗi 500.

## 6. Quyết định thiết kế & Khác biệt so với tài liệu
Toàn bộ 8 điểm phân tích và đề xuất đã được ghi rõ kèm đối chiếu tài liệu trong [THAY_DOI_SO_VOI_TAI_LIEU.md](file:///d:/tim-viec-nhanh/backend/job-recruitment-service/docs/THAY_DOI_SO_VOI_TAI_LIEU.md) để báo nhóm.

## 7. Việc tiếp theo
Bước **B2**: Flyway migration tạo đủ 8 bảng của `tvn_job_db` (`skills`, `companies`, `jobs`, `job_skills`, `job_reports`, `applications`, `job_invitations`, `candidate_access_logs`) + Seed 7 kỹ năng mẫu + JPA Entities, Enums, State Machines & Repository tests trên MySQL 8 thật.
