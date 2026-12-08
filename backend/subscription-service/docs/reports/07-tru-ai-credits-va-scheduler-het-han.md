# [07] Trừ AI Credits nguyên tử, Scheduler hết hạn & Kiểm thử E2E — `subscription-service`

- **Ngày thực hiện:** 2026-12-08
- **Nhánh Git:** `lethanhhoang`
- **Tham chiếu tài liệu:** FR-09, Mục 1.3 (`ai-service` gọi trừ AI Credits), Bảng 19 (`user_subscriptions.status = EXPIRED`), Mục 2.3 (NFR hiệu năng & bảo mật).

## 1. Mục tiêu
Hoàn thiện 2 chức năng cuối của `subscription-service`:
1. Endpoint nội bộ `POST /internal/subs/{userId}/credits/consume` trừ AI Credits nguyên tử chống race condition cho `ai-service`.
2. Scheduler định kỳ (`SubscriptionExpirationScheduler`) tự động chuyển các gói `ACTIVE` đã quá `end_date` sang `EXPIRED`.
3. Đóng gói JAR (`.\mvnw.cmd clean package`) và chạy kiểm thử E2E trực tiếp trên cổng `8085` với MySQL 8.4.3 thật (`tvn_sub_db`).

## 2. File đã tạo / sửa
- [ConsumeCreditsRequest.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/subscription/dto/request/ConsumeCreditsRequest.java) & [ConsumeCreditsResponse.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/subscription/dto/response/ConsumeCreditsResponse.java)
- [SubscriptionService.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/subscription/service/SubscriptionService.java) & [SubscriptionServiceImpl.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/subscription/service/impl/SubscriptionServiceImpl.java) — Bổ sung `consumeAiCredits` và `expireOutdatedSubscriptions`.
- [InternalSubscriptionController.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/internal/controller/InternalSubscriptionController.java) — Thêm `POST /internal/subs/{userId}/credits/consume`.
- [SubscriptionExpirationScheduler.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/scheduler/SubscriptionExpirationScheduler.java) — Cron mặc định mỗi 15 phút (`app.subscription.expiration-cron`).
- Cập nhật test: [SubscriptionServiceImplTest.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/test/java/com/timviecnhanh/subscription/subscription/SubscriptionServiceImplTest.java), [SubscriptionControllerWebMvcTest.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/test/java/com/timviecnhanh/subscription/subscription/SubscriptionControllerWebMvcTest.java).
- Cập nhật [API_CONTRACT.md](file:///d:/tim-viec-nhanh/backend/subscription-service/docs/API_CONTRACT.md) và bổ sung hướng dẫn vào [README.md](file:///d:/tim-viec-nhanh/backend/subscription-service/README.md).

## 3. API
- `POST /internal/subs/{userId}/credits/consume` (Bắt buộc header `X-Internal-Token`) — Body `{ "amount": 1..100, "reason": "..." }`, trả `200` kèm `remainingCredits` hoặc `409 SUB_409_CREDITS` nếu không đủ số dư.

## 4. Quy tắc nghiệp vụ & bảo mật đã áp dụng
- **Chống race condition:** Dùng câu lệnh SQL cập nhật nguyên tử `UPDATE user_subscriptions SET ai_credits_remaining = ai_credits_remaining - :amount WHERE id = :id AND status = 'ACTIVE' AND ai_credits_remaining >= :amount`.
- **Bảo vệ API nội bộ:** Yêu cầu `X-Internal-Token` và validate `1 <= amount <= 100`.
- **Tự động hết hạn gói:** Scheduler chạy định kỳ chuyển các gói quá `end_date` sang `EXPIRED` để đồng bộ trạng thái CSDL.

## 5. Kiểm thử
### 5.1. Kiểm thử tự động (`.\mvnw.cmd clean package`)
- **Kết quả:** **70/70 PASS** (0 Failures, 0 Errors, 0 Skipped), đóng gói `subscription-service-1.0.0-SNAPSHOT.jar` thành công:
  - `CommonUtilsUnitTest`: 3 PASS
  - `SecurityAndExceptionWebMvcTest`: 12 PASS
  - `PaymentStatusStateMachineTest`: 3 PASS
  - `SandboxPaymentGatewayTest`: 2 PASS
  - `SubscriptionSchemaAndRepositoryMysqlTest` (MySQL thật): 4 PASS
  - `PlanControllerWebMvcTest`: 6 PASS
  - `PlanServiceImplTest`: 6 PASS
  - `PaymentControllerWebMvcTest`: 7 PASS
  - `PaymentServiceImplTest`: 11 PASS
  - `SubscriptionControllerWebMvcTest`: 6 PASS (+1 mới)
  - `SubscriptionServiceImplTest`: 10 PASS (+3 mới)

### 5.2. Kiểm thử E2E trực tiếp trên service thật (`http://localhost:8085`, MySQL `tvn_sub_db`)
1. `GET /actuator/health` → `UP`
2. `GET /api/plans` → 3 gói (`FREE_CANDIDATE`, `PRO_STUDENT_MONTHLY`, `RECRUITER_BASIC`)
3. `GET /api/subscriptions/me` (user `8888`) → `FREE_CANDIDATE`, `fallbackFree=true`, `maxMatchResults=5`
4. `POST /api/payments/checkout` (`PRO_STUDENT_MONTHLY`) → `amount=39000`, `status=PENDING`
5. `POST /api/payments/sandbox/simulate` lần 1 → `status=PAID`, `alreadyProcessed=false`
6. `POST /api/payments/sandbox/simulate` lần 2 (lặp lại) → `status=PAID`, `alreadyProcessed=true` (Idempotent, không cộng dồn)
7. `GET /api/subscriptions/me` (user `8888`) → `PRO_STUDENT_MONTHLY`, `maxMatchResults=50`, `aiCreditsRemaining=10`
8. `POST /internal/subs/8888/credits/consume` (`amount=3`) → `consumed=3`, `remaining=7`
*(Đã dọn sạch dữ liệu test của user `8888` sau khi kiểm thử xong.)*

## 6. Khác biệt so với tài liệu
Đã được ghi nhận và duyệt từ bước A2 trong [THAY_DOI_SO_VOI_TAI_LIEU.md](file:///d:/tim-viec-nhanh/backend/subscription-service/docs/THAY_DOI_SO_VOI_TAI_LIEU.md).

## 7. Trạng thái tổng thể `subscription-service`
**HOÀN THÀNH 100% GIAI ĐOẠN A (A1–A7).** Sẵn sàng chuyển sang **Giai đoạn B: `job-recruitment-service`**.
