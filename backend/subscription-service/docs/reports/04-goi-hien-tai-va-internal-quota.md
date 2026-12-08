# [04] Gói hiện tại & Hợp đồng Internal Quota / CV Access — `subscription-service`

- **Ngày thực hiện:** 2026-12-08
- **Nhánh Git:** `lethanhhoang`
- **Tham chiếu tài liệu:** FR-09 (Quản lý hạn mức động), Mục 1.3 (Quy hoạch giao tiếp nội bộ), Mục 6.2 STT 1 (`GET /internal/subs/{userId}/quota`) & STT 6 (`GET /internal/subs/{userId}/cv-access`).

## 1. Mục tiêu
Cung cấp API cho người dùng xem gói dịch vụ đang có hiệu lực (`GET /api/subscriptions/me`), tự động áp quyền lợi gói Free mặc định theo vai trò khi chưa mua gói (đọc động từ `subscription_plans`), đồng thời hoàn thiện 2 API nội bộ theo Hợp đồng 6.2 cho `ai-service`, `job-recruitment-service` và `cv-service`.

## 2. File đã tạo / sửa
- [MySubscriptionResponse.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/subscription/dto/response/MySubscriptionResponse.java), [QuotaDTO.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/subscription/dto/response/QuotaDTO.java), [CvAccessDTO.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/subscription/dto/response/CvAccessDTO.java)
- [SubscriptionService.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/subscription/service/SubscriptionService.java) & [SubscriptionServiceImpl.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/subscription/service/impl/SubscriptionServiceImpl.java)
- [SubscriptionController.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/subscription/controller/SubscriptionController.java) & [InternalSubscriptionController.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/internal/controller/InternalSubscriptionController.java)
- [SubscriptionServiceImplTest.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/test/java/com/timviecnhanh/subscription/subscription/SubscriptionServiceImplTest.java) & [SubscriptionControllerWebMvcTest.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/test/java/com/timviecnhanh/subscription/subscription/SubscriptionControllerWebMvcTest.java)
- Cập nhật [API_CONTRACT.md](file:///d:/tim-viec-nhanh/backend/subscription-service/docs/API_CONTRACT.md) và [THAY_DOI_SO_VOI_TAI_LIEU.md](file:///d:/tim-viec-nhanh/backend/subscription-service/docs/THAY_DOI_SO_VOI_TAI_LIEU.md).

## 3. API
- `GET /api/subscriptions/me` (Yêu cầu đăng nhập) — Trả gói đang `ACTIVE` còn hạn của người dùng, hoặc gói Free mặc định theo `X-User-Role`.
- `GET /internal/subs/{userId}/quota?role=CANDIDATE|RECRUITER` (`X-Internal-Token`) — Trả `QuotaDTO` cho `ai-service` và `job-recruitment-service`.
- `GET /internal/subs/{userId}/cv-access` (`X-Internal-Token`) — Trả `CvAccessDTO` (`allowPremiumCvTemplates`) cho `cv-service`.

## 4. Quy tắc nghiệp vụ & bảo mật đã áp dụng
- Quyền lợi Free của Ứng viên được nạp **động** từ bản ghi `FREE_CANDIDATE` trong `subscription_plans` (có lớp fallback an toàn nếu DB thiếu seed).
- Nhà tuyển dụng chưa mua gói B2B luôn nhận `maxCandidateDiscoveryViews = 0` (chặn Candidate Discovery theo UC-04).
- Endpoint `/api/subscriptions/me` chỉ đọc `userId` từ `SecurityUtils.requireCurrentUser()` (chống IDOR).
- Endpoint `/internal/**` bắt buộc qua `InternalTokenAuthFilter` (`X-Internal-Token`).

## 5. Kiểm thử
- **Lệnh chạy:** `.\mvnw.cmd test`
- **Kết quả:** **43/43 PASS** (0 Failures, 0 Errors, 0 Skipped), trong đó thêm **9 test mới** cho bước A4:
  - `SubscriptionServiceImplTest` (4 PASS): user có gói Pro ACTIVE, Candidate fallback `FREE_CANDIDATE`, Recruiter chưa có gói B2B, fallback an toàn khi thiếu seed.
  - `SubscriptionControllerWebMvcTest` (5 PASS): 401 thiếu header Gateway, 200 `/api/subscriptions/me`, 401 thiếu `X-Internal-Token`, 200 `/internal/subs/{id}/quota`, 200 `/internal/subs/{id}/cv-access`.

## 6. Khác biệt so với tài liệu
Đã ghi vào [THAY_DOI_SO_VOI_TAI_LIEU.md](file:///d:/tim-viec-nhanh/backend/subscription-service/docs/THAY_DOI_SO_VOI_TAI_LIEU.md): bổ sung `GET /api/subscriptions/me` và query tùy chọn `?role=` trên `/internal/subs/{userId}/quota`.

## 7. Việc tiếp theo
Bước **A5**: Khởi tạo thanh toán (`POST /api/payments/checkout`), lịch sử giao dịch (`GET /api/payments/me`) và kiến trúc Strategy `PaymentGateway` kèm triển khai `SandboxPaymentGateway` (ký HMAC-SHA256).
