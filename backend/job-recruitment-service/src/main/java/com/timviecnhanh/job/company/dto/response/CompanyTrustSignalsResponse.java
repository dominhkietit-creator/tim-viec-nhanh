package com.timviecnhanh.job.company.dto.response;

import java.time.Instant;
import java.util.List;

public record CompanyTrustSignalsResponse(
        String verificationStatus,
        Instant verifiedAt,
        long rejectedVerificationCount,
        long revokedVerificationCount,
        long hiddenOrRejectedJobs,
        long openJobReports,
        int completionPercent,
        List<String> reasons,
        boolean hasCriticalSignal
) {
}
