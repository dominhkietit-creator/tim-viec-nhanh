package com.timviecnhanh.job.company.dto.response;

import com.timviecnhanh.job.company.enums.VerificationAction;
import com.timviecnhanh.job.company.enums.VerificationStatus;
import com.fasterxml.jackson.annotation.JsonInclude;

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
        @JsonInclude(JsonInclude.Include.NON_NULL) String note,
        Instant createdAt
) {
}
