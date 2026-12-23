package com.timviecnhanh.job.job.entity;

import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.common.exception.ErrorCode;
import com.timviecnhanh.job.company.entity.Company;
import com.timviecnhanh.job.job.enums.EducationLevel;
import com.timviecnhanh.job.job.enums.JobLevel;
import com.timviecnhanh.job.job.enums.JobStatus;
import com.timviecnhanh.job.job.enums.RiskLevel;
import com.timviecnhanh.job.job.enums.WorkType;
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
 * Entity ánh xạ bảng {@code jobs} — tin tuyển dụng chuẩn hóa kèm chỉ báo rủi ro minh bạch (FR-05).
 * Mọi thay đổi nội dung ảnh hưởng Matching sẽ tăng {@code version} (+1) để {@code ai-service}
 * làm mới Cache đối sánh (Tài liệu Mục 6.3.2).
 */
@Entity
@Table(name = "jobs")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Job {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", columnDefinition = "BIGINT UNSIGNED")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @Column(name = "posted_by", nullable = false, columnDefinition = "BIGINT UNSIGNED")
    private Long postedBy;

    @Column(name = "title", nullable = false, length = 200)
    private String title;

    @Column(name = "slug", nullable = false, unique = true, length = 220)
    private String slug;

    @Column(name = "description", nullable = false, columnDefinition = "TEXT")
    private String description;

    @Column(name = "requirements", nullable = false, columnDefinition = "TEXT")
    private String requirements;

    @Column(name = "benefits", columnDefinition = "TEXT")
    private String benefits;

    @Enumerated(EnumType.STRING)
    @Column(name = "level", nullable = false,
            columnDefinition = "ENUM('INTERN', 'FRESHER', 'JUNIOR', 'MIDDLE', 'SENIOR')")
    private JobLevel level;

    @Enumerated(EnumType.STRING)
    @Column(name = "work_type", nullable = false,
            columnDefinition = "ENUM('FULL_TIME', 'PART_TIME', 'INTERNSHIP', 'REMOTE', 'HYBRID')")
    private WorkType workType;

    @Column(name = "location", nullable = false, length = 100)
    private String location;

    @Column(name = "salary_min", columnDefinition = "INT UNSIGNED")
    private Integer salaryMin;

    @Column(name = "salary_max", columnDefinition = "INT UNSIGNED")
    private Integer salaryMax;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "salary_tiers", columnDefinition = "JSON")
    @Builder.Default
    private List<SalaryTier> salaryTiers = new ArrayList<>();

    @Column(name = "salary_negotiable", nullable = false)
    private Boolean salaryNegotiable;

    @Enumerated(EnumType.STRING)
    @Column(name = "min_education", nullable = false,
            columnDefinition = "ENUM('NONE', 'HIGH_SCHOOL', 'COLLEGE', 'BACHELOR', 'MASTER')")
    private EducationLevel minEducation;

    @Column(name = "min_experience_months", nullable = false, columnDefinition = "SMALLINT UNSIGNED")
    private Integer minExperienceMonths;

    @Enumerated(EnumType.STRING)
    @Column(name = "risk_level", nullable = false,
            columnDefinition = "ENUM('LOW', 'NEEDS_VERIFICATION', 'HIGH_CAUTION')")
    private RiskLevel riskLevel;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "risk_signals", columnDefinition = "JSON")
    @Builder.Default
    private List<String> riskSignals = new ArrayList<>();

    @Column(name = "source_url", length = 500)
    private String sourceUrl;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false,
            columnDefinition = "ENUM('DRAFT', 'PENDING_REVIEW', 'PUBLISHED', 'CLOSED', 'HIDDEN')")
    private JobStatus status;

    @Column(name = "version", nullable = false, columnDefinition = "INT UNSIGNED")
    private Integer version;

    @Column(name = "expires_at")
    private Instant expiresAt;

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
        if (this.level == null) {
            this.level = JobLevel.INTERN;
        }
        if (this.workType == null) {
            this.workType = WorkType.INTERNSHIP;
        }
        if (this.salaryNegotiable == null) {
            this.salaryNegotiable = Boolean.FALSE;
        }
        if (this.minEducation == null) {
            this.minEducation = EducationLevel.NONE;
        }
        if (this.minExperienceMonths == null) {
            this.minExperienceMonths = 0;
        }
        if (this.riskLevel == null) {
            this.riskLevel = RiskLevel.LOW;
        }
        if (this.status == null) {
            this.status = JobStatus.DRAFT;
        }
        if (this.version == null) {
            this.version = 1;
        }
    }

    @PreUpdate
    void preUpdate() {
        this.updatedAt = Instant.now();
    }

    /**
     * Chuyển trạng thái tin tuyển dụng qua máy trạng thái tập trung (Mục 4.3).
     */
    public void transitionTo(JobStatus target) {
        if (!this.status.canTransitionTo(target)) {
            throw new BusinessException(
                    ErrorCode.INVALID_STATE_TRANSITION,
                    "Không thể chuyển trạng thái tin tuyển dụng từ " + this.status + " sang " + target);
        }
        this.status = target;
    }

    /**
     * Tăng phiên bản JD lên 1 để vô hiệu hóa Cache đối sánh CV-JD bên {@code ai-service} (Mục 6.3.2).
     */
    public void incrementVersion() {
        this.version = (this.version == null ? 1 : this.version) + 1;
    }

    public boolean isAcceptingApplications(Instant now) {
        return this.status == JobStatus.PUBLISHED
                && (this.expiresAt == null || this.expiresAt.isAfter(now));
    }
}
