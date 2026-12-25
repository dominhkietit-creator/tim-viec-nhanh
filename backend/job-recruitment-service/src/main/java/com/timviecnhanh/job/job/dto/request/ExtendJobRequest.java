package com.timviecnhanh.job.job.dto.request;

import jakarta.validation.constraints.NotNull;

import java.time.Instant;

/**
 * Yêu cầu gia hạn ngày hết hạn tin tuyển dụng ({@code PATCH /api/jobs/{id}/extend} hoặc {@code PATCH /api/jobs/{id}/reopen}).
 */
public record ExtendJobRequest(
        @NotNull(message = "Hạn nộp hồ sơ mới (expiresAt) không được để trống")
        Instant expiresAt
) {
}
