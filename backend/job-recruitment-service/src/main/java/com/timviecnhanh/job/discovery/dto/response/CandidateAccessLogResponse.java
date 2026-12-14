package com.timviecnhanh.job.discovery.dto.response;

import com.timviecnhanh.job.discovery.entity.CandidateAccessLog;
import com.timviecnhanh.job.discovery.enums.AccessActionType;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

/**
 * Dữ liệu phản hồi một bản ghi nhật ký kiểm toán truy cập hồ sơ ứng viên (cho Admin).
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CandidateAccessLogResponse {

    private Long id;
    private Long recruiterId;
    private Long candidateId;
    private AccessActionType actionType;
    private String ipAddress;
    private Instant accessedAt;

    public static CandidateAccessLogResponse from(CandidateAccessLog log) {
        return CandidateAccessLogResponse.builder()
                .id(log.getId())
                .recruiterId(log.getRecruiterId())
                .candidateId(log.getCandidateId())
                .actionType(log.getActionType())
                .ipAddress(log.getIpAddress())
                .accessedAt(log.getAccessedAt())
                .build();
    }
}
