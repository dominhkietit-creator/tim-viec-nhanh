package com.timviecnhanh.job.job.dto.response;

import lombok.Builder;

/**
 * Thông tin kỹ năng gắn với một tin tuyển dụng (phân biệt bắt buộc / ưu tiên & trọng số 1–5).
 */
@Builder
public record JobSkillResponse(
        Long skillId,
        String skillName,
        String normalizedName,
        Boolean isRequired,
        Integer weight
) {
}
