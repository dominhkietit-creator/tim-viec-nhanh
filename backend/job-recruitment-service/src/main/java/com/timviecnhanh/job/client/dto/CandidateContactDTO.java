package com.timviecnhanh.job.client.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Thông tin liên hệ của ứng viên nhận từ {@code auth-user-service} qua {@code GET /internal/candidates/{userId}/contact}.
 * Chỉ được phép truy xuất và trả cho Nhà tuyển dụng sau khi ứng viên đã chấp nhận lời mời ({@code ACCEPTED} — UC-04).
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CandidateContactDTO {

    private Long candidateId;
    private String fullName;
    private String email;
    private String phone;
    private String university;
    private String major;
}
