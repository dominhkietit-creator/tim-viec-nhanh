package com.timviecnhanh.job.application.dto.response;

import com.timviecnhanh.job.client.dto.CandidateContactDTO;
import com.timviecnhanh.job.client.dto.CvSummaryDTO;

/**
 * Chi tiết hồ sơ ứng tuyển cho Nhà tuyển dụng, kết hợp dữ liệu đơn ứng tuyển,
 * thông tin ứng viên đã nộp đơn và tóm tắt CV từ {@code cv-service}.
 */
public record ApplicationDetailResponse(
        ApplicationResponse application,
        CandidateContactDTO candidate,
        CvSummaryDTO cvSummary,
        boolean cvDownloadAvailable
) {
}
