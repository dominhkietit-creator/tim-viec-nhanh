package com.timviecnhanh.job.skill.controller;

import com.timviecnhanh.job.common.dto.ApiResponse;
import com.timviecnhanh.job.skill.dto.request.CreateSkillRequest;
import com.timviecnhanh.job.skill.dto.request.UpdateSkillRequest;
import com.timviecnhanh.job.skill.dto.response.SkillResponse;
import com.timviecnhanh.job.skill.service.SkillService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

/**
 * Bộ điều khiển quản trị từ điển kỹ năng dành riêng cho Quản trị viên (RBAC A4).
 */
@RestController
@RequestMapping("/api/admin/skills")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class AdminSkillController {

    private final SkillService skillService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<SkillResponse> create(@Valid @RequestBody CreateSkillRequest request) {
        return ApiResponse.ok("Thêm kỹ năng thành công", skillService.createSkill(request));
    }

    @PutMapping("/{id}")
    public ApiResponse<SkillResponse> update(
            @PathVariable Long id,
            @Valid @RequestBody UpdateSkillRequest request) {
        return ApiResponse.ok("Cập nhật kỹ năng thành công", skillService.updateSkill(id, request));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(@PathVariable Long id) {
        skillService.deleteSkill(id);
        return ApiResponse.ok("Xóa kỹ năng thành công", null);
    }
}
