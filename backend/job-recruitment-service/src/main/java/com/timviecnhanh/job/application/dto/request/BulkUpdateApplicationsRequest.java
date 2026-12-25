package com.timviecnhanh.job.application.dto.request;

import com.timviecnhanh.job.application.enums.ApplicationStatus;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

import java.util.List;

/**
 * Yêu cầu thao tác hàng loạt có kiểm soát trên danh sách hồ sơ ứng tuyển
 * ({@code PATCH /api/recruiter/applications/bulk-status}).
 */
public record BulkUpdateApplicationsRequest(
        @NotEmpty(message = "Danh sách hồ sơ không được để trống")
        @Size(max = 50, message = "Chỉ được thao tác tối đa 50 hồ sơ mỗi lần")
        List<Long> applicationIds,

        ApplicationStatus status,

        Boolean shortlisted,

        @Size(max = 500, message = "Ghi chú thao tác tối đa 500 ký tự")
        String note
) {
}
