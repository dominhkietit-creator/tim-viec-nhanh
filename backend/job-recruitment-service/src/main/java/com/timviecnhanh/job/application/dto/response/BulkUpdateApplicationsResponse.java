package com.timviecnhanh.job.application.dto.response;

import java.util.List;

/**
 * Kết quả thao tác hàng loạt trên hồ sơ ứng tuyển (báo cáo rõ danh sách đã cập nhật và danh sách bỏ qua).
 */
public record BulkUpdateApplicationsResponse(
        List<ApplicationResponse> updated,
        List<SkippedItem> skipped
) {
    public record SkippedItem(Long applicationId, String reason) {
    }
}
