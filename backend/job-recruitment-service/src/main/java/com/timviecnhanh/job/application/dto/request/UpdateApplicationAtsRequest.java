package com.timviecnhanh.job.application.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

/**
 * Yêu cầu cập nhật thông tin ATS nội bộ cho một hồ sơ ứng tuyển ({@code PATCH /api/applications/{id}/ats}).
 */
public record UpdateApplicationAtsRequest(
        Boolean shortlisted,

        @Min(value = 1, message = "Đánh giá ứng viên từ 1 đến 5 sao")
        @Max(value = 5, message = "Đánh giá ứng viên từ 1 đến 5 sao")
        Integer rating,

        @Size(max = 5000, message = "Ghi chú nội bộ tối đa 5000 ký tự")
        String internalNotes
) {
}
