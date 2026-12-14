package com.timviecnhanh.subscription.payment.gateway;

import com.timviecnhanh.subscription.payment.dto.request.PaymentWebhookRequest;
import com.timviecnhanh.subscription.payment.entity.PaymentTransaction;
import com.timviecnhanh.subscription.payment.enums.PaymentMethod;

/**
 * Giao diện Strategy cho các cổng thanh toán (Sandbox MVP, VNPay, MoMo...).
 * Cho phép bổ sung cổng thanh toán thật ở giai đoạn sau mà không cần sửa đổi nghiệp vụ lõi.
 */
public interface PaymentGateway {

    /**
     * Kênh thanh toán mà triển khai này đảm nhận.
     */
    PaymentMethod supportedMethod();

    /**
     * Khởi tạo đường dẫn chuyển hướng người dùng đến giao diện thanh toán.
     */
    String createPaymentUrl(PaymentTransaction transaction);

    /**
     * Xác minh chữ ký bảo mật của Webhook callback từ cổng thanh toán (FR-09 / UC-05 E1).
     */
    boolean verifyWebhookSignature(PaymentWebhookRequest webhook);
}
