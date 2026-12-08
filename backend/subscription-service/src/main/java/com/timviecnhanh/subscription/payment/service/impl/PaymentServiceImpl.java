package com.timviecnhanh.subscription.payment.service.impl;

import com.timviecnhanh.subscription.common.dto.PageResponse;
import com.timviecnhanh.subscription.common.exception.BusinessException;
import com.timviecnhanh.subscription.common.exception.ErrorCode;
import com.timviecnhanh.subscription.common.security.CurrentUser;
import com.timviecnhanh.subscription.common.security.UserRole;
import com.timviecnhanh.subscription.payment.dto.request.CheckoutRequest;
import com.timviecnhanh.subscription.payment.dto.response.CheckoutResponse;
import com.timviecnhanh.subscription.payment.dto.response.PaymentTransactionResponse;
import com.timviecnhanh.subscription.payment.entity.PaymentTransaction;
import com.timviecnhanh.subscription.payment.enums.PaymentMethod;
import com.timviecnhanh.subscription.payment.enums.PaymentStatus;
import com.timviecnhanh.subscription.payment.gateway.PaymentGateway;
import com.timviecnhanh.subscription.payment.gateway.PaymentGatewayFactory;
import com.timviecnhanh.subscription.payment.repository.PaymentTransactionRepository;
import com.timviecnhanh.subscription.payment.service.PaymentService;
import com.timviecnhanh.subscription.plan.entity.SubscriptionPlan;
import com.timviecnhanh.subscription.plan.enums.PlanTargetRole;
import com.timviecnhanh.subscription.plan.repository.SubscriptionPlanRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.HexFormat;

/**
 * Triển khai nghiệp vụ khởi tạo đơn hàng thanh toán và tra cứu lịch sử giao dịch (FR-09 / UC-05).
 */
@Service
@RequiredArgsConstructor
public class PaymentServiceImpl implements PaymentService {

    private static final DateTimeFormatter ORDER_DATE_FORMAT =
            DateTimeFormatter.ofPattern("yyyyMMdd").withZone(ZoneOffset.UTC);
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final SubscriptionPlanRepository planRepository;
    private final PaymentTransactionRepository paymentTransactionRepository;
    private final PaymentGatewayFactory paymentGatewayFactory;

    @Override
    @Transactional
    public CheckoutResponse checkout(CurrentUser currentUser, CheckoutRequest request) {
        // UC-05: Chỉ ứng viên (CANDIDATE) hoặc nhà tuyển dụng (RECRUITER) được mua gói dịch vụ
        if (currentUser.role() != UserRole.CANDIDATE && currentUser.role() != UserRole.RECRUITER) {
            throw new BusinessException(ErrorCode.FORBIDDEN, "Tài khoản quản trị không sử dụng luồng mua gói dịch vụ");
        }

        String normalizedCode = request.planCode().trim().toUpperCase();
        SubscriptionPlan plan = planRepository.findByCode(normalizedCode)
                .orElseThrow(() -> new BusinessException(
                        ErrorCode.PLAN_NOT_FOUND,
                        "Không tìm thấy gói dịch vụ với mã: " + normalizedCode));

        if (!Boolean.TRUE.equals(plan.getIsActive())) {
            throw new BusinessException(ErrorCode.PLAN_INACTIVE);
        }

        // Bảo mật phân quyền gói: Ứng viên không thể mua gói B2B và ngược lại
        if (!matchesTargetRole(currentUser.role(), plan.getTargetRole())) {
            throw new BusinessException(ErrorCode.PLAN_ROLE_MISMATCH);
        }

        // Gói miễn phí (0đ) không đi qua cổng thanh toán
        if (plan.getPriceVnd() == null || plan.getPriceVnd() <= 0) {
            throw new BusinessException(ErrorCode.FREE_PLAN_NO_CHECKOUT);
        }

        PaymentMethod method = request.paymentMethod() != null ? request.paymentMethod() : PaymentMethod.SANDBOX;
        PaymentGateway gateway = paymentGatewayFactory.getGateway(method);

        // Bảo mật: số tiền luôn lấy trực tiếp từ subscription_plans.price_vnd, tuyệt đối không tin dữ liệu từ client
        PaymentTransaction transaction = PaymentTransaction.builder()
                .userId(currentUser.userId())
                .plan(plan)
                .orderCode(generateOrderCode())
                .amountVnd(plan.getPriceVnd())
                .paymentMethod(method)
                .status(PaymentStatus.PENDING)
                .build();

        PaymentTransaction saved = paymentTransactionRepository.save(transaction);
        String paymentUrl = gateway.createPaymentUrl(saved);

        return CheckoutResponse.builder()
                .transactionId(saved.getId())
                .orderCode(saved.getOrderCode())
                .planCode(plan.getCode())
                .planName(plan.getName())
                .amountVnd(saved.getAmountVnd())
                .paymentMethod(saved.getPaymentMethod())
                .status(saved.getStatus())
                .paymentUrl(paymentUrl)
                .createdAt(saved.getCreatedAt())
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<PaymentTransactionResponse> getMyPayments(Long userId, int page, int size) {
        PageRequest pageable = PageRequest.of(PageResponse.sanitizePage(page), PageResponse.sanitizeSize(size));
        Page<PaymentTransactionResponse> mappedPage = paymentTransactionRepository
                .findAllByUserIdOrderByCreatedAtDesc(userId, pageable)
                .map(tx -> PaymentTransactionResponse.builder()
                        .id(tx.getId())
                        .orderCode(tx.getOrderCode())
                        .planCode(tx.getPlan().getCode())
                        .planName(tx.getPlan().getName())
                        .amountVnd(tx.getAmountVnd())
                        .paymentMethod(tx.getPaymentMethod())
                        .status(tx.getStatus())
                        .gatewayTransactionId(tx.getGatewayTransactionId())
                        .paidAt(tx.getPaidAt())
                        .createdAt(tx.getCreatedAt())
                        .build());
        return PageResponse.from(mappedPage);
    }

    private boolean matchesTargetRole(UserRole userRole, PlanTargetRole planRole) {
        return (userRole == UserRole.CANDIDATE && planRole == PlanTargetRole.CANDIDATE)
                || (userRole == UserRole.RECRUITER && planRole == PlanTargetRole.RECRUITER);
    }

    /**
     * Sinh mã đơn hàng duy nhất khó đoán (khóa Idempotency cho Webhook) theo định dạng {@code TVNyyyyMMdd<10-hex>}.
     */
    private String generateOrderCode() {
        byte[] randomBytes = new byte[5];
        SECURE_RANDOM.nextBytes(randomBytes);
        String randomHex = HexFormat.of().withUpperCase().formatHex(randomBytes);
        return "TVN" + ORDER_DATE_FORMAT.format(Instant.now()) + randomHex;
    }
}
