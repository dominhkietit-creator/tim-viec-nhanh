package com.timviecnhanh.subscription.subscription.service.impl;

import com.timviecnhanh.subscription.common.security.UserRole;
import com.timviecnhanh.subscription.plan.entity.SubscriptionPlan;
import com.timviecnhanh.subscription.plan.repository.SubscriptionPlanRepository;
import com.timviecnhanh.subscription.subscription.dto.response.CvAccessDTO;
import com.timviecnhanh.subscription.subscription.dto.response.MySubscriptionResponse;
import com.timviecnhanh.subscription.subscription.dto.response.QuotaDTO;
import com.timviecnhanh.subscription.subscription.entity.UserSubscription;
import com.timviecnhanh.subscription.subscription.enums.SubscriptionStatus;
import com.timviecnhanh.subscription.subscription.repository.UserSubscriptionRepository;
import com.timviecnhanh.subscription.subscription.service.SubscriptionService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Optional;

/**
 * Triển khai nghiệp vụ tra cứu gói đăng ký và hạn mức tính năng động (FR-09 / Mục 6.2).
 * <p>
 * Quy tắc:
 * - Nếu người dùng có bản ghi {@code user_subscriptions} trạng thái {@code ACTIVE} và chưa hết hạn -> dùng cấu hình của gói đó.
 * - Nếu chưa có gói trả phí -> tự động đọc cấu hình gói {@code FREE_CANDIDATE} từ bảng {@code subscription_plans}
 *   (đối với Ứng viên) để không hardcode hạn mức trong mã nguồn.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class SubscriptionServiceImpl implements SubscriptionService {

    public static final String FREE_CANDIDATE_CODE = "FREE_CANDIDATE";

    private final UserSubscriptionRepository userSubscriptionRepository;
    private final SubscriptionPlanRepository planRepository;

    @Override
    @Transactional(readOnly = true)
    public MySubscriptionResponse getMySubscription(Long userId, UserRole role) {
        Optional<UserSubscription> activeSub = userSubscriptionRepository
                .findFirstActiveByUserId(userId, Instant.now());

        if (activeSub.isPresent()) {
            UserSubscription sub = activeSub.get();
            SubscriptionPlan plan = sub.getPlan();
            return MySubscriptionResponse.builder()
                    .subscriptionId(sub.getId())
                    .userId(userId)
                    .planCode(plan.getCode())
                    .planName(plan.getName())
                    .status(sub.getStatus())
                    .fallbackFree(false)
                    .maxMatchResults(plan.getMaxMatchResults())
                    .autoRematchEnabled(plan.getAutoRematchEnabled())
                    .allowPremiumCvTemplates(plan.getAllowPremiumCvTemplates())
                    .monthlyAiInterviews(plan.getMonthlyAiInterviews())
                    .aiCreditsRemaining(sub.getAiCreditsRemaining())
                    .maxCandidateDiscoveryViews(plan.getMaxCandidateDiscoveryViews())
                    .startDate(sub.getStartDate())
                    .endDate(sub.getEndDate())
                    .build();
        }

        // Chưa có gói trả phí còn hạn -> trả quyền lợi Free mặc định theo vai trò
        return buildFallbackFreeResponse(userId, role);
    }

    @Override
    @Transactional(readOnly = true)
    public QuotaDTO getUserQuota(Long userId, UserRole fallbackRole) {
        UserRole effectiveRole = fallbackRole != null ? fallbackRole : UserRole.CANDIDATE;
        MySubscriptionResponse sub = getMySubscription(userId, effectiveRole);

        return QuotaDTO.builder()
                .userId(userId)
                .planCode(sub.planCode())
                .planName(sub.planName())
                .activePaidPlan(!sub.fallbackFree())
                .maxMatchResults(sub.maxMatchResults())
                .autoRematchEnabled(sub.autoRematchEnabled())
                .allowPremiumCvTemplates(sub.allowPremiumCvTemplates())
                .monthlyAiInterviews(sub.monthlyAiInterviews())
                .aiCreditsRemaining(sub.aiCreditsRemaining())
                .maxCandidateDiscoveryViews(sub.maxCandidateDiscoveryViews())
                .endDate(sub.endDate())
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public CvAccessDTO getCvAccess(Long userId) {
        MySubscriptionResponse sub = getMySubscription(userId, UserRole.CANDIDATE);
        return CvAccessDTO.builder()
                .userId(userId)
                .planCode(sub.planCode())
                .allowPremiumCvTemplates(sub.allowPremiumCvTemplates())
                .endDate(sub.endDate())
                .build();
    }

    private MySubscriptionResponse buildFallbackFreeResponse(Long userId, UserRole role) {
        if (role == UserRole.RECRUITER) {
            // Nhà tuyển dụng chưa mua gói B2B -> chưa có lượt Candidate Discovery (UC-04)
            return MySubscriptionResponse.builder()
                    .subscriptionId(null)
                    .userId(userId)
                    .planCode("FREE_RECRUITER")
                    .planName("Tài khoản Doanh nghiệp Miễn phí")
                    .status(SubscriptionStatus.ACTIVE)
                    .fallbackFree(true)
                    .maxMatchResults(0)
                    .autoRematchEnabled(false)
                    .allowPremiumCvTemplates(false)
                    .monthlyAiInterviews(0)
                    .aiCreditsRemaining(0)
                    .maxCandidateDiscoveryViews(0)
                    .startDate(null)
                    .endDate(null)
                    .build();
        }

        // Ứng viên mặc định áp quyền lợi động từ gói FREE_CANDIDATE trong CSDL
        Optional<SubscriptionPlan> freePlanOpt = planRepository.findByCode(FREE_CANDIDATE_CODE);
        if (freePlanOpt.isPresent()) {
            SubscriptionPlan freePlan = freePlanOpt.get();
            return MySubscriptionResponse.builder()
                    .subscriptionId(null)
                    .userId(userId)
                    .planCode(freePlan.getCode())
                    .planName(freePlan.getName())
                    .status(SubscriptionStatus.ACTIVE)
                    .fallbackFree(true)
                    .maxMatchResults(freePlan.getMaxMatchResults())
                    .autoRematchEnabled(freePlan.getAutoRematchEnabled())
                    .allowPremiumCvTemplates(freePlan.getAllowPremiumCvTemplates())
                    .monthlyAiInterviews(freePlan.getMonthlyAiInterviews())
                    .aiCreditsRemaining(0)
                    .maxCandidateDiscoveryViews(freePlan.getMaxCandidateDiscoveryViews())
                    .startDate(null)
                    .endDate(null)
                    .build();
        }

        // Phương án an toàn nếu dữ liệu seed FREE_CANDIDATE bị thiếu
        log.warn("Không tìm thấy gói seed {} trong CSDL, áp hạn mức an toàn tối thiểu cho userId={}",
                FREE_CANDIDATE_CODE, userId);
        return MySubscriptionResponse.builder()
                .subscriptionId(null)
                .userId(userId)
                .planCode(FREE_CANDIDATE_CODE)
                .planName("Miễn phí (Sinh viên)")
                .status(SubscriptionStatus.ACTIVE)
                .fallbackFree(true)
                .maxMatchResults(5)
                .autoRematchEnabled(false)
                .allowPremiumCvTemplates(false)
                .monthlyAiInterviews(2)
                .aiCreditsRemaining(0)
                .maxCandidateDiscoveryViews(0)
                .startDate(null)
                .endDate(null)
                .build();
    }
}
