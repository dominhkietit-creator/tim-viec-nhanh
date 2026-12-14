package com.timviecnhanh.job.skill.dto.response;

import com.timviecnhanh.job.skill.enums.SkillCategory;
import lombok.Builder;

import java.time.Instant;
import java.util.List;

/**
 * DTO trả về thông tin kỹ năng chuẩn hóa kèm danh sách từ đồng nghĩa ({@code aliases}).
 */
@Builder
public record SkillResponse(
        Long id,
        String name,
        String normalizedName,
        SkillCategory category,
        List<String> aliases,
        Instant createdAt
) {
}
