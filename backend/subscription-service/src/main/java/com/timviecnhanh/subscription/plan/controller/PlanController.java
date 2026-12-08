package com.timviecnhanh.subscription.plan.controller;

import com.timviecnhanh.subscription.common.dto.ApiResponse;
import com.timviecnhanh.subscription.plan.dto.response.PlanResponse;
import com.timviecnhanh.subscription.plan.enums.PlanTargetRole;
import com.timviecnhanh.subscription.plan.service.PlanService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Bộ điều khiển công khai trả về danh sách và chi tiết gói dịch vụ đang mở bán (Tài liệu 6.1 — STT 18).
 */
@RestController
@RequestMapping("/api/plans")
@RequiredArgsConstructor
public class PlanController {

    private final PlanService planService;

    @GetMapping
    public ApiResponse<List<PlanResponse>> listActive(
            @RequestParam(required = false) PlanTargetRole targetRole) {
        return ApiResponse.ok(planService.getActivePlans(targetRole));
    }

    @GetMapping("/{code}")
    public ApiResponse<PlanResponse> detailByCode(@PathVariable String code) {
        return ApiResponse.ok(planService.getActivePlanByCode(code));
    }
}
