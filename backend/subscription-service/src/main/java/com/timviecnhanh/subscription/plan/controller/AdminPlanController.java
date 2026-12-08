package com.timviecnhanh.subscription.plan.controller;

import com.timviecnhanh.subscription.common.dto.ApiResponse;
import com.timviecnhanh.subscription.plan.dto.request.CreatePlanRequest;
import com.timviecnhanh.subscription.plan.dto.request.UpdatePlanRequest;
import com.timviecnhanh.subscription.plan.dto.response.PlanResponse;
import com.timviecnhanh.subscription.plan.service.PlanService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Bộ điều khiển dành riêng cho Quản trị viên (ADMIN) để tạo, sửa và ẩn/hiện gói dịch vụ (RBAC A4).
 */
@RestController
@RequestMapping("/api/admin/plans")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class AdminPlanController {

    private final PlanService planService;

    @GetMapping
    public ApiResponse<List<PlanResponse>> listAllForAdmin() {
        return ApiResponse.ok(planService.getAllPlansForAdmin());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<PlanResponse> create(@Valid @RequestBody CreatePlanRequest body) {
        return ApiResponse.ok("Tạo gói dịch vụ thành công", planService.createPlan(body));
    }

    @PutMapping("/{id}")
    public ApiResponse<PlanResponse> update(
            @PathVariable Long id,
            @Valid @RequestBody UpdatePlanRequest body) {
        return ApiResponse.ok("Cập nhật gói dịch vụ thành công", planService.updatePlan(id, body));
    }

    @PatchMapping("/{id}/status")
    public ApiResponse<PlanResponse> toggleStatus(
            @PathVariable Long id,
            @RequestParam boolean active) {
        return ApiResponse.ok("Cập nhật trạng thái gói thành công", planService.updatePlanStatus(id, active));
    }
}
