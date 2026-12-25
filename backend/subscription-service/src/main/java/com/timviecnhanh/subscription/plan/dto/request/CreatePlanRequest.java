package com.timviecnhanh.subscription.plan.dto.request;

import com.timviecnhanh.subscription.plan.enums.PlanTargetRole;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Dữ liệu đầu vào khi Admin tạo mới gói dịch vụ ({@code POST /api/admin/plans}).
 */
public record CreatePlanRequest(
        @NotBlank(message = "Mã gói không được để trống")
        @Size(max = 50, message = "Mã gói tối đa 50 ký tự")
        @Pattern(regexp = "^[A-Za-z0-9_]+$", message = "Mã gói chỉ gồm chữ cái, số và dấu gạch dưới")
        String code,

        @NotBlank(message = "Tên gói không được để trống")
        @Size(max = 100, message = "Tên gói tối đa 100 ký tự")
        String name,

        @NotNull(message = "Đối tượng áp dụng (targetRole) không được để trống")
        PlanTargetRole targetRole,

        @NotNull(message = "Giá gói không được để trống")
        @Min(value = 0, message = "Giá gói phải lớn hơn hoặc bằng 0")
        Integer priceVnd,

        @NotNull(message = "Thời hạn gói không được để trống")
        @Min(value = 1, message = "Thời hạn gói tối thiểu 1 ngày")
        @Max(value = 3650, message = "Thời hạn gói tối đa 3650 ngày")
        Integer durationDays,

        @NotNull(message = "Số kết quả Matching tối đa không được để trống")
        @Min(value = 0, message = "Số kết quả Matching không được âm")
        @Max(value = 1000, message = "Số kết quả Matching tối đa 1000")
        Integer maxMatchResults,

        @NotNull(message = "Cờ autoRematchEnabled không được để trống")
        Boolean autoRematchEnabled,

        @NotNull(message = "Cờ allowPremiumCvTemplates không được để trống")
        Boolean allowPremiumCvTemplates,

        @NotNull(message = "Số phiên phỏng vấn AI/tháng không được để trống")
        @Min(value = 0, message = "Số phiên phỏng vấn AI không được âm")
        @Max(value = 1000, message = "Số phiên phỏng vấn AI tối đa 1000")
        Integer monthlyAiInterviews,

        @NotNull(message = "Số AI Credits tặng kèm không được để trống")
        @Min(value = 0, message = "Số AI Credits không được âm")
        Integer bonusAiCredits,

        @NotNull(message = "Số lượt xem hồ sơ ứng viên/tháng không được để trống")
        @Min(value = 0, message = "Số lượt xem hồ sơ ứng viên không được âm")
        @Max(value = 10000, message = "Số lượt xem hồ sơ ứng viên tối đa 10000")
        Integer maxCandidateDiscoveryViews,

        @Min(value = 0, message = "Số tin tuyển dụng hoạt động không được âm")
        @Max(value = 1000, message = "Số tin tuyển dụng hoạt động tối đa 1000")
        Integer maxActiveJobs,

        Boolean isActive
) {
    public CreatePlanRequest(
            String code, String name, PlanTargetRole targetRole, Integer priceVnd,
            Integer durationDays, Integer maxMatchResults, Boolean autoRematchEnabled,
            Boolean allowPremiumCvTemplates, Integer monthlyAiInterviews,
            Integer bonusAiCredits, Integer maxCandidateDiscoveryViews, Boolean isActive) {
        this(code, name, targetRole, priceVnd, durationDays, maxMatchResults,
                autoRematchEnabled, allowPremiumCvTemplates, monthlyAiInterviews,
                bonusAiCredits, maxCandidateDiscoveryViews,
                targetRole == PlanTargetRole.RECRUITER ? 20 : 3, isActive);
    }
}
