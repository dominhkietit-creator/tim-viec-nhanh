package com.timviecnhanh.subscription.config;

import com.timviecnhanh.subscription.plan.entity.SubscriptionPlan;
import com.timviecnhanh.subscription.plan.repository.SubscriptionPlanRepository;
import com.timviecnhanh.subscription.subscription.entity.UserSubscription;
import com.timviecnhanh.subscription.subscription.enums.SubscriptionStatus;
import com.timviecnhanh.subscription.subscription.repository.UserSubscriptionRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;

/**
 * Khởi tạo dữ liệu mẫu phát triển (chỉ chạy ở profile {@code dev} khi bảng {@code user_subscriptions} đang trống)
 * khớp với các tài khoản demo trên Frontend ({@code 503 - Ứng viên Pro}, {@code 2005 - Nhà tuyển dụng đã xác minh}).
 * Tuyệt đối không chạy ở profile {@code test} hoặc {@code prod}.
 */
@Slf4j
@Component
@Profile("dev")
@RequiredArgsConstructor
public class DevSubscriptionSeedRunner implements ApplicationRunner {

    private final UserSubscriptionRepository userSubscriptionRepository;
    private final SubscriptionPlanRepository subscriptionPlanRepository;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (userSubscriptionRepository.count() > 0) {
            return;
        }

        SubscriptionPlan proStudent = subscriptionPlanRepository.findByCode("PRO_STUDENT_MONTHLY").orElse(null);
        SubscriptionPlan recruiterBasic = subscriptionPlanRepository.findByCode("RECRUITER_BASIC").orElse(null);
        if (proStudent == null || recruiterBasic == null) {
            log.warn("[dev-seed] Bỏ qua seed gói mẫu vì chưa thấy PRO_STUDENT_MONTHLY hoặc RECRUITER_BASIC");
            return;
        }

        Instant now = Instant.now();
        Instant thirtyDaysLater = now.plus(30, ChronoUnit.DAYS);

        UserSubscription candidatePro = UserSubscription.builder()
                .userId(503L)
                .plan(proStudent)
                .status(SubscriptionStatus.ACTIVE)
                .aiCreditsRemaining(proStudent.getBonusAiCredits())
                .startDate(now)
                .endDate(thirtyDaysLater)
                .build();

        UserSubscription recruiterVerifiedSub = UserSubscription.builder()
                .userId(2005L)
                .plan(recruiterBasic)
                .status(SubscriptionStatus.ACTIVE)
                .aiCreditsRemaining(0)
                .startDate(now)
                .endDate(thirtyDaysLater)
                .build();

        userSubscriptionRepository.saveAll(List.of(candidatePro, recruiterVerifiedSub));
        log.info("[dev-seed] Đã khởi tạo 2 gói đăng ký mẫu cho tài khoản demo userId=503 (PRO) và userId=2005 (RECRUITER_BASIC)");
    }
}
