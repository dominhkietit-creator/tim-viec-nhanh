package com.timviecnhanh.subscription.subscription.dto.response;

import com.timviecnhanh.subscription.subscription.enums.SubscriptionStatus;
import lombok.Builder;

import java.time.Instant;

/**
 * Thông tin gói dịch vụ hiện tại và quyền lợi đi kèm trả về cho người dùng ({@code GET /api/subscriptions/me}).
 */
@Builder
public record MySubscriptionResponse(
        Long subscriptionId,
        Long userId,
        String planCode,
        String planName,
        SubscriptionStatus status,
        boolean fallbackFree,
        Integer maxMatchResults,
        Boolean autoRematchEnabled,
        Boolean allowPremiumCvTemplates,
        Integer monthlyAiInterviews,
        Integer aiCreditsRemaining,
        Integer maxCandidateDiscoveryViews,
        Integer maxActiveJobs,
        Instant startDate,
        Instant endDate
) {
}
