package com.timviecnhanh.subscription.subscription;

import com.timviecnhanh.subscription.common.exception.BusinessException;
import com.timviecnhanh.subscription.common.exception.ErrorCode;
import com.timviecnhanh.subscription.common.security.UserRole;
import com.timviecnhanh.subscription.plan.entity.SubscriptionPlan;
import com.timviecnhanh.subscription.plan.enums.PlanTargetRole;
import com.timviecnhanh.subscription.plan.repository.SubscriptionPlanRepository;
import com.timviecnhanh.subscription.subscription.dto.request.ConsumeCreditsRequest;
import com.timviecnhanh.subscription.subscription.dto.response.ConsumeCreditsResponse;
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
import static org.assertj.core.api.Assertions.assertThatThrownBy;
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
        assertThat(quota.subscriptionExpired()).isFalse();
    }

    @Test
    @DisplayName("Quota nhận diện gói Recruiter đã hết hạn mà không cấp lại quyền lợi")
    void recruiterExpiredSubscriptionIsReportedAlongsideFreeFallback() {
        UserSubscription expired = UserSubscription.builder()
                .id(702L)
                .userId(2005L)
                .status(SubscriptionStatus.EXPIRED)
                .endDate(Instant.now().minus(1, ChronoUnit.DAYS))
                .build();
        when(userSubscriptionRepository.findFirstActiveByUserId(eq(2005L), any(Instant.class)))
                .thenReturn(Optional.empty());
        when(userSubscriptionRepository
                .findFirstByUserIdAndStatusInAndEndDateLessThanEqualOrderByEndDateDescIdDesc(
                        eq(2005L), any(), any(Instant.class)))
                .thenReturn(Optional.of(expired));

        QuotaDTO quota = subscriptionService.getUserQuota(2005L, UserRole.RECRUITER);

        assertThat(quota.subscriptionExpired()).isTrue();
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

    @Test
    @DisplayName("Kích hoạt mới gói Pro khi chưa có gói ACTIVE: tạo bản ghi 30 ngày và cấp bonus credits")
    void activateNewSubscriptionShouldCreateActiveRecord() {
        SubscriptionPlan proPlan = SubscriptionPlan.builder()
                .id(2L).code("PRO_STUDENT_MONTHLY").durationDays(30).bonusAiCredits(10).build();
        when(userSubscriptionRepository.findFirstActiveByUserId(eq(1001L), any(Instant.class)))
                .thenReturn(Optional.empty());
        when(userSubscriptionRepository.save(any(UserSubscription.class))).thenAnswer(inv -> inv.getArgument(0));

        UserSubscription created = subscriptionService.activateOrExtendSubscription(1001L, proPlan);

        assertThat(created.getStatus()).isEqualTo(SubscriptionStatus.ACTIVE);
        assertThat(created.getAiCreditsRemaining()).isEqualTo(10);
        assertThat(created.getEndDate()).isAfter(Instant.now().plus(29, ChronoUnit.DAYS));
    }

    @Test
    @DisplayName("Gia hạn cùng gói đang còn hạn: cộng dồn durationDays từ endDate cũ và cộng thêm credits")
    void extendSameActivePlanShouldAddDaysAndCredits() {
        SubscriptionPlan proPlan = SubscriptionPlan.builder()
                .id(2L).code("PRO_STUDENT_MONTHLY").durationDays(30).bonusAiCredits(10).build();
        Instant currentEnd = Instant.now().plus(10, ChronoUnit.DAYS);
        UserSubscription existing = UserSubscription.builder()
                .id(701L).userId(1001L).plan(proPlan).status(SubscriptionStatus.ACTIVE)
                .aiCreditsRemaining(4).startDate(Instant.now().minus(20, ChronoUnit.DAYS)).endDate(currentEnd).build();

        when(userSubscriptionRepository.findFirstActiveByUserId(eq(1001L), any(Instant.class)))
                .thenReturn(Optional.of(existing));
        when(userSubscriptionRepository.save(any(UserSubscription.class))).thenAnswer(inv -> inv.getArgument(0));

        UserSubscription extended = subscriptionService.activateOrExtendSubscription(1001L, proPlan);

        assertThat(extended.getId()).isEqualTo(701L);
        assertThat(extended.getAiCreditsRemaining()).isEqualTo(14);
        assertThat(extended.getEndDate()).isEqualTo(currentEnd.plus(30, ChronoUnit.DAYS));
    }

    @Test
    @DisplayName("Đổi sang gói khác khi gói cũ còn hạn: hủy gói cũ (CANCELLED) và bảo toàn credits cũ sang gói mới")
    void switchToDifferentPlanShouldCancelOldAndCarryCredits() {
        SubscriptionPlan oldPlan = SubscriptionPlan.builder()
                .id(2L).code("PRO_STUDENT_MONTHLY").durationDays(30).bonusAiCredits(10).build();
        SubscriptionPlan newPlan = SubscriptionPlan.builder()
                .id(4L).code("PRO_STUDENT_QUARTERLY").durationDays(90).bonusAiCredits(35).build();
        UserSubscription existing = UserSubscription.builder()
                .id(701L).userId(1001L).plan(oldPlan).status(SubscriptionStatus.ACTIVE)
                .aiCreditsRemaining(6).startDate(Instant.now().minus(5, ChronoUnit.DAYS))
                .endDate(Instant.now().plus(25, ChronoUnit.DAYS)).build();

        when(userSubscriptionRepository.findFirstActiveByUserId(eq(1001L), any(Instant.class)))
                .thenReturn(Optional.of(existing));
        when(userSubscriptionRepository.save(any(UserSubscription.class))).thenAnswer(inv -> inv.getArgument(0));

        UserSubscription upgraded = subscriptionService.activateOrExtendSubscription(1001L, newPlan);

        assertThat(existing.getStatus()).isEqualTo(SubscriptionStatus.CANCELLED);
        assertThat(upgraded.getStatus()).isEqualTo(SubscriptionStatus.ACTIVE);
        assertThat(upgraded.getPlan().getCode()).isEqualTo("PRO_STUDENT_QUARTERLY");
        assertThat(upgraded.getAiCreditsRemaining()).isEqualTo(41);
    }

    @Test
    @DisplayName("Trừ AI Credits nguyên tử thành công trả về số dư còn lại chính xác")
    void consumeAiCreditsShouldSucceedWhenEnoughBalance() {
        UserSubscription active = UserSubscription.builder()
                .id(701L).userId(1001L).status(SubscriptionStatus.ACTIVE).aiCreditsRemaining(10).build();
        when(userSubscriptionRepository.findFirstActiveByUserId(eq(1001L), any(Instant.class)))
                .thenReturn(Optional.of(active));
        when(userSubscriptionRepository.consumeAiCreditsAtomically(eq(701L), eq(3), any(Instant.class))).thenReturn(1);
        when(userSubscriptionRepository.remainingCredits(701L)).thenReturn(5);

        ConsumeCreditsResponse res = subscriptionService.consumeAiCredits(
                1001L, new ConsumeCreditsRequest(3, "MOCK_INTERVIEW"));

        assertThat(res.consumedAmount()).isEqualTo(3);
        assertThat(res.remainingCredits()).isEqualTo(5);
    }

    @Test
    @DisplayName("Trừ AI Credits thất bại (409 INSUFFICIENT_AI_CREDITS) khi không đủ số dư hoặc chưa có gói ACTIVE")
    void consumeAiCreditsShouldFailWhenInsufficientOrNoActivePlan() {
        when(userSubscriptionRepository.findFirstActiveByUserId(eq(1002L), any(Instant.class)))
                .thenReturn(Optional.empty());
        assertThatThrownBy(() -> subscriptionService.consumeAiCredits(1002L, new ConsumeCreditsRequest(1, "AI")))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.INSUFFICIENT_AI_CREDITS);

        UserSubscription lowCredits = UserSubscription.builder()
                .id(702L).userId(1003L).status(SubscriptionStatus.ACTIVE).aiCreditsRemaining(1).build();
        when(userSubscriptionRepository.findFirstActiveByUserId(eq(1003L), any(Instant.class)))
                .thenReturn(Optional.of(lowCredits));
        when(userSubscriptionRepository.consumeAiCreditsAtomically(eq(702L), eq(5), any(Instant.class))).thenReturn(0);

        assertThatThrownBy(() -> subscriptionService.consumeAiCredits(1003L, new ConsumeCreditsRequest(5, "AI")))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.INSUFFICIENT_AI_CREDITS);
    }

    @Test
    @DisplayName("expireOutdatedSubscriptions trả về số lượng gói đã chuyển sang EXPIRED")
    void expireOutdatedSubscriptionsShouldDelegateToRepository() {
        when(userSubscriptionRepository.markExpiredSubscriptions(
                eq(SubscriptionStatus.ACTIVE), eq(SubscriptionStatus.EXPIRED), any(Instant.class)))
                .thenReturn(4);

        assertThat(subscriptionService.expireOutdatedSubscriptions()).isEqualTo(4);
    }
}
