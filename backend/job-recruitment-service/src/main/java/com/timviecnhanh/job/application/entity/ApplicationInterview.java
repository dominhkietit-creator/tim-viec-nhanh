package com.timviecnhanh.job.application.entity;

import com.timviecnhanh.job.application.enums.InterviewStatus;
import com.timviecnhanh.job.application.enums.CandidateInterviewResponse;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

@Entity
@Table(name = "application_interviews")
@Getter
@Setter
@NoArgsConstructor
public class ApplicationInterview {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(columnDefinition = "BIGINT UNSIGNED")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "application_id", nullable = false)
    private Application application;

    @Column(name = "round_name", nullable = false, length = 80)
    private String roundName;

    @Column(name = "scheduled_at", nullable = false, columnDefinition = "TIMESTAMP(6)")
    private Instant scheduledAt;

    @Column(name = "time_zone", nullable = false, length = 64)
    private String timeZone;

    @Column(name = "duration_minutes", nullable = false, columnDefinition = "SMALLINT UNSIGNED")
    private Integer durationMinutes;

    @Column(name = "meeting_url", length = 1000)
    private String meetingUrl;

    @Column(name = "location", length = 255)
    private String location;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false,
            columnDefinition = "ENUM('SCHEDULED','COMPLETED','CANCELLED')")
    private InterviewStatus status;

    @Enumerated(EnumType.STRING)
    @Column(name="candidate_response",
            columnDefinition="ENUM('PENDING','CONFIRMED','DECLINED')")
    private CandidateInterviewResponse candidateResponse;

    @Column(name="candidate_response_reason",length=2000)
    private String candidateResponseReason;

    @Column(name="candidate_response_at",columnDefinition="TIMESTAMP(6)")
    private Instant candidateResponseAt;

    @Column(name = "internal_notes", columnDefinition = "TEXT")
    private String internalNotes;

    @Column(name = "created_by_user_id", nullable = false, columnDefinition = "BIGINT UNSIGNED")
    private Long createdByUserId;

    @Column(name = "created_at", nullable = false, updatable = false, columnDefinition = "TIMESTAMP(6)")
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false, columnDefinition = "TIMESTAMP(6)")
    private Instant updatedAt;

    @PrePersist
    void prePersist() {
        Instant now = Instant.now();
        if (createdAt == null) createdAt = now;
        updatedAt = now;
        if (status == null) status = InterviewStatus.SCHEDULED;
    }

    @PreUpdate
    void preUpdate() {
        updatedAt = Instant.now();
    }
}
