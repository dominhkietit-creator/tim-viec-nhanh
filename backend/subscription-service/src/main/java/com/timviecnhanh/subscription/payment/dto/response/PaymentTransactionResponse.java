package com.timviecnhanh.subscription.payment.dto.response;

import com.timviecnhanh.subscription.payment.enums.PaymentMethod;
import com.timviecnhanh.subscription.payment.enums.PaymentStatus;
import lombok.Builder;

import java.time.Instant;

/**
 * DTO hiển thị lịch sử giao dịch thanh toán cho người dùng ({@code GET /api/payments/me}).
 * Không lộ {@code webhookPayload} nội bộ ra giao diện người dùng.
 */
@Builder
public record PaymentTransactionResponse(
        Long id,
        String orderCode,
        String planCode,
        String planName,
        Integer amountVnd,
        PaymentMethod paymentMethod,
        PaymentStatus status,
        String gatewayTransactionId,
        Instant paidAt,
        Instant createdAt
) {
}
