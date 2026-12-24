package com.timviecnhanh.job.company.dto.response;

public record CompanyVerificationStatsResponse(
        long pending,
        long needsAdditionalDocuments,
        long approved,
        long rejected,
        long revoked,
        long unverified
) {
    public CompanyVerificationStatsResponse(
            long pending,
            long needsAdditionalDocuments,
            long approved,
            long rejected,
            long revoked
    ) {
        this(pending, needsAdditionalDocuments, approved, rejected, revoked, 0L);
    }
}
