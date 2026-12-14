package com.timviecnhanh.job.skill.service.impl;

import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.common.exception.ErrorCode;
import com.timviecnhanh.job.common.util.SlugUtil;
import com.timviecnhanh.job.skill.dto.request.CreateSkillRequest;
import com.timviecnhanh.job.skill.dto.request.UpdateSkillRequest;
import com.timviecnhanh.job.skill.dto.response.SkillResponse;
import com.timviecnhanh.job.skill.entity.Skill;
import com.timviecnhanh.job.skill.enums.SkillCategory;
import com.timviecnhanh.job.skill.mapper.SkillMapper;
import com.timviecnhanh.job.skill.repository.SkillRepository;
import com.timviecnhanh.job.skill.service.SkillService;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

/**
 * Triển khai nghiệp vụ quản lý và chuẩn hóa từ điển kỹ năng (FR-04 / Mục 1.3 / Bảng 06).
 * Hỗ trợ tìm kiếm & ánh xạ theo cả tên chuẩn lẫn danh sách từ đồng nghĩa Anh–Việt ({@code aliases}).
 */
@Service
@RequiredArgsConstructor
public class SkillServiceImpl implements SkillService {

    private final SkillRepository skillRepository;
    private final SkillMapper skillMapper;

    @Override
    @Transactional(readOnly = true)
    public List<SkillResponse> searchSkills(String keyword, SkillCategory category) {
        List<Skill> candidates = (category != null)
                ? skillRepository.findAllByCategoryOrderByNameAsc(category)
                : skillRepository.findAll(Sort.by(Sort.Direction.ASC, "name"));

        if (keyword == null || keyword.isBlank()) {
            return candidates.stream().map(skillMapper::toResponse).toList();
        }

        String lowerKeyword = keyword.trim().toLowerCase(Locale.ROOT);
        String slugKeyword = SlugUtil.toSlug(keyword);

        return candidates.stream()
                .filter(skill -> matchesKeyword(skill, lowerKeyword, slugKeyword))
                .map(skillMapper::toResponse)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public SkillResponse getById(Long id) {
        return skillMapper.toResponse(findOrThrow(id));
    }

    @Override
    @Transactional(readOnly = true)
    public List<SkillResponse> lookupInternal(List<Long> ids, List<String> names) {
        if (ids != null && !ids.isEmpty()) {
            return skillRepository.findAllByIdIn(ids).stream()
                    .map(skillMapper::toResponse)
                    .toList();
        }

        List<Skill> allSkills = skillRepository.findAll(Sort.by(Sort.Direction.ASC, "name"));
        if (names == null || names.isEmpty()) {
            return allSkills.stream().map(skillMapper::toResponse).toList();
        }

        // Chuẩn hóa tên thô từ CV/JD (VD: "React.js", "Spring Framework") về đúng kỹ năng chuẩn
        Set<String> targetSlugs = new LinkedHashSet<>();
        for (String raw : names) {
            String slug = SlugUtil.toSlug(raw);
            if (!slug.isBlank()) {
                targetSlugs.add(slug);
            }
        }

        Map<Long, Skill> matched = new LinkedHashMap<>();
        for (Skill skill : allSkills) {
            if (targetSlugs.contains(skill.getNormalizedName()) || hasAliasMatchingSlug(skill, targetSlugs)) {
                matched.put(skill.getId(), skill);
            }
        }
        return matched.values().stream().map(skillMapper::toResponse).toList();
    }

    @Override
    @Transactional
    public SkillResponse createSkill(CreateSkillRequest request) {
        String normalizedName = requireValidNormalizedName(request.name());
        if (skillRepository.existsByNormalizedName(normalizedName)) {
            throw new BusinessException(
                    ErrorCode.CONFLICT,
                    "Kỹ năng '" + request.name().trim() + "' (slug: " + normalizedName + ") đã tồn tại");
        }

        Skill skill = Skill.builder()
                .name(request.name().trim())
                .normalizedName(normalizedName)
                .category(request.category())
                .aliases(sanitizeAliases(request.aliases()))
                .build();

        return skillMapper.toResponse(skillRepository.save(skill));
    }

    @Override
    @Transactional
    public SkillResponse updateSkill(Long id, UpdateSkillRequest request) {
        Skill existing = findOrThrow(id);
        String normalizedName = requireValidNormalizedName(request.name());

        skillRepository.findByNormalizedName(normalizedName)
                .filter(other -> !Objects.equals(other.getId(), id))
                .ifPresent(other -> {
                    throw new BusinessException(
                            ErrorCode.CONFLICT,
                            "Tên kỹ năng chuẩn hóa '" + normalizedName + "' đã thuộc về kỹ năng khác");
                });

        existing.setName(request.name().trim());
        existing.setNormalizedName(normalizedName);
        existing.setCategory(request.category());
        existing.setAliases(sanitizeAliases(request.aliases()));

        return skillMapper.toResponse(skillRepository.save(existing));
    }

    @Override
    @Transactional
    public void deleteSkill(Long id) {
        Skill existing = findOrThrow(id);
        try {
            skillRepository.delete(existing);
            skillRepository.flush();
        } catch (DataIntegrityViolationException ex) {
            throw new BusinessException(
                    ErrorCode.CONFLICT,
                    "Không thể xóa kỹ năng đang được sử dụng bởi tin tuyển dụng");
        }
    }

    private Skill findOrThrow(Long id) {
        return skillRepository.findById(id)
                .orElseThrow(() -> new BusinessException(
                        ErrorCode.SKILL_NOT_FOUND,
                        "Không tìm thấy kỹ năng với id: " + id));
    }

    private String requireValidNormalizedName(String rawName) {
        String slug = SlugUtil.toSlug(rawName);
        if (slug.isBlank()) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "Tên kỹ năng phải chứa ít nhất một ký tự chữ hoặc số");
        }
        return slug;
    }

    private List<String> sanitizeAliases(List<String> rawAliases) {
        if (rawAliases == null || rawAliases.isEmpty()) {
            return new ArrayList<>();
        }
        Set<String> unique = new LinkedHashSet<>();
        for (String alias : rawAliases) {
            if (alias != null && !alias.isBlank()) {
                unique.add(alias.trim());
            }
        }
        return new ArrayList<>(unique);
    }

    private boolean matchesKeyword(Skill skill, String lowerKeyword, String slugKeyword) {
        if (skill.getName().toLowerCase(Locale.ROOT).contains(lowerKeyword)) {
            return true;
        }
        if (!slugKeyword.isBlank() && skill.getNormalizedName().contains(slugKeyword)) {
            return true;
        }
        if (skill.getAliases() != null) {
            for (String alias : skill.getAliases()) {
                if (alias == null) {
                    continue;
                }
                if (alias.toLowerCase(Locale.ROOT).contains(lowerKeyword)) {
                    return true;
                }
                if (!slugKeyword.isBlank() && SlugUtil.toSlug(alias).contains(slugKeyword)) {
                    return true;
                }
            }
        }
        return false;
    }

    private boolean hasAliasMatchingSlug(Skill skill, Set<String> targetSlugs) {
        if (skill.getAliases() == null) {
            return false;
        }
        for (String alias : skill.getAliases()) {
            if (targetSlugs.contains(SlugUtil.toSlug(alias))) {
                return true;
            }
        }
        return false;
    }
}
