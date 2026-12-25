package com.timviecnhanh.subscription.subscription.service.impl;

import com.timviecnhanh.subscription.common.exception.BusinessException;
import com.timviecnhanh.subscription.common.exception.ErrorCode;
import com.timviecnhanh.subscription.common.security.UserRole;
import com.timviecnhanh.subscription.plan.entity.SubscriptionPlan;
import com.timviecnhanh.subscription.plan.repository.SubscriptionPlanRepository;
import com.timviecnhanh.subscription.subscription.dto.request.ConsumeCreditsRequest;
import com.timviecnhanh.subscription.subscription.dto.response.ConsumeCreditsResponse;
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
import java.time.temporal.ChronoUnit;
import java.util.Objects;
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
                    .maxActiveJobs(plan.getMaxActiveJobs())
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
        boolean subscriptionExpired = sub.fallbackFree()
                && userSubscriptionRepository
                        .findFirstByUserIdAndStatusInAndEndDateLessThanEqualOrderByEndDateDescIdDesc(
                                userId, java.util.List.of(SubscriptionStatus.ACTIVE, SubscriptionStatus.EXPIRED),
                                Instant.now())
                        .isPresent();

        return QuotaDTO.builder()
                .userId(userId)
                .planCode(sub.planCode())
                .planName(sub.planName())
                .activePaidPlan(!sub.fallbackFree())
                .subscriptionExpired(subscriptionExpired)
                .maxMatchResults(sub.maxMatchResults())
                .autoRematchEnabled(sub.autoRematchEnabled())
                .allowPremiumCvTemplates(sub.allowPremiumCvTemplates())
                .monthlyAiInterviews(sub.monthlyAiInterviews())
                .aiCreditsRemaining(sub.aiCreditsRemaining())
                .maxCandidateDiscoveryViews(sub.maxCandidateDiscoveryViews())
                .maxActiveJobs(sub.maxActiveJobs())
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

    /**
     * Kích hoạt mới, gia hạn hoặc chuyển đổi gói dịch vụ sau khi Webhook xác minh thanh toán thành công (UC-05).
     * <ul>
     *     <li>Đang có cùng gói còn hạn: cộng dồn {@code durationDays} từ {@code endDate} hiện tại + cộng {@code bonusAiCredits}.</li>
     *     <li>Đang có gói khác còn hạn: chuyển gói cũ sang {@code CANCELLED}, kích hoạt gói mới ngay, bảo toàn credits cũ + cộng credits mới.</li>
     *     <li>Chưa có gói ACTIVE: tạo bản ghi {@code ACTIVE} mới.</li>
     * </ul>
     */
    @Override
    @Transactional
    public UserSubscription activateOrExtendSubscription(Long userId, SubscriptionPlan newPlan) {
        Instant now = Instant.now();
        int bonusCredits = newPlan.getBonusAiCredits() != null ? newPlan.getBonusAiCredits() : 0;
        int durationDays = newPlan.getDurationDays() != null ? newPlan.getDurationDays() : 30;

        Optional<UserSubscription> existingOpt = userSubscriptionRepository.findFirstActiveByUserId(userId, now);
        if (existingOpt.isPresent()) {
            UserSubscription existing = existingOpt.get();
            if (Objects.equals(existing.getPlan().getId(), newPlan.getId())) {
                // Gia hạn cùng gói -> cộng dồn thời gian sử dụng từ mốc endDate hiện tại
                Instant baseEndDate = (existing.getEndDate() != null && existing.getEndDate().isAfter(now))
                        ? existing.getEndDate()
                        : now;
                existing.setEndDate(baseEndDate.plus(durationDays, ChronoUnit.DAYS));
                existing.setAiCreditsRemaining(existing.getAiCreditsRemaining() + bonusCredits);
                log.info("Gia hạn gói {} cho userId={} đến {}", newPlan.getCode(), userId, existing.getEndDate());
                return userSubscriptionRepository.save(existing);
            }

            // Đổi sang gói khác -> hủy gói cũ để đảm bảo mỗi user chỉ có 1 gói ACTIVE tại một thời điểm
            int carriedCredits = existing.getAiCreditsRemaining() != null ? existing.getAiCreditsRemaining() : 0;
            existing.setStatus(SubscriptionStatus.CANCELLED);
            userSubscriptionRepository.save(existing);

            UserSubscription upgraded = UserSubscription.builder()
                    .userId(userId)
                    .plan(newPlan)
                    .status(SubscriptionStatus.ACTIVE)
                    .aiCreditsRemaining(carriedCredits + bonusCredits)
                    .startDate(now)
                    .endDate(now.plus(durationDays, ChronoUnit.DAYS))
                    .build();
            log.info("Chuyển đổi gói sang {} cho userId={} (bảo toàn {} credits cũ)",
                    newPlan.getCode(), userId, carriedCredits);
            return userSubscriptionRepository.save(upgraded);
        }

        // Kích hoạt mới
        UserSubscription created = UserSubscription.builder()
                .userId(userId)
                .plan(newPlan)
                .status(SubscriptionStatus.ACTIVE)
                .aiCreditsRemaining(bonusCredits)
                .startDate(now)
                .endDate(now.plus(durationDays, ChronoUnit.DAYS))
                .build();
        log.info("Kích hoạt gói mới {} cho userId={} đến {}", newPlan.getCode(), userId, created.getEndDate());
        return userSubscriptionRepository.save(created);
    }

    /**
     * Trừ AI Credits bằng câu lệnh UPDATE nguyên tử kèm điều kiện {@code ai_credits_remaining >= amount}
     * để chống race condition khi ứng viên mở nhiều phiên AI đồng thời.
     */
    @Override
    @Transactional
    public ConsumeCreditsResponse consumeAiCredits(Long userId, ConsumeCreditsRequest request) {
        UserSubscription activeSub = userSubscriptionRepository
                .findFirstActiveByUserId(userId, Instant.now())
                .orElseThrow(() -> new BusinessException(
                        ErrorCode.INSUFFICIENT_AI_CREDITS,
                        "Người dùng hiện không có gói trả phí hoặc không đủ AI Credits"));

        int updated = userSubscriptionRepository.consumeAiCreditsAtomically(activeSub.getId(), request.amount(), Instant.now());
        if (updated == 0) {
            throw new BusinessException(ErrorCode.INSUFFICIENT_AI_CREDITS);
        }

        // Bulk updates bypass the managed entity. Read the balance while this transaction owns the row lock.
        int remaining = userSubscriptionRepository.remainingCredits(activeSub.getId());
        log.info("Đã trừ {} AI Credits cho userId={} (lý do: {}), còn lại {}",
                request.amount(), userId, request.reason(), remaining);

        return ConsumeCreditsResponse.builder()
                .userId(userId)
                .consumedAmount(request.amount())
                .remainingCredits(remaining)
                .build();
    }

    @Override
    @Transactional
    public int expireOutdatedSubscriptions() {
        return userSubscriptionRepository.markExpiredSubscriptions(
                SubscriptionStatus.ACTIVE,
                SubscriptionStatus.EXPIRED,
                Instant.now());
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
                    .maxActiveJobs(3)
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
                    .maxActiveJobs(freePlan.getMaxActiveJobs())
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
                .maxActiveJobs(0)
                .startDate(null)
                .endDate(null)
                .build();
    }
}
