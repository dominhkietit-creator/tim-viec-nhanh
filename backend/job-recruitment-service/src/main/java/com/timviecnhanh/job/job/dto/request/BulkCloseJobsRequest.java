package com.timviecnhanh.job.job.dto.request;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

import java.util.List;

/**
 * Yêu cầu đóng hàng loạt tin tuyển dụng có kiểm soát ({@code PATCH /api/recruiter/jobs/bulk-close}).
 */
public record BulkCloseJobsRequest(
        @NotEmpty(message = "Danh sách tin cần đóng không được để trống")
        @Size(max = 50, message = "Chỉ được đóng tối đa 50 tin mỗi lần")
        List<Long> jobIds
) {
}
