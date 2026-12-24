package com.timviecnhanh.subscription.payment.service.impl;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.timviecnhanh.subscription.common.dto.PageResponse;
import com.timviecnhanh.subscription.common.exception.BusinessException;
import com.timviecnhanh.subscription.common.exception.ErrorCode;
import com.timviecnhanh.subscription.common.security.CurrentUser;
import com.timviecnhanh.subscription.common.security.UserRole;
import com.timviecnhanh.subscription.payment.dto.request.CheckoutRequest;
import com.timviecnhanh.subscription.payment.dto.request.PaymentWebhookRequest;
import com.timviecnhanh.subscription.payment.dto.request.SandboxSimulateRequest;
import com.timviecnhanh.subscription.payment.dto.response.CheckoutResponse;
import com.timviecnhanh.subscription.payment.dto.response.PaymentTransactionResponse;
import com.timviecnhanh.subscription.payment.dto.response.WebhookResultResponse;
import com.timviecnhanh.subscription.payment.entity.PaymentTransaction;
import com.timviecnhanh.subscription.payment.enums.PaymentMethod;
import com.timviecnhanh.subscription.payment.enums.PaymentStatus;
import com.timviecnhanh.subscription.payment.gateway.PaymentGateway;
import com.timviecnhanh.subscription.payment.gateway.PaymentGatewayFactory;
import com.timviecnhanh.subscription.payment.gateway.SandboxPaymentGateway;
import com.timviecnhanh.subscription.payment.repository.PaymentTransactionRepository;
import com.timviecnhanh.subscription.payment.service.PaymentService;
import com.timviecnhanh.subscription.plan.entity.SubscriptionPlan;
import com.timviecnhanh.subscription.plan.enums.PlanTargetRole;
import com.timviecnhanh.subscription.plan.repository.SubscriptionPlanRepository;
import com.timviecnhanh.subscription.subscription.service.SubscriptionService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;

/**
 * Triển khai nghiệp vụ thanh toán: Checkout, đối soát Webhook có khóa bi quan & Idempotency (FR-09 / UC-05 / 6.3.3).
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class PaymentServiceImpl implements PaymentService {

    private static final DateTimeFormatter ORDER_DATE_FORMAT =
            DateTimeFormatter.ofPattern("yyyyMMdd").withZone(ZoneOffset.UTC);
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final SubscriptionPlanRepository planRepository;
    private final PaymentTransactionRepository paymentTransactionRepository;
    private final PaymentGatewayFactory paymentGatewayFactory;
    private final SubscriptionService subscriptionService;
    private final ObjectMapper objectMapper;

    @Override
    @Transactional
    public CheckoutResponse checkout(CurrentUser currentUser, CheckoutRequest request) {
        if (currentUser.role() != UserRole.CANDIDATE && currentUser.role() != UserRole.RECRUITER) {
            throw new BusinessException(ErrorCode.FORBIDDEN, "Tài khoản quản trị không sử dụng luồng mua gói dịch vụ");
        }

        String normalizedCode = request.planCode().trim().toUpperCase();
        SubscriptionPlan plan = planRepository.findByCodeForUpdate(normalizedCode)
                .orElseThrow(() -> new BusinessException(
                        ErrorCode.PLAN_NOT_FOUND,
                        "Không tìm thấy gói dịch vụ với mã: " + normalizedCode));

        if (!Boolean.TRUE.equals(plan.getIsActive())) {
            throw new BusinessException(ErrorCode.PLAN_INACTIVE);
        }

        if (!matchesTargetRole(currentUser.role(), plan.getTargetRole())) {
            throw new BusinessException(ErrorCode.PLAN_ROLE_MISMATCH);
        }

        if (plan.getPriceVnd() == null || plan.getPriceVnd() <= 0) {
            throw new BusinessException(ErrorCode.FREE_PLAN_NO_CHECKOUT);
        }

        PaymentMethod method = request.paymentMethod() != null ? request.paymentMethod() : PaymentMethod.SANDBOX;
        PaymentGateway gateway = paymentGatewayFactory.getGateway(method);

        Optional<PaymentTransaction> pending = paymentTransactionRepository
                .findPendingForUserAndPlan(
                        currentUser.userId(), plan.getId(), PaymentStatus.PENDING, PageRequest.of(0, 1))
                .stream()
                .findFirst();
        if (pending.isPresent()) {
            PaymentTransaction existing = pending.get();
            if (existing.getPaymentMethod() == method) {
                return CheckoutResponse.builder()
                        .transactionId(existing.getId())
                        .orderCode(existing.getOrderCode())
                        .planCode(plan.getCode())
                        .planName(plan.getName())
                        .amountVnd(existing.getAmountVnd())
                        .paymentMethod(existing.getPaymentMethod())
                        .status(existing.getStatus())
                        .paymentUrl(gateway.createPaymentUrl(existing))
                        .createdAt(existing.getCreatedAt())
                        .build();
            }
        }

        // Bảo mật: số tiền luôn lấy trực tiếp từ subscription_plans.price_vnd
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

    /**
     * Đối soát Webhook từ cổng thanh toán theo đúng chuẩn FR-09 / UC-05 / Mục 6.3.3:
     * 1. Xác minh chữ ký bảo mật (sai -> từ chối, không kích hoạt).
     * 2. Lấy giao dịch bằng khóa bi quan ({@code SELECT ... FOR UPDATE}) theo {@code orderCode}.
     * 3. Kiểm tra kênh, số tiền và mã kết quả trước khi xử lý thông báo lặp.
     * 4. Với đơn đã xử lý, đối chiếu mã giao dịch và kết quả đã lưu.
     * 5. Lưu {@code webhookPayload}, chuyển trạng thái qua máy trạng thái và kích hoạt/gia hạn gói trong cùng 1 transaction.
     */
    @Override
    @Transactional
    public WebhookResultResponse handleWebhook(PaymentWebhookRequest webhook) {
        PaymentMethod method = webhook.paymentMethod() != null ? webhook.paymentMethod() : PaymentMethod.SANDBOX;
        PaymentGateway gateway = paymentGatewayFactory.getGateway(method);

        // Bước 1: Xác minh chữ ký bảo mật trước khi đụng tới CSDL (UC-05 E1)
        if (!gateway.verifyWebhookSignature(webhook)) {
            log.warn("CẢNH BÁO BẢO MẬT: Chữ ký Webhook không hợp lệ cho orderCode={}", webhook.orderCode());
            throw new BusinessException(ErrorCode.INVALID_PAYMENT_SIGNATURE);
        }

        // Bước 2: Khóa bi quan dòng giao dịch để chống xử lý song song/trùng callback (Mục 6.3.3)
        PaymentTransaction tx = paymentTransactionRepository
                .findByOrderCodeForUpdate(webhook.orderCode().trim())
                .orElseThrow(() -> new BusinessException(
                        ErrorCode.TRANSACTION_NOT_FOUND,
                        "Không tìm thấy đơn hàng với mã: " + webhook.orderCode()));

        if (tx.getPaymentMethod() != method) {
            throw new BusinessException(ErrorCode.INVALID_REQUEST, "Kênh thanh toán không khớp đơn hàng");
        }
        if (!Objects.equals(tx.getAmountVnd(), webhook.amountVnd())) {
            throw new BusinessException(ErrorCode.PAYMENT_AMOUNT_MISMATCH);
        }
        String result = webhook.resultCode().trim();
        boolean success = "SUCCESS".equalsIgnoreCase(result);
        if (!success && !"FAILED".equalsIgnoreCase(result)) {
            throw new BusinessException(ErrorCode.INVALID_REQUEST, "Kết quả thanh toán không được hỗ trợ");
        }
        if (tx.getStatus() != PaymentStatus.PENDING) {
            boolean previouslyPaid = tx.getStatus() == PaymentStatus.PAID || tx.getStatus() == PaymentStatus.REFUNDED;
            if (success != previouslyPaid || !Objects.equals(tx.getGatewayTransactionId(), webhook.gatewayTransactionId().trim())) {
                throw new BusinessException(ErrorCode.CONFLICT, "Thông báo không khớp giao dịch đã xử lý");
            }
            return WebhookResultResponse.builder()
                    .orderCode(tx.getOrderCode())
                    .status(tx.getStatus())
                    .alreadyProcessed(true)
                    .detail("Giao dịch đã được xử lý trước đó")
                    .build();
        }

        tx.setGatewayTransactionId(webhook.gatewayTransactionId().trim());
        tx.setWebhookPayload(serializeAuditPayload(webhook));

        if (success) {
            tx.transitionTo(PaymentStatus.PAID);
            tx.setPaidAt(Instant.now());
            paymentTransactionRepository.save(tx);

            // Kích hoạt / gia hạn gói trong cùng transaction để đảm bảo toàn vẹn dữ liệu
            subscriptionService.activateOrExtendSubscription(tx.getUserId(), tx.getPlan());

            return WebhookResultResponse.builder()
                    .orderCode(tx.getOrderCode())
                    .status(PaymentStatus.PAID)
                    .alreadyProcessed(false)
                    .detail("Thanh toán thành công và đã kích hoạt gói dịch vụ")
                    .build();
        }

        // Thanh toán thất bại hoặc người dùng hủy (UC-05 A1 / A2)
        tx.transitionTo(PaymentStatus.FAILED);
        paymentTransactionRepository.save(tx);

        return WebhookResultResponse.builder()
                .orderCode(tx.getOrderCode())
                .status(PaymentStatus.FAILED)
                .alreadyProcessed(false)
                .detail("Giao dịch thanh toán không thành công")
                .build();
    }

    @Override
    @Transactional
    public WebhookResultResponse simulateSandboxCallback(CurrentUser currentUser, SandboxSimulateRequest request) {
        PaymentTransaction tx = paymentTransactionRepository.findByOrderCodeForUpdate(request.orderCode().trim())
                .orElseThrow(() -> new BusinessException(
                        ErrorCode.TRANSACTION_NOT_FOUND,
                        "Không tìm thấy đơn hàng với mã: " + request.orderCode()));

        // Chống IDOR: chỉ chủ sở hữu đơn hàng mới được giả lập thanh toán cho đơn của mình
        if (!Objects.equals(tx.getUserId(), currentUser.userId())) {
            throw new BusinessException(ErrorCode.FORBIDDEN, "Bạn không có quyền thao tác trên đơn hàng này");
        }

        if (tx.getPaymentMethod() != PaymentMethod.SANDBOX) {
            throw new BusinessException(ErrorCode.INVALID_REQUEST, "Chỉ hỗ trợ giả lập cho đơn hàng SANDBOX");
        }

        SandboxPaymentGateway sandboxGateway = (SandboxPaymentGateway) paymentGatewayFactory
                .getGateway(PaymentMethod.SANDBOX);
        String gatewayTxId = tx.getGatewayTransactionId() == null
                ? "SBX-" + tx.getOrderCode() : tx.getGatewayTransactionId();
        String resultCode = request.resultCode().trim().toUpperCase();
        String signature = sandboxGateway.signPayload(tx.getOrderCode(), tx.getAmountVnd(), gatewayTxId, resultCode);

        PaymentWebhookRequest signedWebhook = new PaymentWebhookRequest(
                tx.getOrderCode(),
                tx.getAmountVnd(),
                gatewayTxId,
                resultCode,
                PaymentMethod.SANDBOX,
                signature);
        return handleWebhook(signedWebhook);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<PaymentTransactionResponse> getMyPayments(Long userId, int page, int size) {
        PageRequest pageable = PageRequest.of(PageResponse.sanitizePage(page), PageResponse.sanitizeSize(size));
        Page<PaymentTransactionResponse> mappedPage = paymentTransactionRepository
                .findAllByUserIdOrderByCreatedAtDesc(userId, pageable)
                .map(this::toTransactionResponse);
        return PageResponse.from(mappedPage);
    }

    @Override
    @Transactional(readOnly = true)
    public PaymentTransactionResponse getMyPayment(Long userId, String orderCode) {
        return paymentTransactionRepository.findByOrderCodeAndUserId(orderCode, userId)
                .map(this::toTransactionResponse)
                .orElseThrow(() -> new BusinessException(ErrorCode.TRANSACTION_NOT_FOUND));
    }

    private PaymentTransactionResponse toTransactionResponse(PaymentTransaction tx) {
        return PaymentTransactionResponse.builder()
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
                        .build();
    }

    private String serializeAuditPayload(PaymentWebhookRequest webhook) {
        Map<String, Object> audit = new LinkedHashMap<>();
        audit.put("orderCode", webhook.orderCode());
        audit.put("amountVnd", webhook.amountVnd());
        audit.put("gatewayTransactionId", webhook.gatewayTransactionId());
        audit.put("resultCode", webhook.resultCode());
        audit.put("paymentMethod", webhook.paymentMethod() != null ? webhook.paymentMethod().name() : "SANDBOX");
        try {
            return objectMapper.writeValueAsString(audit);
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("Không thể chuyển đổi webhook payload sang JSON", ex);
        }
    }

    private boolean matchesTargetRole(UserRole userRole, PlanTargetRole planRole) {
        return (userRole == UserRole.CANDIDATE && planRole == PlanTargetRole.CANDIDATE)
                || (userRole == UserRole.RECRUITER && planRole == PlanTargetRole.RECRUITER);
    }

    private String generateOrderCode() {
        byte[] randomBytes = new byte[5];
        SECURE_RANDOM.nextBytes(randomBytes);
        String randomHex = HexFormat.of().withUpperCase().formatHex(randomBytes);
        return "TVN" + ORDER_DATE_FORMAT.format(Instant.now()) + randomHex;
    }
}
