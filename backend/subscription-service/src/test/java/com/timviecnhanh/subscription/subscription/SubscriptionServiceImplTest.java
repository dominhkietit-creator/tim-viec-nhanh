package com.timviecnhanh.subscription.subscription;

import com.timviecnhanh.subscription.common.security.UserRole;
import com.timviecnhanh.subscription.plan.entity.SubscriptionPlan;
import com.timviecnhanh.subscription.plan.enums.PlanTargetRole;
import com.timviecnhanh.subscription.plan.repository.SubscriptionPlanRepository;
import com.timviecnhanh.subscription.subscription.dto.response.CvAccessDTO;
import com.timviecnhanh.subscription.subscription.dto.response.MySubscriptionResponse;
import com.timviecnhanh.subscription.subscription.dto.response.QuotaDTO;
import com.timviecnhanh.subscription.subscription.entity.UserSubscription;
import com.timviecnhanh.subscription.subscription.enums.SubscriptionStatus;
import com.timviecnhanh.subscription.subscription.repository.UserSubscriptionRepository;
import com.timviecnhanh.subscription.subscription.service.impl.SubscriptionServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

/**
 * Kiểm thử đơn vị cho SubscriptionServiceImpl (gói đang hoạt động, fallback Free, QuotaDTO, CvAccessDTO).
 */
@ExtendWith(MockitoExtension.class)
class SubscriptionServiceImplTest {

    @Mock
    private UserSubscriptionRepository userSubscriptionRepository;

    @Mock
    private SubscriptionPlanRepository planRepository;

    private SubscriptionServiceImpl subscriptionService;

    @BeforeEach
    void setUp() {
        subscriptionService = new SubscriptionServiceImpl(userSubscriptionRepository, planRepository);
    }

    @Test
    @DisplayName("Người dùng có gói Pro ACTIVE nhận đủ quyền lợi Pro và số dư AI Credits")
    void activeProSubscriptionShouldReturnProBenefits() {
        SubscriptionPlan proPlan = SubscriptionPlan.builder()
                .id(2L)
                .code("PRO_STUDENT_MONTHLY")
                .name("Pro Sinh viên (1 tháng)")
                .targetRole(PlanTargetRole.CANDIDATE)
                .maxMatchResults(50)
                .autoRematchEnabled(true)
                .allowPremiumCvTemplates(true)
                .monthlyAiInterviews(15)
                .bonusAiCredits(10)
                .maxCandidateDiscoveryViews(0)
                .build();

        Instant now = Instant.now();
        UserSubscription active = UserSubscription.builder()
                .id(701L)
                .userId(1001L)
                .plan(proPlan)
                .status(SubscriptionStatus.ACTIVE)
                .aiCreditsRemaining(8)
                .startDate(now)
                .endDate(now.plus(25, ChronoUnit.DAYS))
                .build();

        when(userSubscriptionRepository.findFirstActiveByUserId(eq(1001L), any(Instant.class)))
                .thenReturn(Optional.of(active));

        MySubscriptionResponse res = subscriptionService.getMySubscription(1001L, UserRole.CANDIDATE);
        assertThat(res.fallbackFree()).isFalse();
        assertThat(res.planCode()).isEqualTo("PRO_STUDENT_MONTHLY");
        assertThat(res.maxMatchResults()).isEqualTo(50);
        assertThat(res.allowPremiumCvTemplates()).isTrue();
        assertThat(res.aiCreditsRemaining()).isEqualTo(8);

        QuotaDTO quota = subscriptionService.getUserQuota(1001L, UserRole.CANDIDATE);
        assertThat(quota.activePaidPlan()).isTrue();
        assertThat(quota.monthlyAiInterviews()).isEqualTo(15);
        assertThat(quota.aiCreditsRemaining()).isEqualTo(8);

        CvAccessDTO cvAccess = subscriptionService.getCvAccess(1001L);
        assertThat(cvAccess.allowPremiumCvTemplates()).isTrue();
    }

    @Test
    @DisplayName("Ứng viên chưa mua gói tự động áp quyền lợi động từ gói FREE_CANDIDATE trong CSDL")
    void candidateWithoutPaidPlanShouldFallbackToFreeCandidatePlan() {
        SubscriptionPlan freePlan = SubscriptionPlan.builder()
                .id(1L)
                .code("FREE_CANDIDATE")
                .name("Miễn phí (Sinh viên)")
                .targetRole(PlanTargetRole.CANDIDATE)
                .maxMatchResults(5)
                .autoRematchEnabled(false)
                .allowPremiumCvTemplates(false)
                .monthlyAiInterviews(2)
                .bonusAiCredits(0)
                .maxCandidateDiscoveryViews(0)
                .build();

        when(userSubscriptionRepository.findFirstActiveByUserId(eq(1002L), any(Instant.class)))
                .thenReturn(Optional.empty());
        when(planRepository.findByCode("FREE_CANDIDATE")).thenReturn(Optional.of(freePlan));

        QuotaDTO quota = subscriptionService.getUserQuota(1002L, UserRole.CANDIDATE);
        assertThat(quota.activePaidPlan()).isFalse();
        assertThat(quota.planCode()).isEqualTo("FREE_CANDIDATE");
        assertThat(quota.maxMatchResults()).isEqualTo(5);
        assertThat(quota.monthlyAiInterviews()).isEqualTo(2);
        assertThat(quota.allowPremiumCvTemplates()).isFalse();
        assertThat(quota.aiCreditsRemaining()).isZero();
    }

    @Test
    @DisplayName("Nhà tuyển dụng chưa mua gói B2B có maxCandidateDiscoveryViews = 0")
    void recruiterWithoutB2bPlanShouldHaveZeroDiscoveryViews() {
        when(userSubscriptionRepository.findFirstActiveByUserId(eq(2005L), any(Instant.class)))
                .thenReturn(Optional.empty());

        QuotaDTO quota = subscriptionService.getUserQuota(2005L, UserRole.RECRUITER);
        assertThat(quota.activePaidPlan()).isFalse();
        assertThat(quota.planCode()).isEqualTo("FREE_RECRUITER");
        assertThat(quota.maxCandidateDiscoveryViews()).isZero();
    }

    @Test
    @DisplayName("Ứng viên chưa mua gói vẫn trả quyền lợi Free an toàn nếu DB thiếu dòng FREE_CANDIDATE")
    void candidateFallbackShouldStaySafeEvenIfFreeSeedMissing() {
        when(userSubscriptionRepository.findFirstActiveByUserId(eq(1003L), any(Instant.class)))
                .thenReturn(Optional.empty());
        when(planRepository.findByCode("FREE_CANDIDATE")).thenReturn(Optional.empty());

        CvAccessDTO cvAccess = subscriptionService.getCvAccess(1003L);
        assertThat(cvAccess.planCode()).isEqualTo("FREE_CANDIDATE");
        assertThat(cvAccess.allowPremiumCvTemplates()).isFalse();
    }
}
