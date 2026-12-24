package com.timviecnhanh.subscription.payment;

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
import com.timviecnhanh.subscription.payment.gateway.PaymentGatewayFactory;
import com.timviecnhanh.subscription.payment.gateway.SandboxPaymentGateway;
import com.timviecnhanh.subscription.payment.repository.PaymentTransactionRepository;
import com.timviecnhanh.subscription.payment.service.impl.PaymentServiceImpl;
import com.timviecnhanh.subscription.plan.entity.SubscriptionPlan;
import com.timviecnhanh.subscription.plan.enums.PlanTargetRole;
import com.timviecnhanh.subscription.plan.repository.SubscriptionPlanRepository;
import com.timviecnhanh.subscription.subscription.service.SubscriptionService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Kiểm thử đơn vị cho PaymentServiceImpl (checkout, đối soát Webhook, Idempotency, chống gian lận).
 */
@ExtendWith(MockitoExtension.class)
class PaymentServiceImplTest {

    @Mock
    private SubscriptionPlanRepository planRepository;

    @Mock
    private PaymentTransactionRepository paymentTransactionRepository;

    @Mock
    private SubscriptionService subscriptionService;

    private SandboxPaymentGateway sandbox;
    private PaymentServiceImpl paymentService;

    @BeforeEach
    void setUp() {
        sandbox = new SandboxPaymentGateway("secret", "http://localhost:3000/pricing/result");
        PaymentGatewayFactory factory = new PaymentGatewayFactory(List.of(sandbox));
        paymentService = new PaymentServiceImpl(
                planRepository, paymentTransactionRepository, factory, subscriptionService, new ObjectMapper());
    }

    @Test
    @DisplayName("Ứng viên checkout gói PRO_STUDENT_MONTHLY tạo đơn PENDING với giá lấy từ DB")
    void candidateCheckoutProShouldCreatePendingTransaction() {
        SubscriptionPlan proPlan = SubscriptionPlan.builder()
                .id(2L)
                .code("PRO_STUDENT_MONTHLY")
                .name("Pro Sinh viên (1 tháng)")
                .targetRole(PlanTargetRole.CANDIDATE)
                .priceVnd(39000)
                .isActive(true)
                .build();

        when(planRepository.findByCodeForUpdate("PRO_STUDENT_MONTHLY")).thenReturn(Optional.of(proPlan));
        when(paymentTransactionRepository
                .findPendingForUserAndPlan(
                        1001L, 2L, PaymentStatus.PENDING, PageRequest.of(0, 1)))
                .thenReturn(new PageImpl<>(List.of()));
        when(paymentTransactionRepository.save(any(PaymentTransaction.class))).thenAnswer(inv -> {
            PaymentTransaction tx = inv.getArgument(0);
            tx.setId(5001L);
            tx.setCreatedAt(Instant.now());
            return tx;
        });

        CheckoutResponse res = paymentService.checkout(
                new CurrentUser(1001L, UserRole.CANDIDATE),
                new CheckoutRequest("pro_student_monthly", null));

        assertThat(res.transactionId()).isEqualTo(5001L);
        assertThat(res.orderCode()).startsWith("TVN");
        assertThat(res.amountVnd()).isEqualTo(39000);
        assertThat(res.paymentMethod()).isEqualTo(PaymentMethod.SANDBOX);
        assertThat(res.status()).isEqualTo(PaymentStatus.PENDING);
        assertThat(res.paymentUrl()).contains(res.orderCode());
    }

    @Test
    @DisplayName("Checkout trùng gói PENDING của cùng user/method trả lại cùng giao dịch")
    void duplicateCheckoutShouldReusePendingTransaction() {
        SubscriptionPlan proPlan = SubscriptionPlan.builder()
                .id(2L).code("PRO_STUDENT_MONTHLY").name("Pro Sinh viên")
                .targetRole(PlanTargetRole.CANDIDATE).priceVnd(39000).isActive(true).build();
        PaymentTransaction existing = PaymentTransaction.builder()
                .id(5002L).userId(1001L).plan(proPlan).orderCode("TVN-DUPLICATE")
                .amountVnd(39000).paymentMethod(PaymentMethod.SANDBOX)
                .status(PaymentStatus.PENDING).createdAt(Instant.now()).build();

        when(planRepository.findByCodeForUpdate("PRO_STUDENT_MONTHLY")).thenReturn(Optional.of(proPlan));
        when(paymentTransactionRepository
                .findPendingForUserAndPlan(
                        1001L, 2L, PaymentStatus.PENDING, PageRequest.of(0, 1)))
                .thenReturn(new PageImpl<>(List.of(existing)));

        CheckoutResponse res = paymentService.checkout(
                new CurrentUser(1001L, UserRole.CANDIDATE),
                new CheckoutRequest("PRO_STUDENT_MONTHLY", PaymentMethod.SANDBOX));

        assertThat(res.transactionId()).isEqualTo(5002L);
        assertThat(res.orderCode()).isEqualTo("TVN-DUPLICATE");
        verify(paymentTransactionRepository, never()).save(any(PaymentTransaction.class));
    }

    @Test
    @DisplayName("Ứng viên mua gói dành cho RECRUITER bị chặn 403 PLAN_ROLE_MISMATCH")
    void candidateBuyingRecruiterPlanShouldFailWithRoleMismatch() {
        SubscriptionPlan b2bPlan = SubscriptionPlan.builder()
                .id(3L)
                .code("RECRUITER_BASIC")
                .targetRole(PlanTargetRole.RECRUITER)
                .priceVnd(500000)
                .isActive(true)
                .build();
        when(planRepository.findByCodeForUpdate("RECRUITER_BASIC")).thenReturn(Optional.of(b2bPlan));

        assertThatThrownBy(() -> paymentService.checkout(
                new CurrentUser(1001L, UserRole.CANDIDATE),
                new CheckoutRequest("RECRUITER_BASIC", PaymentMethod.SANDBOX)))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.PLAN_ROLE_MISMATCH);
    }

    @Test
    @DisplayName("Không cho checkout gói miễn phí (0đ) hoặc gói đang ẩn")
    void checkoutFreeOrInactivePlanShouldFail() {
        SubscriptionPlan freePlan = SubscriptionPlan.builder()
                .id(1L).code("FREE_CANDIDATE").targetRole(PlanTargetRole.CANDIDATE).priceVnd(0).isActive(true).build();
        when(planRepository.findByCodeForUpdate("FREE_CANDIDATE")).thenReturn(Optional.of(freePlan));

        assertThatThrownBy(() -> paymentService.checkout(
                new CurrentUser(1001L, UserRole.CANDIDATE),
                new CheckoutRequest("FREE_CANDIDATE", PaymentMethod.SANDBOX)))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.FREE_PLAN_NO_CHECKOUT);

        SubscriptionPlan inactivePlan = SubscriptionPlan.builder()
                .id(9L).code("OLD_PRO").targetRole(PlanTargetRole.CANDIDATE).priceVnd(39000).isActive(false).build();
        when(planRepository.findByCodeForUpdate("OLD_PRO")).thenReturn(Optional.of(inactivePlan));

        assertThatThrownBy(() -> paymentService.checkout(
                new CurrentUser(1001L, UserRole.CANDIDATE),
                new CheckoutRequest("OLD_PRO", PaymentMethod.SANDBOX)))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.PLAN_INACTIVE);
    }

    @Test
    @DisplayName("Chọn kênh thanh toán chưa bật ở MVP (VNPAY) trả lỗi INVALID_REQUEST rõ ràng")
    void unsupportedPaymentMethodShouldFailClearly() {
        SubscriptionPlan proPlan = SubscriptionPlan.builder()
                .id(2L).code("PRO_STUDENT_MONTHLY").targetRole(PlanTargetRole.CANDIDATE).priceVnd(39000).isActive(true).build();
        when(planRepository.findByCodeForUpdate("PRO_STUDENT_MONTHLY")).thenReturn(Optional.of(proPlan));

        assertThatThrownBy(() -> paymentService.checkout(
                new CurrentUser(1001L, UserRole.CANDIDATE),
                new CheckoutRequest("PRO_STUDENT_MONTHLY", PaymentMethod.VNPAY)))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.INVALID_REQUEST);
    }

    @Test
    @DisplayName("Lấy lịch sử giao dịch cá nhân có phân trang")
    void getMyPaymentsShouldReturnPagedHistory() {
        SubscriptionPlan proPlan = SubscriptionPlan.builder()
                .id(2L).code("PRO_STUDENT_MONTHLY").name("Pro Sinh viên").build();
        PaymentTransaction tx = PaymentTransaction.builder()
                .id(5001L)
                .userId(1001L)
                .plan(proPlan)
                .orderCode("TVN20261208ABC")
                .amountVnd(39000)
                .paymentMethod(PaymentMethod.SANDBOX)
                .status(PaymentStatus.PAID)
                .createdAt(Instant.now())
                .build();

        when(paymentTransactionRepository.findAllByUserIdOrderByCreatedAtDesc(eq(1001L), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(tx)));

        PageResponse<PaymentTransactionResponse> page = paymentService.getMyPayments(1001L, 0, 20);
        assertThat(page.getContent()).hasSize(1);
        assertThat(page.getContent().get(0).orderCode()).isEqualTo("TVN20261208ABC");
    }

    @Test
    @DisplayName("Webhook sai chữ ký bị từ chối (INVALID_PAYMENT_SIGNATURE) và không kích hoạt gói")
    void webhookWithInvalidSignatureShouldBeRejected() {
        PaymentWebhookRequest badWebhook = new PaymentWebhookRequest(
                "TVN20261208001", 39000, "SBX-1", "SUCCESS", PaymentMethod.SANDBOX, "forged-sig");

        assertThatThrownBy(() -> paymentService.handleWebhook(badWebhook))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.INVALID_PAYMENT_SIGNATURE);

        verify(subscriptionService, never()).activateOrExtendSubscription(any(), any());
    }

    @Test
    @DisplayName("Webhook hợp lệ (SUCCESS) chuyển đơn sang PAID, lưu audit payload và kích hoạt gói")
    void validSuccessWebhookShouldMarkPaidAndActivateSubscription() {
        SubscriptionPlan proPlan = SubscriptionPlan.builder()
                .id(2L).code("PRO_STUDENT_MONTHLY").priceVnd(39000).durationDays(30).bonusAiCredits(10).build();
        PaymentTransaction tx = PaymentTransaction.builder()
                .id(5001L).userId(1001L).plan(proPlan).orderCode("TVN20261208001")
                .amountVnd(39000).paymentMethod(PaymentMethod.SANDBOX).status(PaymentStatus.PENDING).build();

        String sig = sandbox.signPayload("TVN20261208001", 39000, "SBX-100", "SUCCESS");
        PaymentWebhookRequest webhook = new PaymentWebhookRequest(
                "TVN20261208001", 39000, "SBX-100", "SUCCESS", PaymentMethod.SANDBOX, sig);

        when(paymentTransactionRepository.findByOrderCodeForUpdate("TVN20261208001")).thenReturn(Optional.of(tx));
        when(paymentTransactionRepository.save(any(PaymentTransaction.class))).thenAnswer(inv -> inv.getArgument(0));

        WebhookResultResponse res = paymentService.handleWebhook(webhook);

        assertThat(res.status()).isEqualTo(PaymentStatus.PAID);
        assertThat(res.alreadyProcessed()).isFalse();
        assertThat(tx.getPaidAt()).isNotNull();
        assertThat(tx.getWebhookPayload()).contains("SBX-100");
        verify(subscriptionService).activateOrExtendSubscription(1001L, proPlan);
    }

    @Test
    @DisplayName("Webhook gửi lặp lại cho đơn đã PAID (Idempotency A3) KHÔNG kích hoạt gói lần 2")
    void duplicateWebhookForPaidOrderShouldBeIdempotent() {
        SubscriptionPlan proPlan = SubscriptionPlan.builder().id(2L).code("PRO_STUDENT_MONTHLY").build();
        PaymentTransaction alreadyPaid = PaymentTransaction.builder()
                .id(5001L).userId(1001L).plan(proPlan).orderCode("TVN20261208001")
                .amountVnd(39000).paymentMethod(PaymentMethod.SANDBOX).gatewayTransactionId("SBX-100").status(PaymentStatus.PAID).build();

        String sig = sandbox.signPayload("TVN20261208001", 39000, "SBX-100", "SUCCESS");
        PaymentWebhookRequest webhook = new PaymentWebhookRequest(
                "TVN20261208001", 39000, "SBX-100", "SUCCESS", PaymentMethod.SANDBOX, sig);

        when(paymentTransactionRepository.findByOrderCodeForUpdate("TVN20261208001"))
                .thenReturn(Optional.of(alreadyPaid));

        WebhookResultResponse res = paymentService.handleWebhook(webhook);

        assertThat(res.alreadyProcessed()).isTrue();
        assertThat(res.status()).isEqualTo(PaymentStatus.PAID);
        verify(subscriptionService, never()).activateOrExtendSubscription(any(), any());
    }

    @Test
    @DisplayName("Webhook sai số tiền bị từ chối (PAYMENT_AMOUNT_MISMATCH) và không kích hoạt gói")
    void webhookWithMismatchedAmountShouldBeRejected() {
        SubscriptionPlan proPlan = SubscriptionPlan.builder().id(2L).code("PRO_STUDENT_MONTHLY").build();
        PaymentTransaction tx = PaymentTransaction.builder()
                .id(5001L).userId(1001L).plan(proPlan).orderCode("TVN20261208002")
                .amountVnd(39000).paymentMethod(PaymentMethod.SANDBOX).status(PaymentStatus.PENDING).build();

        String sig = sandbox.signPayload("TVN20261208002", 1000, "SBX-200", "SUCCESS");
        PaymentWebhookRequest webhook = new PaymentWebhookRequest(
                "TVN20261208002", 1000, "SBX-200", "SUCCESS", PaymentMethod.SANDBOX, sig);

        when(paymentTransactionRepository.findByOrderCodeForUpdate("TVN20261208002")).thenReturn(Optional.of(tx));

        assertThatThrownBy(() -> paymentService.handleWebhook(webhook))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.PAYMENT_AMOUNT_MISMATCH);

        verify(subscriptionService, never()).activateOrExtendSubscription(any(), any());
    }

    @Test
    @DisplayName("Webhook FAILED chuyển trạng thái sang FAILED và không kích hoạt gói")
    void failedWebhookShouldMarkFailedWithoutActivation() {
        SubscriptionPlan proPlan = SubscriptionPlan.builder().id(2L).code("PRO_STUDENT_MONTHLY").build();
        PaymentTransaction tx = PaymentTransaction.builder()
                .id(5002L).userId(1001L).plan(proPlan).orderCode("TVN20261208003")
                .amountVnd(39000).paymentMethod(PaymentMethod.SANDBOX).status(PaymentStatus.PENDING).build();

        String sig = sandbox.signPayload("TVN20261208003", 39000, "SBX-300", "FAILED");
        PaymentWebhookRequest webhook = new PaymentWebhookRequest(
                "TVN20261208003", 39000, "SBX-300", "FAILED", PaymentMethod.SANDBOX, sig);

        when(paymentTransactionRepository.findByOrderCodeForUpdate("TVN20261208003")).thenReturn(Optional.of(tx));
        when(paymentTransactionRepository.save(any(PaymentTransaction.class))).thenAnswer(inv -> inv.getArgument(0));

        WebhookResultResponse res = paymentService.handleWebhook(webhook);

        assertThat(res.status()).isEqualTo(PaymentStatus.FAILED);
        assertThat(res.alreadyProcessed()).isFalse();
        verify(subscriptionService, never()).activateOrExtendSubscription(any(), any());
    }

    @Test
    @DisplayName("Giả lập Sandbox chặn IDOR khi người dùng khác thao tác đơn hàng không phải của mình")
    void simulateSandboxShouldRejectOtherUsersOrder() {
        PaymentTransaction tx = PaymentTransaction.builder()
                .id(5003L).userId(1001L).orderCode("TVN20261208004")
                .amountVnd(39000).paymentMethod(PaymentMethod.SANDBOX).status(PaymentStatus.PENDING).build();
        when(paymentTransactionRepository.findByOrderCodeForUpdate("TVN20261208004")).thenReturn(Optional.of(tx));

        assertThatThrownBy(() -> paymentService.simulateSandboxCallback(
                new CurrentUser(9999L, UserRole.CANDIDATE),
                new SandboxSimulateRequest("TVN20261208004", "SUCCESS")))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.FORBIDDEN);
    }

    private PaymentWebhookRequest callback(int amount, String gatewayId, String result) {
        return new PaymentWebhookRequest("TVN-TEST", amount, gatewayId, result, PaymentMethod.SANDBOX,
                sandbox.signPayload("TVN-TEST", amount, gatewayId, result));
    }

    @Test
    void unexpectedResultDoesNotClosePendingOrder() {
        var tx = PaymentTransaction.builder().paymentMethod(PaymentMethod.SANDBOX)
                .amountVnd(39000).status(PaymentStatus.PENDING).build();
        when(paymentTransactionRepository.findByOrderCodeForUpdate("TVN-TEST")).thenReturn(Optional.of(tx));
        assertThatThrownBy(() -> paymentService.handleWebhook(callback(39000, "A", "PROCESSING")))
                .isInstanceOf(BusinessException.class);
        assertThat(tx.getStatus()).isEqualTo(PaymentStatus.PENDING);
        assertThat(tx.getGatewayTransactionId()).isNull();
        verify(paymentTransactionRepository, never()).save(any());
    }

    @Test
    void callbackMustMatchCheckoutChannel() {
        var tx = PaymentTransaction.builder().paymentMethod(PaymentMethod.MOMO)
                .amountVnd(39000).status(PaymentStatus.PENDING).build();
        when(paymentTransactionRepository.findByOrderCodeForUpdate("TVN-TEST")).thenReturn(Optional.of(tx));
        assertThatThrownBy(() -> paymentService.handleWebhook(callback(39000, "A", "SUCCESS")))
                .isInstanceOf(BusinessException.class);
        assertThat(tx.getStatus()).isEqualTo(PaymentStatus.PENDING);
        verify(subscriptionService, never()).activateOrExtendSubscription(any(), any());
    }

    @Test
    void paidOrderRejectsInconsistentRepeatNotifications() {
        var tx = PaymentTransaction.builder().paymentMethod(PaymentMethod.SANDBOX)
                .gatewayTransactionId("A").amountVnd(39000).status(PaymentStatus.PAID).build();
        when(paymentTransactionRepository.findByOrderCodeForUpdate("TVN-TEST")).thenReturn(Optional.of(tx));
        for (var input : List.of(callback(39000, "B", "SUCCESS"), callback(39000, "A", "FAILED"),
                callback(49000, "A", "SUCCESS"))) {
            assertThatThrownBy(() -> paymentService.handleWebhook(input)).isInstanceOf(BusinessException.class);
        }
        assertThat(tx.getStatus()).isEqualTo(PaymentStatus.PAID);
        verify(paymentTransactionRepository, never()).save(any());
        verify(subscriptionService, never()).activateOrExtendSubscription(any(), any());
    }
}
