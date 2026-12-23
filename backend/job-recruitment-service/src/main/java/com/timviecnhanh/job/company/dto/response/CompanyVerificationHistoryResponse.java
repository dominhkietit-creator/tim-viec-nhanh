package com.timviecnhanh.job.company.dto.response;

import com.timviecnhanh.job.company.enums.VerificationAction;
import com.timviecnhanh.job.company.enums.VerificationStatus;

import java.time.Instant;

public record CompanyVerificationHistoryResponse(
        Long id,
        Long companyId,
        VerificationStatus fromStatus,
        VerificationStatus toStatus,
        VerificationAction action,
        Long actorUserId,
        String actorRole,
        String reason,
        String note,
        Instant createdAt
) {
}
