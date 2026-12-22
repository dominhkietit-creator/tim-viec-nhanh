package com.timviecnhanh.subscription.payment.controller;

import com.timviecnhanh.subscription.common.dto.ApiResponse;
import com.timviecnhanh.subscription.common.dto.PageResponse;
import com.timviecnhanh.subscription.payment.enums.PaymentMethod;
import com.timviecnhanh.subscription.payment.enums.PaymentStatus;
import com.timviecnhanh.subscription.payment.service.PaymentReconciliationService;
import com.timviecnhanh.subscription.payment.service.PaymentReconciliationService.Transaction;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/payments")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class AdminPaymentController {
    private final PaymentReconciliationService reconciliation;

    @GetMapping
    public ApiResponse<PageResponse<Transaction>> reconcile(
            @RequestParam(required = false) @Positive Long userId,
            @RequestParam(required = false) @Size(max = 80) String orderCode,
            @RequestParam(required = false) @Size(max = 120) String gatewayTransactionId,
            @RequestParam(required = false) PaymentStatus status,
            @RequestParam(required = false) PaymentMethod method,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.ok(reconciliation.list(userId, orderCode, gatewayTransactionId, status, method, page, size));
    }
}
