package com.timviecnhanh.subscription.subscription.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Yêu cầu trừ AI Credits từ {@code ai-service} ({@code POST /internal/subs/{userId}/credits/consume}).
 */
public record ConsumeCreditsRequest(
        @NotNull(message = "Số lượng AI Credits cần trừ (amount) không được để trống")
        @Min(value = 1, message = "Số lượng trừ tối thiểu là 1")
        @Max(value = 100, message = "Số lượng trừ tối đa mỗi lần là 100")
        Integer amount,

        @Size(max = 100, message = "Lý do sử dụng tối đa 100 ký tự")
        String reason
) {
}
