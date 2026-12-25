package com.timviecnhanh.job.invitation.entity;

import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.common.exception.ErrorCode;
import com.timviecnhanh.job.invitation.enums.InvitationStatus;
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

import java.time.Instant;

/**
 * Entity ánh xạ bảng {@code job_invitations} — lời mời ứng tuyển từ Nhà tuyển dụng (UC-04).
 * Chỉ khi {@code status == ACCEPTED} nhà tuyển dụng mới được mở khóa SĐT/Email của ứng viên.
 */
@Entity
@Table(name = "job_invitations")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class JobInvitation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", columnDefinition = "BIGINT UNSIGNED")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "job_id", nullable = false)
    private Job job;

    @Column(name = "recruiter_id", nullable = false, columnDefinition = "BIGINT UNSIGNED")
    private Long recruiterId;

    @Column(name = "candidate_id", nullable = false, columnDefinition = "BIGINT UNSIGNED")
    private Long candidateId;

    @Column(name = "message", columnDefinition = "TEXT")
    private String message;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false,
            columnDefinition = "ENUM('SENT', 'ACCEPTED', 'DECLINED', 'EXPIRED', 'CANCELLED')")
    private InvitationStatus status;

    @Column(name = "contact_shared_at")
    private Instant contactSharedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    void prePersist() {
        Instant now = Instant.now();
        if (this.createdAt == null) {
            this.createdAt = now;
        }
        this.updatedAt = now;
        if (this.status == null) {
            this.status = InvitationStatus.SENT;
        }
    }

    @PreUpdate
    void preUpdate() {
        this.updatedAt = Instant.now();
    }

    /**
     * Chuyển trạng thái lời mời qua máy trạng thái tập trung (Mục 4.3).
     * Tự động ghi nhận {@code contactSharedAt} khi ứng viên chọn {@code ACCEPTED}.
     */
    public void transitionTo(InvitationStatus target) {
        if (!this.status.canTransitionTo(target)) {
            throw new BusinessException(
                    ErrorCode.INVALID_STATE_TRANSITION,
                    "Không thể chuyển trạng thái lời mời từ " + this.status + " sang " + target);
        }
        this.status = target;
        if (target == InvitationStatus.ACCEPTED) {
            this.contactSharedAt = Instant.now();
        }
    }
}
