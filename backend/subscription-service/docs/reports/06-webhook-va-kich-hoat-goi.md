# [06] Đối soát Webhook Thanh toán, Idempotency & Kích hoạt / Gia hạn Gói — `subscription-service`

- **Ngày thực hiện:** 2026-12-08
- **Nhánh Git:** `lethanhhoang`
- **Tham chiếu tài liệu:** FR-09, UC-05 (Bước 7–11 & A1/A2/A3/E1), Mục 4.3 (Sơ đồ trạng thái `payment_transactions`), Mục 6.1 STT 20 (`POST /api/payments/webhook`), Mục 6.3.3 (Idempotency).

## 1. Mục tiêu
Xây dựng hoàn chỉnh luồng đối soát Webhook thanh toán bảo mật (xác minh chữ ký HMAC-SHA256, khóa bi quan `SELECT ... FOR UPDATE`, Idempotent chống cộng dồn khi callback trùng lặp, đối soát số tiền, lưu payload kiểm toán), tự động kích hoạt/gia hạn/chuyển gói dịch vụ trong cùng 1 transaction, và bổ sung endpoint giả lập Sandbox (`@Profile({"dev", "test"})`) để demo MVP.

## 2. File đã tạo / sửa
- [WebhookResultResponse.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/payment/dto/response/WebhookResultResponse.java) & [SandboxSimulateRequest.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/payment/dto/request/SandboxSimulateRequest.java)
- [SubscriptionService.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/subscription/service/SubscriptionService.java) & [SubscriptionServiceImpl.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/subscription/service/impl/SubscriptionServiceImpl.java) — Bổ sung `activateOrExtendSubscription`.
- [PaymentService.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/payment/service/PaymentService.java) & [PaymentServiceImpl.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/payment/service/impl/PaymentServiceImpl.java) — Bổ sung `handleWebhook` và `simulateSandboxCallback`.
- [PaymentController.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/payment/controller/PaymentController.java) — Thêm `POST /api/payments/webhook`.
- [SandboxPaymentController.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/payment/controller/SandboxPaymentController.java) — Thêm `POST /api/payments/sandbox/simulate` (chỉ bật ở `dev`/`test`).
- Cập nhật test: [PaymentServiceImplTest.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/test/java/com/timviecnhanh/subscription/payment/PaymentServiceImplTest.java), [SubscriptionServiceImplTest.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/test/java/com/timviecnhanh/subscription/subscription/SubscriptionServiceImplTest.java), [PaymentControllerWebMvcTest.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/test/java/com/timviecnhanh/subscription/payment/PaymentControllerWebMvcTest.java).
- Cập nhật [API_CONTRACT.md](file:///d:/tim-viec-nhanh/backend/subscription-service/docs/API_CONTRACT.md) và [THAY_DOI_SO_VOI_TAI_LIEU.md](file:///d:/tim-viec-nhanh/backend/subscription-service/docs/THAY_DOI_SO_VOI_TAI_LIEU.md).

## 3. API
- `POST /api/payments/webhook` (Payment Gateway — bảo vệ bằng chữ ký HMAC-SHA256) — Đối soát giao dịch và kích hoạt gói.
- `POST /api/payments/sandbox/simulate` (`CANDIDATE` | `RECRUITER`, chỉ bật ở `dev`/`test`) — Giả lập callback Sandbox cho đơn hàng của chính user đang đăng nhập.

## 4. Quy tắc nghiệp vụ & bảo mật đã áp dụng
- **Xác minh chữ ký trước khi chạm CSDL (UC-05 E1):** Chữ ký sai → trả `400 SUB_400_SIGNATURE`, log cảnh báo, không thay đổi trạng thái đơn và không kích hoạt gói.
- Backend khóa đơn theo `orderCode`, kiểm tra kênh, số tiền và kết quả trước khi nhận diện thông báo lặp. Với đơn đã xử lý, chỉ trả `alreadyProcessed=true` khi mã giao dịch và kết quả khớp. Gửi lại thông báo thành công ban đầu sau khi hoàn tiền vẫn giữ trạng thái `REFUNDED`. Mã giao dịch hoặc kết quả mâu thuẫn trả HTTP 409.
- Chỉ nhận `SUCCESS` và `FAILED`. Kênh không khớp hoặc mã kết quả ngoài danh sách trả HTTP 400 và giữ nguyên trạng thái. Giới hạn mã đơn 80 ký tự, mã giao dịch của cổng 120 ký tự.
- **Đối soát số tiền:** Nếu `webhook.amountVnd != tx.amountVnd` → trả `400 SUB_400_AMOUNT`, không kích hoạt gói.
- **Toàn vẹn giao dịch:** Chuyển `payment_transactions.status` sang `PAID` và kích hoạt/gia hạn `user_subscriptions` nằm trong cùng 1 `@Transactional`.
- **Quy tắc gia hạn / đổi gói:** Cùng gói → cộng dồn `durationDays` từ `endDate` hiện tại + cộng `bonusAiCredits`; khác gói → chuyển gói cũ `CANCELLED`, tạo gói mới `ACTIVE` và bảo toàn credits cũ + cộng credits mới.
- **Cô lập môi trường Sandbox:** `SandboxPaymentController` gắn `@Profile({"dev", "test"})` và kiểm tra quyền sở hữu `tx.userId == currentUser.userId()` chống IDOR.

## 5. Kiểm thử
- **Lệnh chạy:** `.\mvnw.cmd test`
- **Kết quả:** **66/66 PASS** (0 Failures, 0 Errors, 0 Skipped), trong đó thêm **11 test mới** cho bước A6:
  - `PaymentServiceImplTest` (+6 PASS): chữ ký sai, `SUCCESS` kích hoạt gói, callback lặp lại Idempotent không kích hoạt lần 2, sai số tiền, `FAILED` không kích hoạt, chặn IDOR trên Sandbox simulator.
  - `SubscriptionServiceImplTest` (+3 PASS): kích hoạt gói mới, gia hạn cộng dồn ngày + credits, đổi gói khác hủy gói cũ + bảo toàn credits.
  - `PaymentControllerWebMvcTest` (+2 PASS): `/api/payments/webhook` public trả 200, `/api/payments/sandbox/simulate` yêu cầu đăng nhập (401/200).

## 6. Khác biệt so với tài liệu
Đã ghi vào [THAY_DOI_SO_VOI_TAI_LIEU.md](file:///d:/tim-viec-nhanh/backend/subscription-service/docs/THAY_DOI_SO_VOI_TAI_LIEU.md): bổ sung `POST /api/payments/sandbox/simulate` (chỉ bật ở `dev`/`test`) phục vụ demo cuộc thi MVP.

## 7. Việc tiếp theo
Bước **A7** (bước cuối của `subscription-service`): API nội bộ trừ AI Credits nguyên tử (`POST /internal/subs/{userId}/credits/consume`) + Scheduler tự động chuyển gói quá hạn sang `EXPIRED` + kiểm thử chạy service thật trên MySQL `tvn_sub_db`.
