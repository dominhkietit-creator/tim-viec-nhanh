package com.timviecnhanh.subscription.internal.controller;

import com.timviecnhanh.subscription.common.dto.ApiResponse;
import com.timviecnhanh.subscription.common.security.UserRole;
import com.timviecnhanh.subscription.subscription.dto.request.ConsumeCreditsRequest;
import com.timviecnhanh.subscription.subscription.dto.response.ConsumeCreditsResponse;
import com.timviecnhanh.subscription.subscription.dto.response.CvAccessDTO;
import com.timviecnhanh.subscription.subscription.dto.response.QuotaDTO;
import com.timviecnhanh.subscription.subscription.service.SubscriptionService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

/**
 * Bộ điều khiển nội bộ phục vụ giao tiếp giữa các Microservices (Hợp đồng Mục 6.2 & bổ sung trừ AI Credits).
 * Toàn bộ endpoint dưới {@code /internal/**} bắt buộc đi kèm header {@code X-Internal-Token}.
 */
@RestController
@RequestMapping("/internal/subs")
@RequiredArgsConstructor
public class InternalSubscriptionController {

    private final SubscriptionService subscriptionService;

    /**
     * Trả về hạn mức tính năng tổng hợp cho {@code ai-service} và {@code job-recruitment-service} (Mục 6.2 — STT 1).
     */
    @GetMapping("/{userId}/quota")
    public ApiResponse<QuotaDTO> getQuota(
            @PathVariable Long userId,
            @RequestParam(required = false) UserRole role) {
        return ApiResponse.ok(subscriptionService.getUserQuota(userId, role));
    }

    /**
     * Trả về quyền dùng mẫu CV cao cấp cho {@code cv-service} (Mục 6.2 — STT 6).
     */
    @GetMapping("/{userId}/cv-access")
    public ApiResponse<CvAccessDTO> getCvAccess(@PathVariable Long userId) {
        return ApiResponse.ok(subscriptionService.getCvAccess(userId));
    }

    /**
     * Trừ AI Credits nguyên tử cho {@code ai-service} (Mục 1.3 — bổ sung hợp đồng Mục 6.2).
     */
    @PostMapping("/{userId}/credits/consume")
    public ApiResponse<ConsumeCreditsResponse> consumeCredits(
            @PathVariable Long userId,
            @Valid @RequestBody ConsumeCreditsRequest request) {
        return ApiResponse.ok("Trừ AI Credits thành công", subscriptionService.consumeAiCredits(userId, request));
    }
}
