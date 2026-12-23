package com.timviecnhanh.job.company.dto.response;

public record CompanyVerificationStatsResponse(
        long pending,
        long needsAdditionalDocuments,
        long approved,
        long rejected,
        long revoked
) {
}
