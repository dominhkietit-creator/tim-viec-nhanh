package com.timviecnhanh.subscription.plan.dto.response;

import com.timviecnhanh.subscription.plan.enums.PlanTargetRole;
import lombok.Builder;

import java.time.Instant;

/**
 * DTO trả ra ngoài cho thông tin gói dịch vụ (không bao giờ trả trực tiếp Entity).
 */
@Builder
public record PlanResponse(
        Long id,
        String code,
        String name,
        PlanTargetRole targetRole,
        Integer priceVnd,
        Integer durationDays,
        Integer maxMatchResults,
        Boolean autoRematchEnabled,
        Boolean allowPremiumCvTemplates,
        Integer monthlyAiInterviews,
        Integer bonusAiCredits,
        Integer maxCandidateDiscoveryViews,
        Integer maxActiveJobs,
        Boolean isActive,
        Instant createdAt
) {
}
