package com.timviecnhanh.job.skill.mapper;

import com.timviecnhanh.job.skill.dto.response.SkillResponse;
import com.timviecnhanh.job.skill.entity.Skill;
import org.springframework.stereotype.Component;

import java.util.Collections;
import java.util.List;

/**
 * Bộ chuyển đổi giữa Entity {@link Skill} và DTO {@link SkillResponse}.
 */
@Component
public class SkillMapper {

    public SkillResponse toResponse(Skill skill) {
        List<String> safeAliases = skill.getAliases() == null
                ? Collections.emptyList()
                : List.copyOf(skill.getAliases());
        return SkillResponse.builder()
                .id(skill.getId())
                .name(skill.getName())
                .normalizedName(skill.getNormalizedName())
                .category(skill.getCategory())
                .aliases(safeAliases)
                .createdAt(skill.getCreatedAt())
                .build();
    }
}
