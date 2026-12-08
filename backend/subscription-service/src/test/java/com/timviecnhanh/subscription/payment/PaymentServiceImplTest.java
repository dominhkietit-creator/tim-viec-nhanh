package com.timviecnhanh.subscription.payment;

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
import com.timviecnhanh.subscription.payment.gateway.PaymentGatewayFactory;
import com.timviecnhanh.subscription.payment.gateway.SandboxPaymentGateway;
import com.timviecnhanh.subscription.payment.repository.PaymentTransactionRepository;
import com.timviecnhanh.subscription.payment.service.impl.PaymentServiceImpl;
import com.timviecnhanh.subscription.plan.entity.SubscriptionPlan;
import com.timviecnhanh.subscription.plan.enums.PlanTargetRole;
import com.timviecnhanh.subscription.plan.repository.SubscriptionPlanRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

/**
 * Kiểm thử đơn vị cho PaymentServiceImpl (checkout, kiểm tra quyền gói, lấy giá từ DB, lịch sử giao dịch).
 */
@ExtendWith(MockitoExtension.class)
class PaymentServiceImplTest {

    @Mock
    private SubscriptionPlanRepository planRepository;

    @Mock
    private PaymentTransactionRepository paymentTransactionRepository;

    private PaymentServiceImpl paymentService;

    @BeforeEach
    void setUp() {
        SandboxPaymentGateway sandbox = new SandboxPaymentGateway("secret", "http://localhost:3000/pricing/result");
        PaymentGatewayFactory factory = new PaymentGatewayFactory(List.of(sandbox));
        paymentService = new PaymentServiceImpl(planRepository, paymentTransactionRepository, factory);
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

        when(planRepository.findByCode("PRO_STUDENT_MONTHLY")).thenReturn(Optional.of(proPlan));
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
    @DisplayName("Ứng viên mua gói dành cho RECRUITER bị chặn 403 PLAN_ROLE_MISMATCH")
    void candidateBuyingRecruiterPlanShouldFailWithRoleMismatch() {
        SubscriptionPlan b2bPlan = SubscriptionPlan.builder()
                .id(3L)
                .code("RECRUITER_BASIC")
                .targetRole(PlanTargetRole.RECRUITER)
                .priceVnd(500000)
                .isActive(true)
                .build();
        when(planRepository.findByCode("RECRUITER_BASIC")).thenReturn(Optional.of(b2bPlan));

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
        when(planRepository.findByCode("FREE_CANDIDATE")).thenReturn(Optional.of(freePlan));

        assertThatThrownBy(() -> paymentService.checkout(
                new CurrentUser(1001L, UserRole.CANDIDATE),
                new CheckoutRequest("FREE_CANDIDATE", PaymentMethod.SANDBOX)))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.FREE_PLAN_NO_CHECKOUT);

        SubscriptionPlan inactivePlan = SubscriptionPlan.builder()
                .id(9L).code("OLD_PRO").targetRole(PlanTargetRole.CANDIDATE).priceVnd(39000).isActive(false).build();
        when(planRepository.findByCode("OLD_PRO")).thenReturn(Optional.of(inactivePlan));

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
        when(planRepository.findByCode("PRO_STUDENT_MONTHLY")).thenReturn(Optional.of(proPlan));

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
}
