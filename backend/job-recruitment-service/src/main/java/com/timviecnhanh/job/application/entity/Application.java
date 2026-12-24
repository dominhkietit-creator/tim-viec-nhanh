package com.timviecnhanh.job.application.entity;

import com.timviecnhanh.job.application.enums.ApplicationStatus;
import com.timviecnhanh.job.application.enums.ApplicationRecruitmentStage;
import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.common.exception.ErrorCode;
import com.timviecnhanh.job.job.entity.Job;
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
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/**
 * Entity ánh xạ bảng {@code applications} — hồ sơ ứng tuyển chủ động của sinh viên (FR-06)
 * kết hợp siêu dữ liệu ATS nội bộ dành riêng cho Nhà tuyển dụng.
 */
@Entity
@Table(name = "applications")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Application {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", columnDefinition = "BIGINT UNSIGNED")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "job_id", nullable = false)
    private Job job;

    @Column(name = "candidate_id", nullable = false, columnDefinition = "BIGINT UNSIGNED")
    private Long candidateId;

    @Column(name = "cv_id", nullable = false, columnDefinition = "BIGINT UNSIGNED")
    private Long cvId;

    @Column(name = "cover_letter", columnDefinition = "TEXT")
    private String coverLetter;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false,
            columnDefinition = "ENUM('PENDING', 'REVIEWED', 'INTERVIEWING', 'OFFERED', 'REJECTED', 'WITHDRAWN')")
    private ApplicationStatus status;

    @Enumerated(EnumType.STRING)
    @Column(name = "recruitment_stage", nullable = false,
            columnDefinition = "ENUM('APPLIED','SCREENING','SHORTLISTED','INTERVIEWING','OFFERED','OFFER_ACCEPTED','OFFER_DECLINED','OFFER_EXPIRED','HIRED','REJECTED','WITHDRAWN')")
    private ApplicationRecruitmentStage recruitmentStage;

    @Column(name = "shortlisted", nullable = false)
    @Builder.Default
    private Boolean shortlisted = Boolean.FALSE;

    @Column(name = "rating", columnDefinition = "TINYINT UNSIGNED")
    private Integer rating;

    @Column(name = "internal_notes", columnDefinition = "TEXT")
    private String internalNotes;

    @Column(name = "ai_match_score", columnDefinition = "TINYINT UNSIGNED")
    private Integer aiMatchScore;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "status_history", columnDefinition = "JSON")
    @Builder.Default
    private List<ApplicationHistoryEntry> statusHistory = new ArrayList<>();

    @Column(name = "applied_at", nullable = false, updatable = false)
    private Instant appliedAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    void prePersist() {
        Instant now = Instant.now();
        if (this.appliedAt == null) {
            this.appliedAt = now;
        }
        this.updatedAt = now;
        if (this.status == null) {
            this.status = ApplicationStatus.PENDING;
        }
        if (this.recruitmentStage == null) {
            this.recruitmentStage = ApplicationRecruitmentStage.fromLegacy(
                    this.status, Boolean.TRUE.equals(this.shortlisted));
        }
        if (this.shortlisted == null) {
            this.shortlisted = Boolean.FALSE;
        }
        if (this.statusHistory == null) {
            this.statusHistory = new ArrayList<>();
        }
    }

    @PreUpdate
    void preUpdate() {
        this.updatedAt = Instant.now();
    }

    /**
     * Chuyển trạng thái đơn ứng tuyển qua máy trạng thái tập trung (Mục 4.3).
     */
    public void transitionTo(ApplicationStatus target) {
        if (!this.status.canTransitionTo(target)) {
            throw new BusinessException(
                    ErrorCode.INVALID_STATE_TRANSITION,
                    "Không thể chuyển trạng thái đơn ứng tuyển từ " + this.status + " sang " + target);
        }
        this.status = target;
    }

    public void transitionRecruitmentStageTo(ApplicationRecruitmentStage target) {
        ApplicationRecruitmentStage current = this.recruitmentStage == null
                ? ApplicationRecruitmentStage.fromLegacy(this.status, Boolean.TRUE.equals(this.shortlisted))
                : this.recruitmentStage;
        if (!current.canTransitionTo(target)) {
            throw new BusinessException(
                    ErrorCode.INVALID_STATE_TRANSITION,
                    "Không thể chuyển giai đoạn tuyển dụng từ " + current + " sang " + target);
        }
        this.recruitmentStage = target;
    }

    public ApplicationHistoryEntry appendHistory(
            String action, ApplicationStatus fromStatus, ApplicationStatus toStatus, String note, Long actorUserId) {
        List<ApplicationHistoryEntry> next = new ArrayList<>(this.statusHistory == null ? List.of() : this.statusHistory);
        ApplicationHistoryEntry entry = new ApplicationHistoryEntry(
                action,
                fromStatus != null ? fromStatus.name() : null,
                toStatus != null ? toStatus.name() : null,
                note,
                actorUserId,
                Instant.now());
        next.add(entry);
        this.statusHistory = next;
        return entry;
    }
}
