package com.timviecnhanh.subscription.payment.controller;

import com.timviecnhanh.subscription.common.dto.ApiResponse;
import com.timviecnhanh.subscription.common.security.CurrentUser;
import com.timviecnhanh.subscription.common.security.SecurityUtils;
import com.timviecnhanh.subscription.payment.dto.request.SandboxSimulateRequest;
import com.timviecnhanh.subscription.payment.dto.response.WebhookResultResponse;
import com.timviecnhanh.subscription.payment.service.PaymentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Profile;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Controller giả lập callback thanh toán Sandbox phục vụ kiểm thử và demo cuộc thi MVP.
 * Callback thử nghiệm chỉ được bật trong các profile phi sản xuất.
 */
@Profile(SandboxPaymentController.PROFILE)
@RestController
@RequestMapping("/api/payments/sandbox")
@RequiredArgsConstructor
public class SandboxPaymentController {

    static final String PROFILE = "(dev | test | sandbox) & !prod";

    private final PaymentService paymentService;

    /**
     * Tự ký HMAC-SHA256 hợp lệ và kích hoạt đúng luồng Webhook cho đơn hàng của chính người dùng đang đăng nhập.
     */
    @PostMapping("/simulate")
    @PreAuthorize("hasAnyRole('CANDIDATE', 'RECRUITER')")
    public ApiResponse<WebhookResultResponse> simulate(@Valid @RequestBody SandboxSimulateRequest request) {
        CurrentUser currentUser = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(paymentService.simulateSandboxCallback(currentUser, request));
    }
}
