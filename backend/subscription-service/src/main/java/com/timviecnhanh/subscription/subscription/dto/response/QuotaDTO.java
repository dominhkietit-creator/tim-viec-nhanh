package com.timviecnhanh.subscription.subscription.dto.response;

import lombok.Builder;

import java.time.Instant;

/**
 * Hợp đồng DTO nội bộ cho endpoint {@code GET /internal/subs/{userId}/quota} (Tài liệu Mục 6.2 — STT 1).
 * Dùng bởi {@code ai-service} (kiểm tra maxMatchResults, autoRematch, monthlyAiInterviews, aiCreditsRemaining)
 * và {@code job-recruitment-service} (kiểm tra maxCandidateDiscoveryViews của gói B2B).
 */
@Builder
public record QuotaDTO(
        Long userId,
        String planCode,
        String planName,
        boolean activePaidPlan,
        boolean subscriptionExpired,
        Integer maxMatchResults,
        Boolean autoRematchEnabled,
        Boolean allowPremiumCvTemplates,
        Integer monthlyAiInterviews,
        Integer aiCreditsRemaining,
        Integer maxCandidateDiscoveryViews,
        Integer maxActiveJobs,
        Instant endDate
) {
}
