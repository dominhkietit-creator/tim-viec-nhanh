package com.timviecnhanh.job.job.dto.response;

import java.util.List;

/**
 * Tổng hợp dữ liệu cho trang chi tiết quản lý tin tuyển dụng ({@code GET /api/recruiter/jobs/{id}/detail}).
 * Lưu ý: Không tính {@code offered} là {@code hired}.
 */
public record JobDetailWorkspaceResponse(
        JobResponse job,
        ApplicationStats applicationStats,
        List<JobAuditLogResponse> auditLogs,
        boolean expired
) {
    public record ApplicationStats(
            long total,
            long pending,
            long reviewed,
            long interviewing,
            long offered,
            long rejected
    ) {
    }
}
