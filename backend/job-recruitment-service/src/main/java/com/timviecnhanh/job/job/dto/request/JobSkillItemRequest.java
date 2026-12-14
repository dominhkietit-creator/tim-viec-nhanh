package com.timviecnhanh.job.job.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

/**
 * Một dòng kỹ năng yêu cầu đính kèm khi tạo/cập nhật tin tuyển dụng (Bảng {@code job_skills}).
 */
public record JobSkillItemRequest(
        @NotNull(message = "Mã kỹ năng (skillId) không được để trống")
        Long skillId,

        Boolean isRequired,

        @Min(value = 1, message = "Trọng số kỹ năng tối thiểu là 1")
        @Max(value = 5, message = "Trọng số kỹ năng tối đa là 5")
        Integer weight
) {
}
