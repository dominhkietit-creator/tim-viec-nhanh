package com.timviecnhanh.job.dashboard.dto.response;

import com.timviecnhanh.job.job.dto.response.AdminJobSummaryResponse;

import java.time.Instant;
import java.util.List;

public record AdminDashboardSummaryResponse(
        String status,
        Instant asOf,
        CompanyCounts companies,
        AdminJobSummaryResponse jobs,
        long applications,
        long openReports,
        List<String> unavailableMetrics
) {
    public record CompanyCounts(
            long total,
            long verified,
            long pending,
            long needsAdditionalDocuments,
            long rejected,
            long unverified
    ) {
    }
}
