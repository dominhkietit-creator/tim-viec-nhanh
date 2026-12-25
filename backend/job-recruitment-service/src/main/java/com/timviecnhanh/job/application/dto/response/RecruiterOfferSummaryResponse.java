package com.timviecnhanh.job.application.dto.response;

import com.timviecnhanh.job.application.enums.OfferStatus;

import java.time.Instant;
import java.util.Map;

public record RecruiterOfferSummaryResponse(
        long total,
        Map<OfferStatus, Long> countsByStatus,
        Instant from,
        Instant to
) {
}
