package com.timviecnhanh.subscription.subscription.controller;

import com.timviecnhanh.subscription.common.dto.ApiResponse;
import com.timviecnhanh.subscription.common.security.CurrentUser;
import com.timviecnhanh.subscription.common.security.SecurityUtils;
import com.timviecnhanh.subscription.subscription.dto.response.MySubscriptionResponse;
import com.timviecnhanh.subscription.subscription.service.SubscriptionService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Bộ điều khiển cho người dùng đã đăng nhập xem gói dịch vụ và hạn mức hiện tại của chính mình.
 */
@RestController
@RequestMapping("/api/subscriptions")
@RequiredArgsConstructor
public class SubscriptionController {

    private final SubscriptionService subscriptionService;

    /**
     * Lấy gói dịch vụ đang có hiệu lực của người dùng (hoặc quyền lợi gói Free mặc định).
     */
    @GetMapping("/me")
    public ApiResponse<MySubscriptionResponse> getCurrentSubscription() {
        CurrentUser currentUser = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(subscriptionService.getMySubscription(currentUser.userId(), currentUser.role()));
    }
}
