package com.timviecnhanh.job.job.dto.response;

import java.time.Instant;

public record AdminJobSummaryResponse(
        Long totalJobs,
        Long draftJobs,
        Long pendingReviewJobs,
        Long publishedJobs,
        Long activePublishedJobs,
        Long expiredJobs,
        Long hiddenJobs,
        Long rejectedJobs,
        Long closedJobs,
        Instant asOf
) {
}
