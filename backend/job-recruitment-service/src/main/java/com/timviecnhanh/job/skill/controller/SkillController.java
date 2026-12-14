package com.timviecnhanh.job.skill.controller;

import com.timviecnhanh.job.common.dto.ApiResponse;
import com.timviecnhanh.job.skill.dto.response.SkillResponse;
import com.timviecnhanh.job.skill.enums.SkillCategory;
import com.timviecnhanh.job.skill.service.SkillService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Bộ điều khiển công khai tra cứu và gợi ý từ điển kỹ năng chuẩn (dùng cho form đăng tin JD & CV Builder).
 */
@RestController
@RequestMapping("/api/skills")
@RequiredArgsConstructor
public class SkillController {

    private final SkillService skillService;

    @GetMapping
    public ApiResponse<List<SkillResponse>> search(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) SkillCategory category) {
        return ApiResponse.ok(skillService.searchSkills(keyword, category));
    }

    @GetMapping("/{id}")
    public ApiResponse<SkillResponse> detail(@PathVariable Long id) {
        return ApiResponse.ok(skillService.getById(id));
    }
}
