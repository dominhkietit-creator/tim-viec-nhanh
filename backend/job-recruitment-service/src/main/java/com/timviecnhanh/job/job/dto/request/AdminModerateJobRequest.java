package com.timviecnhanh.job.job.dto.request;

import com.timviecnhanh.job.job.enums.JobStatus;
import jakarta.validation.constraints.NotNull;

/**
 * Yêu cầu kiểm duyệt tin tuyển dụng của Quản trị viên ({@code PATCH /api/admin/jobs/{id}/moderation}).
 * Chỉ chấp nhận trạng thái đích {@code PUBLISHED} (duyệt đăng) hoặc {@code HIDDEN} (từ chối / ẩn do vi phạm).
 */
public record AdminModerateJobRequest(
        @NotNull(message = "Trạng thái kiểm duyệt (status) không được để trống")
        JobStatus status
) {
}
