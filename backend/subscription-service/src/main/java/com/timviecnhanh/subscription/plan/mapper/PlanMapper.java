package com.timviecnhanh.subscription.plan.mapper;

import com.timviecnhanh.subscription.plan.dto.response.PlanResponse;
import com.timviecnhanh.subscription.plan.entity.SubscriptionPlan;
import org.springframework.stereotype.Component;

/**
 * Bộ chuyển đổi giữa Entity {@link SubscriptionPlan} và DTO {@link PlanResponse}.
 */
@Component
public class PlanMapper {

    public PlanResponse toResponse(SubscriptionPlan plan) {
        return PlanResponse.builder()
                .id(plan.getId())
                .code(plan.getCode())
                .name(plan.getName())
                .targetRole(plan.getTargetRole())
                .priceVnd(plan.getPriceVnd())
                .durationDays(plan.getDurationDays())
                .maxMatchResults(plan.getMaxMatchResults())
                .autoRematchEnabled(plan.getAutoRematchEnabled())
                .allowPremiumCvTemplates(plan.getAllowPremiumCvTemplates())
                .monthlyAiInterviews(plan.getMonthlyAiInterviews())
                .bonusAiCredits(plan.getBonusAiCredits())
                .maxCandidateDiscoveryViews(plan.getMaxCandidateDiscoveryViews())
                .maxActiveJobs(plan.getMaxActiveJobs())
                .isActive(plan.getIsActive())
                .createdAt(plan.getCreatedAt())
                .build();
    }
}
