package com.timviecnhanh.job.client.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/**
 * Hồ sơ ứng viên ẩn danh nhận từ {@code auth-user-service} qua {@code GET /internal/candidates/discoverable} (UC-04).
 * <p>
 * Quy tắc bảo mật dữ liệu cá nhân: tuyệt đối KHÔNG chứa {@code fullName}, {@code email} hay {@code phone}.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DiscoverableCandidateDTO {

    private Long candidateId;
    private String university;
    private String major;
    private String educationLevel;
    private String desiredPosition;
    private String desiredLocation;
    private String desiredWorkType;
    private Long primaryCvId;
    private List<String> skills;
    private Integer experienceMonths;
}
