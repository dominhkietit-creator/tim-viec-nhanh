package com.timviecnhanh.job.job.dto.response;

import java.util.List;

/**
 * Kết quả thao tác đóng hàng loạt tin tuyển dụng.
 */
public record BulkCloseJobsResponse(
        List<JobResponse> updated,
        List<SkippedJob> skipped
) {
    public record SkippedJob(Long jobId, String reason) {
    }
}
