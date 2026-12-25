package com.timviecnhanh.job.client.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

/**
 * Hợp đồng DTO nhận từ {@code subscription-service} qua {@code GET /internal/subs/{userId}/quota}.
 * Khớp 1-1 với {@code QuotaDTO} của {@code subscription-service}.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SubscriptionQuotaDTO {

    private Long userId;
    private String planCode;
    private String planName;
    private boolean activePaidPlan;
    private Boolean subscriptionExpired;
    private Integer maxMatchResults;
    private Boolean autoRematchEnabled;
    private Boolean allowPremiumCvTemplates;
    private Integer monthlyAiInterviews;
    private Integer aiCreditsRemaining;
    private Integer maxCandidateDiscoveryViews;
    private Integer maxActiveJobs;
    private Instant endDate;
}
