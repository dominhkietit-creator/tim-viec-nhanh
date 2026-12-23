package com.timviecnhanh.job.company.dto.request;

import com.timviecnhanh.job.company.enums.VerificationStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Dữ liệu đầu vào khi Admin duyệt xác minh doanh nghiệp ({@code PATCH /api/admin/companies/{id}/verification}).
 * Chỉ chấp nhận kết quả {@code VERIFIED} hoặc {@code REJECTED}.
 */
public record VerifyCompanyRequest(
        @NotNull(message = "Trạng thái xác minh (status) không được để trống")
        VerificationStatus status,
        @Size(max = 1000, message = "Lý do từ chối tối đa 1000 ký tự")
        String rejectionReason
) {
    public VerifyCompanyRequest(VerificationStatus status) {
        this(status, null);
    }
}
