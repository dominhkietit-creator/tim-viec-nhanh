# [05] Khởi tạo Thanh toán (Checkout) & Kiến trúc PaymentGateway Sandbox — `subscription-service`

- **Ngày thực hiện:** 2026-12-08
- **Nhánh Git:** `lethanhhoang`
- **Tham chiếu tài liệu:** FR-09, UC-05 (Bước 3–5), Mục 6.1 STT 19 (`POST /api/payments/checkout`).

## 1. Mục tiêu
Xây dựng kiến trúc cổng thanh toán theo mẫu **Strategy** (`PaymentGateway` + `PaymentGatewayFactory` + `SandboxPaymentGateway` ký HMAC-SHA256), hoàn thiện API khởi tạo đơn hàng thanh toán (`POST /api/payments/checkout`) và API xem lịch sử giao dịch cá nhân (`GET /api/payments/me`).

## 2. File đã tạo / sửa
- [CheckoutRequest.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/payment/dto/request/CheckoutRequest.java), [PaymentWebhookRequest.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/payment/dto/request/PaymentWebhookRequest.java)
- [CheckoutResponse.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/payment/dto/response/CheckoutResponse.java), [PaymentTransactionResponse.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/payment/dto/response/PaymentTransactionResponse.java)
- [PaymentGateway.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/payment/gateway/PaymentGateway.java), [PaymentGatewayFactory.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/payment/gateway/PaymentGatewayFactory.java), [SandboxPaymentGateway.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/payment/gateway/SandboxPaymentGateway.java)
- [PaymentService.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/payment/service/PaymentService.java) & [PaymentServiceImpl.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/payment/service/impl/PaymentServiceImpl.java)
- [PaymentController.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/main/java/com/timviecnhanh/subscription/payment/controller/PaymentController.java)
- [SandboxPaymentGatewayTest.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/test/java/com/timviecnhanh/subscription/payment/SandboxPaymentGatewayTest.java), [PaymentServiceImplTest.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/test/java/com/timviecnhanh/subscription/payment/PaymentServiceImplTest.java), [PaymentControllerWebMvcTest.java](file:///d:/tim-viec-nhanh/backend/subscription-service/src/test/java/com/timviecnhanh/subscription/payment/PaymentControllerWebMvcTest.java)
- Cập nhật [API_CONTRACT.md](file:///d:/tim-viec-nhanh/backend/subscription-service/docs/API_CONTRACT.md) và [THAY_DOI_SO_VOI_TAI_LIEU.md](file:///d:/tim-viec-nhanh/backend/subscription-service/docs/THAY_DOI_SO_VOI_TAI_LIEU.md).

## 3. API
- `POST /api/payments/checkout` (`CANDIDATE` | `RECRUITER`) — Khởi tạo đơn hàng `PENDING`, trả `201 Created` kèm `orderCode` và `paymentUrl`.
- `GET /api/payments/me?page=0&size=20` (Đăng nhập) — Lấy lịch sử giao dịch có phân trang của chính người dùng.

## 4. Quy tắc nghiệp vụ & bảo mật đã áp dụng
- **Chống gian lận giá:** Tuyệt đối không nhận `amountVnd` từ client; luôn lấy trực tiếp `subscription_plans.price_vnd` từ DB.
- **Kiểm tra điều kiện mua gói:** Chặn gói đã ẩn (`422 SUB_422_PLAN_INACTIVE`), chặn gói sai vai trò (`403 SUB_403_PLAN_ROLE`), chặn checkout gói miễn phí 0đ (`400 SUB_400_FREE_PLAN`), chặn `ADMIN` gọi checkout (`403 SUB_403`).
- **Mã đơn hàng an toàn:** Sinh `orderCode` dạng `TVN<yyyyMMdd><10-hex>` bằng `SecureRandom`.
- **Chuẩn bị chữ ký bảo mật:** `SandboxPaymentGateway` ký và xác minh HMAC-SHA256 bằng so sánh constant-time (`MessageDigest.isEqual`).
- **Không lộ dữ liệu nhạy cảm:** `GET /api/payments/me` chỉ lọc theo `currentUser.userId()` (chống IDOR) và không trả `webhookPayload` ra ngoài.

## 5. Kiểm thử
- **Lệnh chạy:** `.\mvnw.cmd test`
- **Kết quả:** **55/55 PASS** (0 Failures, 0 Errors, 0 Skipped), trong đó thêm **12 test mới** cho bước A5:
  - `SandboxPaymentGatewayTest` (2 PASS): tạo URL sandbox, xác minh HMAC-SHA256 hợp lệ và từ chối payload bị chỉnh sửa số tiền / sai chữ ký.
  - `PaymentServiceImplTest` (5 PASS): checkout thành công, chặn sai vai trò, chặn gói Free/ẩn, chặn kênh chưa bật ở MVP, lấy lịch sử phân trang.
  - `PaymentControllerWebMvcTest` (5 PASS): 401 chưa đăng nhập, 403 `ADMIN`, 400 thiếu `planCode`, 201 checkout hợp lệ, 200 lịch sử giao dịch.

## 6. Khác biệt so với tài liệu
Đã ghi vào [THAY_DOI_SO_VOI_TAI_LIEU.md](file:///d:/tim-viec-nhanh/backend/subscription-service/docs/THAY_DOI_SO_VOI_TAI_LIEU.md): bổ sung `GET /api/payments/me` phục vụ người dùng theo dõi lịch sử giao dịch.

## 7. Việc tiếp theo
Bước **A6**: Đối soát Webhook thanh toán (`POST /api/payments/webhook` — xác minh chữ ký, khóa bi quan `FOR UPDATE`, chống lặp Idempotent, kích hoạt/gia hạn gói & cộng AI Credits) + endpoint giả lập Sandbox chỉ bật ở profile `dev` để demo cuộc thi.
