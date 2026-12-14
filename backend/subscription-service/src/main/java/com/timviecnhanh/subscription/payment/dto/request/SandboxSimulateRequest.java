package com.timviecnhanh.subscription.payment.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

/**
 * Yêu cầu giả lập kết quả thanh toán Sandbox (CHỈ bật ở profile {@code dev}/{@code test} để demo MVP).
 */
public record SandboxSimulateRequest(
        @NotBlank(message = "orderCode không được để trống")
        String orderCode,

        @NotBlank(message = "resultCode không được để trống")
        @Pattern(regexp = "^(SUCCESS|FAILED)$", message = "resultCode chỉ chấp nhận SUCCESS hoặc FAILED")
        String resultCode
) {
}
