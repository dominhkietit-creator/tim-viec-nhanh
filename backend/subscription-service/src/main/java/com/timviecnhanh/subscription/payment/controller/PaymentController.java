package com.timviecnhanh.subscription.payment.controller;

import com.timviecnhanh.subscription.common.dto.ApiResponse;
import com.timviecnhanh.subscription.common.dto.PageResponse;
import com.timviecnhanh.subscription.common.security.CurrentUser;
import com.timviecnhanh.subscription.common.security.SecurityUtils;
import com.timviecnhanh.subscription.payment.dto.request.CheckoutRequest;
import com.timviecnhanh.subscription.payment.dto.request.PaymentWebhookRequest;
import com.timviecnhanh.subscription.payment.dto.response.CheckoutResponse;
import com.timviecnhanh.subscription.payment.dto.response.PaymentTransactionResponse;
import com.timviecnhanh.subscription.payment.dto.response.WebhookResultResponse;
import com.timviecnhanh.subscription.payment.service.PaymentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

/**
 * Bộ điều khiển thanh toán gói dịch vụ (Tài liệu 6.1 — STT 19 & lịch sử giao dịch cá nhân).
 * Lưu ý bảo mật: KHÔNG có bất kỳ API nào cho Frontend tự đổi trạng thái giao dịch sang PAID.
 */
@RestController
@RequestMapping("/api/payments")
@RequiredArgsConstructor
public class PaymentController {

    private final PaymentService paymentService;
    private final Environment environment;

    public record PaymentDetail(PaymentTransactionResponse transaction, boolean sandboxEnabled) {}

    /**
     * Khởi tạo đơn hàng thanh toán gói Pro/B2B ở trạng thái PENDING (Tài liệu 6.1 — STT 19).
     */
    @PostMapping("/checkout")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('CANDIDATE', 'RECRUITER')")
    public ApiResponse<CheckoutResponse> checkout(@Valid @RequestBody CheckoutRequest request) {
        CurrentUser currentUser = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Khởi tạo giao dịch thanh toán thành công", paymentService.checkout(currentUser, request));
    }

    /**
     * Tiếp nhận Webhook từ cổng thanh toán để đối soát chữ ký và kích hoạt gói (Tài liệu 6.1 — STT 20).
     * Endpoint này không yêu cầu JWT nhưng bắt buộc vượt qua kiểm tra chữ ký bảo mật ở tầng Service.
     */
    @PostMapping("/webhook")
    public ApiResponse<WebhookResultResponse> receiveWebhook(@Valid @RequestBody PaymentWebhookRequest request) {
        return ApiResponse.ok(paymentService.handleWebhook(request));
    }

    /**
     * Xem lịch sử giao dịch thanh toán của chính người dùng đang đăng nhập.
     */
    @GetMapping("/me")
    public ApiResponse<PageResponse<PaymentTransactionResponse>> listMyPayments(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        CurrentUser currentUser = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(paymentService.getMyPayments(currentUser.userId(), page, size));
    }

    @GetMapping("/me/{orderCode}")
    public ApiResponse<PaymentDetail> getMyPayment(@PathVariable String orderCode) {
        CurrentUser currentUser = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(new PaymentDetail(
                paymentService.getMyPayment(currentUser.userId(), orderCode),
                environment.acceptsProfiles(Profiles.of(SandboxPaymentController.PROFILE))));
    }
}
