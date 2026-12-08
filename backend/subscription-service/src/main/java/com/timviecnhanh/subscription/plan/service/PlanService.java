package com.timviecnhanh.subscription.plan.service;

import com.timviecnhanh.subscription.plan.dto.request.CreatePlanRequest;
import com.timviecnhanh.subscription.plan.dto.request.UpdatePlanRequest;
import com.timviecnhanh.subscription.plan.dto.response.PlanResponse;
import com.timviecnhanh.subscription.plan.enums.PlanTargetRole;

import java.util.List;

/**
 * Giao diện nghiệp vụ quản lý gói dịch vụ (Free / Pro / B2B).
 */
public interface PlanService {

    /**
     * Lấy danh sách các gói đang mở bán ({@code isActive = true}), có thể lọc theo vai trò.
     */
    List<PlanResponse> getActivePlans(PlanTargetRole targetRole);

    /**
     * Lấy chi tiết một gói đang mở bán theo mã gói ({@code code}).
     */
    PlanResponse getActivePlanByCode(String code);

    /**
     * Lấy toàn bộ gói (kể cả gói đang ẩn) phục vụ trang quản trị Admin.
     */
    List<PlanResponse> getAllPlansForAdmin();

    /**
     * Tạo mới gói dịch vụ (chỉ Admin).
     */
    PlanResponse createPlan(CreatePlanRequest request);

    /**
     * Cập nhật cấu hình gói dịch vụ theo ID (chỉ Admin).
     */
    PlanResponse updatePlan(Long id, UpdatePlanRequest request);

    /**
     * Bật hoặc tắt trạng thái mở bán của gói dịch vụ (chỉ Admin).
     */
    PlanResponse updatePlanStatus(Long id, boolean active);
}
