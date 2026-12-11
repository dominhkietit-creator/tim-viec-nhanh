package com.timviecnhanh.job.skill.repository;

import com.timviecnhanh.job.skill.entity.Skill;
import com.timviecnhanh.job.skill.enums.SkillCategory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

/**
 * Repository truy vấn bảng từ điển kỹ năng chuẩn {@code skills}.
 */
public interface SkillRepository extends JpaRepository<Skill, Long> {

    Optional<Skill> findByNormalizedName(String normalizedName);

    boolean existsByNormalizedName(String normalizedName);

    List<Skill> findAllByCategoryOrderByNameAsc(SkillCategory category);

    List<Skill> findAllByIdIn(List<Long> ids);
}
