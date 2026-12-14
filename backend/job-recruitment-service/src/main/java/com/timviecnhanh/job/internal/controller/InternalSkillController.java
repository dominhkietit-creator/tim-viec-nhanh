package com.timviecnhanh.job.internal.controller;

import com.timviecnhanh.job.common.dto.ApiResponse;
import com.timviecnhanh.job.skill.dto.response.SkillResponse;
import com.timviecnhanh.job.skill.service.SkillService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * API nội bộ phục vụ {@code cv-service} (và {@code ai-service}) tra cứu, chuẩn hóa danh mục kỹ năng (Mục 1.3).
 * Bắt buộc kèm header {@code X-Internal-Token}.
 */
@RestController
@RequestMapping("/internal/skills")
@RequiredArgsConstructor
public class InternalSkillController {

    private final SkillService skillService;

    @GetMapping
    public ApiResponse<List<SkillResponse>> lookup(
            @RequestParam(required = false) List<Long> ids,
            @RequestParam(required = false) List<String> names) {
        return ApiResponse.ok(skillService.lookupInternal(ids, names));
    }
}
