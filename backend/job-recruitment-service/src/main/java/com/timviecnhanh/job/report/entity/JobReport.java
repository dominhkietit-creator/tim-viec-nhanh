package com.timviecnhanh.job.report.entity;

import com.timviecnhanh.job.job.entity.Job;
import com.timviecnhanh.job.report.enums.ReportReasonCode;
import com.timviecnhanh.job.report.enums.ReportStatus;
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
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

/**
 * Entity ánh xạ bảng {@code job_reports} — báo cáo của người dùng về tin tuyển dụng đáng ngờ.
 */
@Entity
@Table(name = "job_reports")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class JobReport {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", columnDefinition = "BIGINT UNSIGNED")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "job_id", nullable = false)
    private Job job;

    @Column(name = "reporter_user_id", nullable = false, columnDefinition = "BIGINT UNSIGNED")
    private Long reporterUserId;

    @Enumerated(EnumType.STRING)
    @Column(name = "reason_code", nullable = false,
            columnDefinition = "ENUM('ASKING_FOR_MONEY', 'FAKE_COMPANY', 'MISLEADING_SALARY', 'UNVERIFIED_CONTACT', 'OTHER')")
    private ReportReasonCode reasonCode;

    @Column(name = "details", columnDefinition = "TEXT")
    private String details;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false,
            columnDefinition = "ENUM('OPEN', 'REVIEWED', 'RESOLVED', 'DISMISSED')")
    private ReportStatus status;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void prePersist() {
        if (this.createdAt == null) {
            this.createdAt = Instant.now();
        }
        if (this.status == null) {
            this.status = ReportStatus.OPEN;
        }
    }
}
