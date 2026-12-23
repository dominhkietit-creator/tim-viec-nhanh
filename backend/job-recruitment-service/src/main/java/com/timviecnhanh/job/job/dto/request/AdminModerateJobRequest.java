package com.timviecnhanh.job.job.dto.request;

import com.timviecnhanh.job.job.enums.JobStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Yêu cầu kiểm duyệt tin tuyển dụng của Quản trị viên ({@code PATCH /api/admin/jobs/{id}/moderation}).
 * Chỉ chấp nhận trạng thái đích {@code PUBLISHED} (duyệt đăng) hoặc {@code HIDDEN} (từ chối / ẩn do vi phạm).
 */
public record AdminModerateJobRequest(
        @NotNull(message = "Trạng thái kiểm duyệt (status) không được để trống")
        JobStatus status,

        @Size(max = 1000, message = "Lý do từ chối tối đa 1000 ký tự")
        String rejectionReason
) {
    public AdminModerateJobRequest(JobStatus status) {
        this(status, null);
    }
}
