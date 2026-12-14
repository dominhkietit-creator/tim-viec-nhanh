# [02] Flyway Schema, Seed Data & Tầng Entity/Repository — `subscription-service`

- **Ngày thực hiện:** 2026-12-08
- **Nhánh Git:** `lethanhhoang`
- **Tham chiếu tài liệu:** Chương 5 Mục 5.5 & 5.6 (Tài liệu v2.0), Bảng 14–16 & Mục 4.1 (Tài liệu CSDL v1.0), Sơ đồ trạng thái Mục 4.3 (`payment_transactions`).

## 1. Mục tiêu
Khởi tạo đầy đủ 3 bảng của `tvn_sub_db` (`subscription_plans`, `user_subscriptions`, `payment_transactions`) và dữ liệu khởi tạo mẫu 3 gói dịch vụ bằng Flyway; xây dựng tầng Entity/Enum/Repository JPA (kèm máy trạng thái `PaymentStatus`, khóa bi quan `SELECT ... FOR UPDATE`, trừ AI Credits nguyên tử); kiểm thử trực tiếp trên MySQL 8.4.3 thật với `ddl-auto=validate`.

## 2. File đã tạo / sửa
- [V1__init_schema.sql](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/resources/db/migration/V1__init_schema.sql) — Tạo 3 bảng InnoDB `utf8mb4_unicode_ci`, đầy đủ ràng buộc `UNIQUE`, FK nội bộ và Index `idx_sub_active(user_id, status, end_date)`, `idx_payment_user_created`.
- [V2__seed_subscription_plans.sql](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/resources/db/migration/V2__seed_subscription_plans.sql) — Seed 3 gói chuẩn: `FREE_CANDIDATE`, `PRO_STUDENT_MONTHLY` (39.000đ), `RECRUITER_BASIC` (500.000đ).
- [PlanTargetRole.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/plan/enums/PlanTargetRole.java), [SubscriptionPlan.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/plan/entity/SubscriptionPlan.java), [SubscriptionPlanRepository.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/plan/repository/SubscriptionPlanRepository.java)
- [SubscriptionStatus.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/subscription/enums/SubscriptionStatus.java), [UserSubscription.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/subscription/entity/UserSubscription.java), [UserSubscriptionRepository.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/subscription/repository/UserSubscriptionRepository.java)
- [PaymentMethod.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/payment/enums/PaymentMethod.java), [PaymentStatus.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/payment/enums/PaymentStatus.java), [PaymentTransaction.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/payment/entity/PaymentTransaction.java), [PaymentTransactionRepository.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/payment/repository/PaymentTransactionRepository.java)
- [PaymentStatusStateMachineTest.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/test/java/com/timviecnhanh/subscription/payment/PaymentStatusStateMachineTest.java) & [SubscriptionSchemaAndRepositoryMysqlTest.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/test/java/com/timviecnhanh/subscription/persistence/SubscriptionSchemaAndRepositoryMysqlTest.java)
- [application-test.yml](file:///d:/tim-viec-nhanh/backend/subscription-service/src/test/resources/application-test.yml) — Cấu hình DB test riêng `tvn_sub_db_test` trên MySQL cục bộ.
- [THAY_DOI_SO_VOI_TAI_LIEU.md](file:///d:/tim-viec-nhanh/backend/subscription-service/docs/THAY_DOI_SO_VOI_TAI_LIEU.md) — Đã cập nhật đầy đủ 5 quyết định mới đã được duyệt để báo nhóm.

## 3. API
Bước A2 tập trung vào tầng CSDL & Repository; chưa mở thêm REST API (sẽ mở từ bước **A3**).

## 4. Quy tắc nghiệp vụ & bảo mật đã áp dụng
- **Database-per-Service:** `user_id` chỉ lưu `BIGINT UNSIGNED` kèm Index, không tạo Foreign Key chéo sang `tvn_user_db`.
- **Kiểm soát trạng thái tập trung (Mục 4.3):** `PaymentStatus.canTransitionTo(...)` và `PaymentTransaction.transitionTo(...)` chỉ cho phép `PENDING -> PAID (-> REFUNDED)` hoặc `PENDING -> FAILED`.
- **Sẵn sàng chống lặp Webhook (Mục 6.3.3):** `PaymentTransactionRepository.findByOrderCodeForUpdate` sử dụng `@Lock(LockModeType.PESSIMISTIC_WRITE)` (`SELECT ... FOR UPDATE`) kết hợp ràng buộc `UNIQUE(order_code)`.
- **Trừ AI Credits nguyên tử:** `UserSubscriptionRepository.consumeAiCreditsAtomically` cập nhật trực tiếp kèm điều kiện `ai_credits_remaining >= :amount` ngay tại tầng SQL, chống race condition.

## 5. Kiểm thử
- **Lệnh chạy:** `.\mvnw.cmd clean test`
- **Kết quả:** **22/22 PASS** (0 Failures, 0 Errors, 0 Skipped):
  - `CommonUtilsUnitTest`: 3 PASS
  - `SecurityAndExceptionWebMvcTest`: 12 PASS
  - `PaymentStatusStateMachineTest`: 3 PASS (chuyển trạng thái hợp lệ, chặn chuyển trái phép, `transitionTo` ném `INVALID_STATE_TRANSITION`)
  - `SubscriptionSchemaAndRepositoryMysqlTest` (MySQL 8.4.3 thật `tvn_sub_db_test`): 4 PASS (xác nhận Flyway V1+V2 & Hibernate `ddl-auto=validate`, 3 gói seed data, trừ credits nguyên tử, đánh dấu hết hạn hàng loạt, lưu cột JSON `webhook_payload` + khóa `FOR UPDATE` + ràng buộc `UNIQUE(order_code)`).

## 6. Khác biệt so với tài liệu
Đã cập nhật đầy đủ vào [THAY_DOI_SO_VOI_TAI_LIEU.md](file:///d:/tim-viec-nhanh/backend/subscription-service/docs/THAY_DOI_SO_VOI_TAI_LIEU.md) (bao gồm chốt `BANK_TRANSFER` theo Tài liệu CSDL v1.0 thay vì viết tắt `BANK` ở bản v2.0).

## 7. Việc tiếp theo
Bước **A3**: API quản lý gói dịch vụ — `GET /api/plans` (Public, lọc theo `targetRole`) và các API quản trị gói cho `ADMIN` (`/api/admin/plans/**`), kèm DTO, validation, unit/WebMvc test và cập nhật `API_CONTRACT.md`.
