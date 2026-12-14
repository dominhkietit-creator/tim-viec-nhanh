package com.timviecnhanh.job.company.dto.request;

import com.timviecnhanh.job.company.enums.VerificationStatus;
import jakarta.validation.constraints.NotNull;

/**
 * Dữ liệu đầu vào khi Admin duyệt xác minh doanh nghiệp ({@code PATCH /api/admin/companies/{id}/verification}).
 * Chỉ chấp nhận kết quả {@code VERIFIED} hoặc {@code REJECTED}.
 */
public record VerifyCompanyRequest(
        @NotNull(message = "Trạng thái xác minh (status) không được để trống")
        VerificationStatus status
) {
}
