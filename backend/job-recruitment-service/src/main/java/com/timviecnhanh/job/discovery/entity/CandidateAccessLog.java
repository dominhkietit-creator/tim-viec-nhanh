package com.timviecnhanh.job.discovery.entity;

import com.timviecnhanh.job.discovery.enums.AccessActionType;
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
 * Entity ánh xạ bảng {@code candidate_access_logs} — nhật ký kiểm toán mọi lượt xem hồ sơ ứng viên.
 * Phục vụ đếm quota gói B2B theo tháng và phát hiện hành vi cào dữ liệu hàng loạt (UC-04 E1).
 */
@Entity
@Table(name = "candidate_access_logs")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CandidateAccessLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", columnDefinition = "BIGINT UNSIGNED")
    private Long id;

    @Column(name = "recruiter_id", nullable = false, columnDefinition = "BIGINT UNSIGNED")
    private Long recruiterId;

    @Column(name = "candidate_id", nullable = false, columnDefinition = "BIGINT UNSIGNED")
    private Long candidateId;

    @Enumerated(EnumType.STRING)
    @Column(name = "action_type", nullable = false,
            columnDefinition = "ENUM('VIEW_SUMMARY', 'VIEW_CV', 'SEND_INVITATION')")
    private AccessActionType actionType;

    @Column(name = "ip_address", length = 45)
    private String ipAddress;

    @Column(name = "accessed_at", nullable = false, updatable = false)
    private Instant accessedAt;

    @PrePersist
    void prePersist() {
        if (this.accessedAt == null) {
            this.accessedAt = Instant.now();
        }
    }
}
