package com.timviecnhanh.subscription.payment.dto.response;

import com.timviecnhanh.subscription.payment.enums.PaymentStatus;
import lombok.Builder;

/**
 * Phản hồi trả về cho cổng thanh toán sau khi xử lý Webhook ({@code POST /api/payments/webhook}).
 */
@Builder
public record WebhookResultResponse(
        String orderCode,
        PaymentStatus status,
        boolean alreadyProcessed,
        String detail
) {
}
