package com.timviecnhanh.subscription.payment.dto.response;

import com.timviecnhanh.subscription.payment.enums.PaymentMethod;
import com.timviecnhanh.subscription.payment.enums.PaymentStatus;
import lombok.Builder;

import java.time.Instant;

/**
 * Phản hồi sau khi khởi tạo đơn hàng thanh toán ({@code POST /api/payments/checkout} — Tài liệu 6.1 STT 19).
 */
@Builder
public record CheckoutResponse(
        Long transactionId,
        String orderCode,
        String planCode,
        String planName,
        Integer amountVnd,
        PaymentMethod paymentMethod,
        PaymentStatus status,
        String paymentUrl,
        Instant createdAt
) {
}
