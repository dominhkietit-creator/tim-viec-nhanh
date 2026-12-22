package com.timviecnhanh.subscription.persistence;

import com.timviecnhanh.subscription.payment.entity.PaymentTransaction;
import com.timviecnhanh.subscription.payment.dto.request.PaymentWebhookRequest;
import com.timviecnhanh.subscription.payment.gateway.PaymentGatewayFactory;
import com.timviecnhanh.subscription.payment.gateway.SandboxPaymentGateway;
import com.timviecnhanh.subscription.payment.service.impl.PaymentServiceImpl;
import com.timviecnhanh.subscription.subscription.service.impl.SubscriptionServiceImpl;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import com.timviecnhanh.subscription.payment.enums.PaymentMethod;
import com.timviecnhanh.subscription.payment.enums.PaymentStatus;
import com.timviecnhanh.subscription.payment.repository.PaymentTransactionRepository;
import com.timviecnhanh.subscription.plan.entity.SubscriptionPlan;
import com.timviecnhanh.subscription.plan.enums.PlanTargetRole;
import com.timviecnhanh.subscription.plan.repository.SubscriptionPlanRepository;
import com.timviecnhanh.subscription.subscription.entity.UserSubscription;
import com.timviecnhanh.subscription.subscription.enums.SubscriptionStatus;
import com.timviecnhanh.subscription.subscription.repository.UserSubscriptionRepository;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.test.context.ActiveProfiles;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Kiểm thử tích hợp tầng JPA + Flyway trên MySQL 8 thật (tvn_sub_db_test).
 * Xác minh ddl-auto=validate khớp 100% với schema SQL, 3 gói seed data,
 * khóa UNIQUE, cột JSON và truy vấn nguyên tử trừ AI Credits.
 */
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@ActiveProfiles("test")
class SubscriptionSchemaAndRepositoryMysqlTest {

    @Autowired
    private SubscriptionPlanRepository planRepository;

    @Autowired
    private UserSubscriptionRepository userSubscriptionRepository;

    @Autowired
    private PaymentTransactionRepository paymentTransactionRepository;

    @Autowired
    private EntityManager entityManager;

    @Test
    @DisplayName("Flyway V2 nạp đúng 3 gói dịch vụ mẫu với đầy đủ quyền lợi theo Tài liệu Mục 5.6")
    void flywayShouldSeedThreeDefaultPlans() {
        SubscriptionPlan freePlan = planRepository.findByCode("FREE_CANDIDATE").orElseThrow();
        assertThat(freePlan.getTargetRole()).isEqualTo(PlanTargetRole.CANDIDATE);
        assertThat(freePlan.getPriceVnd()).isZero();
        assertThat(freePlan.getMaxMatchResults()).isEqualTo(5);
        assertThat(freePlan.getMonthlyAiInterviews()).isEqualTo(2);
        assertThat(freePlan.getAllowPremiumCvTemplates()).isFalse();

        SubscriptionPlan proPlan = planRepository.findByCode("PRO_STUDENT_MONTHLY").orElseThrow();
        assertThat(proPlan.getPriceVnd()).isEqualTo(39000);
        assertThat(proPlan.getDurationDays()).isEqualTo(30);
        assertThat(proPlan.getMaxMatchResults()).isEqualTo(50);
        assertThat(proPlan.getAutoRematchEnabled()).isTrue();
        assertThat(proPlan.getAllowPremiumCvTemplates()).isTrue();
        assertThat(proPlan.getMonthlyAiInterviews()).isEqualTo(15);
        assertThat(proPlan.getBonusAiCredits()).isEqualTo(10);

        SubscriptionPlan b2bPlan = planRepository.findByCode("RECRUITER_BASIC").orElseThrow();
        assertThat(b2bPlan.getTargetRole()).isEqualTo(PlanTargetRole.RECRUITER);
        assertThat(b2bPlan.getPriceVnd()).isEqualTo(500000);
        assertThat(b2bPlan.getMaxCandidateDiscoveryViews()).isEqualTo(50);
    }

    @Test
    @DisplayName("Trừ AI Credits nguyên tử hoạt động đúng khi đủ số dư và trả về 0 khi không đủ")
    void consumeAiCreditsAtomicallyShouldEnforceNonNegativeBalance() {
        SubscriptionPlan proPlan = planRepository.findByCode("PRO_STUDENT_MONTHLY").orElseThrow();
        Instant now = Instant.now().truncatedTo(ChronoUnit.SECONDS);

        UserSubscription sub = userSubscriptionRepository.saveAndFlush(UserSubscription.builder()
                .userId(9001L)
                .plan(proPlan)
                .status(SubscriptionStatus.ACTIVE)
                .aiCreditsRemaining(5)
                .startDate(now)
                .endDate(now.plus(30, ChronoUnit.DAYS))
                .build());

        Instant start = sub.getStartDate();
        assertThat(userSubscriptionRepository.consumeAiCreditsAtomically(sub.getId(), 1, start.minusSeconds(1))).isZero();
        assertThat(userSubscriptionRepository.consumeAiCreditsAtomically(sub.getId(), 1, sub.getEndDate())).isZero();
        assertThat(userSubscriptionRepository.consumeAiCreditsAtomically(sub.getId(), -1, start)).isZero();
        int updated1 = userSubscriptionRepository.consumeAiCreditsAtomically(sub.getId(), 3, start);
        assertThat(userSubscriptionRepository.remainingCredits(sub.getId())).isEqualTo(2);
        int updated2 = userSubscriptionRepository.consumeAiCreditsAtomically(sub.getId(), 3, start);
        entityManager.clear();

        assertThat(updated1).isEqualTo(1);
        assertThat(updated2).isZero();
        UserSubscription reloaded = userSubscriptionRepository.findById(sub.getId()).orElseThrow();
        assertThat(reloaded.getAiCreditsRemaining()).isEqualTo(2);
    }

    @Test
    @DisplayName("Đánh dấu hết hạn hàng loạt chỉ ảnh hưởng gói ACTIVE đã quá end_date")
    void markExpiredSubscriptionsShouldOnlyExpirePastEndDate() {
        SubscriptionPlan proPlan = planRepository.findByCode("PRO_STUDENT_MONTHLY").orElseThrow();
        Instant now = Instant.now().truncatedTo(ChronoUnit.SECONDS);

        UserSubscription expiredCandidate = userSubscriptionRepository.saveAndFlush(UserSubscription.builder()
                .userId(9002L)
                .plan(proPlan)
                .status(SubscriptionStatus.ACTIVE)
                .aiCreditsRemaining(1)
                .startDate(now.minus(35, ChronoUnit.DAYS))
                .endDate(now.minus(5, ChronoUnit.DAYS))
                .build());

        UserSubscription stillActive = userSubscriptionRepository.saveAndFlush(UserSubscription.builder()
                .userId(9003L)
                .plan(proPlan)
                .status(SubscriptionStatus.ACTIVE)
                .aiCreditsRemaining(10)
                .startDate(now)
                .endDate(now.plus(20, ChronoUnit.DAYS))
                .build());

        int count = userSubscriptionRepository.markExpiredSubscriptions(
                SubscriptionStatus.ACTIVE, SubscriptionStatus.EXPIRED, now);
        entityManager.clear();

        assertThat(count).isGreaterThanOrEqualTo(1);
        assertThat(userSubscriptionRepository.findById(expiredCandidate.getId()).orElseThrow().getStatus())
                .isEqualTo(SubscriptionStatus.EXPIRED);
        assertThat(userSubscriptionRepository.findById(stillActive.getId()).orElseThrow().getStatus())
                .isEqualTo(SubscriptionStatus.ACTIVE);
    }

    @Test
    @DisplayName("Lưu payment_transactions với cột JSON webhook_payload và chặn trùng order_code (UNIQUE)")
    void paymentTransactionShouldPersistJsonAndEnforceUniqueOrderCode() {
        SubscriptionPlan proPlan = planRepository.findByCode("PRO_STUDENT_MONTHLY").orElseThrow();

        PaymentTransaction tx = paymentTransactionRepository.saveAndFlush(PaymentTransaction.builder()
                .userId(9004L)
                .plan(proPlan)
                .orderCode("TVN20261208TEST01")
                .amountVnd(39000)
                .paymentMethod(PaymentMethod.SANDBOX)
                .status(PaymentStatus.PENDING)
                .webhookPayload("{\"status\":\"SUCCESS\",\"amount\":39000}")
                .build());

        PaymentTransaction locked = paymentTransactionRepository
                .findByOrderCodeForUpdate("TVN20261208TEST01")
                .orElseThrow();
        assertThat(locked.getId()).isEqualTo(tx.getId());
        assertThat(locked.getWebhookPayload()).contains("SUCCESS");

        PaymentTransaction duplicate = PaymentTransaction.builder()
                .userId(9004L)
                .plan(proPlan)
                .orderCode("TVN20261208TEST01")
                .amountVnd(39000)
                .paymentMethod(PaymentMethod.SANDBOX)
                .status(PaymentStatus.PENDING)
                .build();

        assertThatThrownBy(() -> paymentTransactionRepository.saveAndFlush(duplicate))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void successfulCallbackReplayDoesNotExtendSubscriptionTwice() {
        var plan = planRepository.findByCode("PRO_STUDENT_MONTHLY").orElseThrow();
        var gateway = new SandboxPaymentGateway("test-only", "http://localhost/test");
        var service = new PaymentServiceImpl(planRepository, paymentTransactionRepository,
                new PaymentGatewayFactory(List.of(gateway)),
                new SubscriptionServiceImpl(userSubscriptionRepository, planRepository), new ObjectMapper());
        String code = "TVN-REPLAY-TEST";
        paymentTransactionRepository.saveAndFlush(PaymentTransaction.builder()
                .userId(9901L).plan(plan).orderCode(code).amountVnd(39000)
                .paymentMethod(PaymentMethod.SANDBOX).status(PaymentStatus.PENDING).build());
        var request = new PaymentWebhookRequest(code, 39000, "SBX-REPLAY", "SUCCESS", PaymentMethod.SANDBOX,
                gateway.signPayload(code, 39000, "SBX-REPLAY", "SUCCESS"));
        assertThat(service.handleWebhook(request).alreadyProcessed()).isFalse();
        entityManager.flush();
        entityManager.clear();
        var first = userSubscriptionRepository.findFirstActiveByUserId(9901L, Instant.now().plusSeconds(2)).orElseThrow();
        var originalEnd = first.getEndDate();
        var originalCredits = first.getAiCreditsRemaining();
        assertThat(service.handleWebhook(request).alreadyProcessed()).isTrue();
        entityManager.flush();
        entityManager.clear();
        var after = userSubscriptionRepository.findFirstActiveByUserId(9901L, Instant.now().plusSeconds(2)).orElseThrow();
        assertThat(after.getId()).isEqualTo(first.getId());
        assertThat(after.getEndDate()).isEqualTo(originalEnd);
        assertThat(after.getAiCreditsRemaining()).isEqualTo(originalCredits);
    }
}
