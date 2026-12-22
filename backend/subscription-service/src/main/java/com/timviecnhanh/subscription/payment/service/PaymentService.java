package com.timviecnhanh.subscription.payment.service;

import com.timviecnhanh.subscription.common.dto.PageResponse;
import com.timviecnhanh.subscription.common.security.CurrentUser;
import com.timviecnhanh.subscription.payment.dto.request.CheckoutRequest;
import com.timviecnhanh.subscription.payment.dto.request.PaymentWebhookRequest;
import com.timviecnhanh.subscription.payment.dto.request.SandboxSimulateRequest;
import com.timviecnhanh.subscription.payment.dto.response.CheckoutResponse;
import com.timviecnhanh.subscription.payment.dto.response.PaymentTransactionResponse;
import com.timviecnhanh.subscription.payment.dto.response.WebhookResultResponse;

/**
 * Giao diện nghiệp vụ thanh toán nâng cấp gói dịch vụ (FR-09 / UC-05).
 */
public interface PaymentService {

    /**
     * Khởi tạo giao dịch thanh toán ở trạng thái PENDING và trả về đường dẫn thanh toán từ PaymentGateway.
     */
    CheckoutResponse checkout(CurrentUser currentUser, CheckoutRequest request);

    /**
     * Đối soát Webhook từ cổng thanh toán: xác minh chữ ký, khóa bi quan, chống lặp (Idempotent)
     * và tự động kích hoạt gói dịch vụ khi hợp lệ (Tài liệu 6.1 STT 20 & 6.3.3).
     */
    WebhookResultResponse handleWebhook(PaymentWebhookRequest webhook);

    /**
     * Giả lập callback thanh toán Sandbox (CHỈ gọi từ controller profile {@code dev}/{@code test}).
     */
    WebhookResultResponse simulateSandboxCallback(CurrentUser currentUser, SandboxSimulateRequest request);

    /**
     * Lấy lịch sử giao dịch thanh toán có phân trang của chính người dùng đang đăng nhập.
     */
    PageResponse<PaymentTransactionResponse> getMyPayments(Long userId, int page, int size);

    PaymentTransactionResponse getMyPayment(Long userId, String orderCode);
}
