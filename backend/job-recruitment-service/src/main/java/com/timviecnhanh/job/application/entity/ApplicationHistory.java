package com.timviecnhanh.job.application.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PreRemove;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Entity
@Table(name = "application_history")
@Getter
@NoArgsConstructor
public class ApplicationHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", columnDefinition = "BIGINT UNSIGNED")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "application_id", nullable = false, updatable = false)
    private Application application;

    @Column(name = "action", nullable = false, updatable = false, length = 60)
    private String action;

    @Column(name = "from_status", updatable = false, length = 32)
    private String fromStatus;

    @Column(name = "to_status", updatable = false, length = 32)
    private String toStatus;

    @Column(name = "from_stage", updatable = false, length = 32)
    private String fromStage;

    @Column(name = "to_stage", updatable = false, length = 32)
    private String toStage;

    @Column(name = "actor_user_id", updatable = false, columnDefinition = "BIGINT UNSIGNED")
    private Long actorUserId;

    @Column(name = "actor_role", updatable = false, length = 20)
    private String actorRole;

    @Column(name = "reason", updatable = false, columnDefinition = "TEXT")
    private String reason;

    @Column(name = "resource_type", updatable = false, length = 32)
    private String resourceType;

    @Column(name = "resource_id", updatable = false, columnDefinition = "BIGINT UNSIGNED")
    private Long resourceId;

    @Column(name = "occurred_at", nullable = false, updatable = false, columnDefinition = "TIMESTAMP(6)")
    private Instant occurredAt;

    public ApplicationHistory(
            Application application,
            String action,
            String fromStatus,
            String toStatus,
            String fromStage,
            String toStage,
            Long actorUserId,
            String actorRole,
            String reason,
            String resourceType,
            Long resourceId,
            Instant occurredAt) {
        this.application = application;
        this.action = action;
        this.fromStatus = fromStatus;
        this.toStatus = toStatus;
        this.fromStage = fromStage;
        this.toStage = toStage;
        this.actorUserId = actorUserId;
        this.actorRole = actorRole;
        this.reason = reason;
        this.resourceType = resourceType;
        this.resourceId = resourceId;
        this.occurredAt = occurredAt;
    }

    @PreUpdate
    @PreRemove
    private void immutable() {
        throw new IllegalStateException("Application history entries are immutable");
    }
}
