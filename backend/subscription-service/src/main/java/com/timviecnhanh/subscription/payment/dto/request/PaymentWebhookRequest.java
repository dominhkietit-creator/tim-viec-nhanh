package com.timviecnhanh.subscription.payment.dto.request;

import com.timviecnhanh.subscription.payment.enums.PaymentMethod;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Payload callback từ cổng thanh toán gửi về endpoint {@code POST /api/payments/webhook} (UC-05).
 */
public record PaymentWebhookRequest(
        @NotBlank(message = "orderCode không được để trống")
        @Size(max = 80)
        String orderCode,

        @NotNull(message = "amountVnd không được để trống")
        @Min(value = 1, message = "amountVnd phải lớn hơn 0")
        Integer amountVnd,

        @NotBlank(message = "gatewayTransactionId không được để trống")
        @Size(max = 120)
        String gatewayTransactionId,

        @NotBlank(message = "resultCode không được để trống (SUCCESS hoặc FAILED)")
        String resultCode,

        PaymentMethod paymentMethod,

        @NotBlank(message = "Chữ ký bảo mật (signature) không được để trống")
        String signature
) {
}
