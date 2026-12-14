package com.timviecnhanh.job.job.entity;

import com.timviecnhanh.job.skill.entity.Skill;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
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

/**
 * Entity ánh xạ bảng {@code job_skills} — kỹ năng yêu cầu của từng JD (bắt buộc / ưu tiên & trọng số 1–5).
 */
@Entity
@Table(name = "job_skills")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class JobSkill {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", columnDefinition = "BIGINT UNSIGNED")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "job_id", nullable = false)
    private Job job;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "skill_id", nullable = false)
    private Skill skill;

    @Column(name = "is_required", nullable = false)
    private Boolean isRequired;

    @Column(name = "weight", nullable = false, columnDefinition = "TINYINT UNSIGNED")
    private Integer weight;

    @PrePersist
    void prePersist() {
        if (this.isRequired == null) {
            this.isRequired = Boolean.TRUE;
        }
        if (this.weight == null) {
            this.weight = 1;
        }
    }
}
