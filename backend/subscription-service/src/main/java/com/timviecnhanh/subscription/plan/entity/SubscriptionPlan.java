package com.timviecnhanh.subscription.plan.entity;

import com.timviecnhanh.subscription.plan.enums.PlanTargetRole;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

/**
 * Entity ánh xạ bảng {@code subscription_plans} trong {@code tvn_sub_db}.
 * Lưu cấu hình động toàn bộ quyền lợi và hạn mức của từng gói (Free, Pro, B2B)
 * để Backend kiểm tra mà không cần hardcode trong mã nguồn (FR-09).
 */
@Entity
@Table(name = "subscription_plans")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SubscriptionPlan {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", columnDefinition = "BIGINT UNSIGNED")
    private Long id;

    @Column(name = "code", nullable = false, unique = true, length = 50)
    private String code;

    @Column(name = "name", nullable = false, length = 100)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(name = "target_role", nullable = false, columnDefinition = "ENUM('CANDIDATE', 'RECRUITER')")
    private PlanTargetRole targetRole;

    @Column(name = "price_vnd", nullable = false, columnDefinition = "INT UNSIGNED")
    private Integer priceVnd;

    @Column(name = "duration_days", nullable = false, columnDefinition = "SMALLINT UNSIGNED")
    private Integer durationDays;

    @Column(name = "max_match_results", nullable = false, columnDefinition = "SMALLINT UNSIGNED")
    private Integer maxMatchResults;

    @Column(name = "auto_rematch_enabled", nullable = false)
    private Boolean autoRematchEnabled;

    @Column(name = "allow_premium_cv_templates", nullable = false)
    private Boolean allowPremiumCvTemplates;

    @Column(name = "monthly_ai_interviews", nullable = false, columnDefinition = "SMALLINT UNSIGNED")
    private Integer monthlyAiInterviews;

    @Column(name = "bonus_ai_credits", nullable = false, columnDefinition = "INT UNSIGNED")
    private Integer bonusAiCredits;

    @Column(name = "max_candidate_discovery_views", nullable = false, columnDefinition = "SMALLINT UNSIGNED")
    private Integer maxCandidateDiscoveryViews;

    @Column(name = "max_active_jobs", nullable = false, columnDefinition = "SMALLINT UNSIGNED")
    private Integer maxActiveJobs;

    @Column(name = "is_active", nullable = false)
    private Boolean isActive;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void prePersist() {
        if (this.createdAt == null) {
            this.createdAt = Instant.now();
        }
        if (this.isActive == null) {
            this.isActive = Boolean.TRUE;
        }
        if (this.maxActiveJobs == null) {
            this.maxActiveJobs = this.targetRole == PlanTargetRole.RECRUITER ? 20 : 3;
        }
    }
}
