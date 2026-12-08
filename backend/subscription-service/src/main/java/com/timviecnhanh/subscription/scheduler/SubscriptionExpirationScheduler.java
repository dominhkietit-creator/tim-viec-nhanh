package com.timviecnhanh.subscription.scheduler;

import com.timviecnhanh.subscription.subscription.service.SubscriptionService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Tác vụ định kỳ tự động chuyển các gói {@code ACTIVE} đã quá {@code end_date} sang {@code EXPIRED}.
 * Chu kỳ cấu hình qua {@code app.subscription.expiration-cron} (mặc định mỗi 15 phút).
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class SubscriptionExpirationScheduler {

    private final SubscriptionService subscriptionService;

    @Scheduled(cron = "${app.subscription.expiration-cron:0 */15 * * * *}")
    public void expireSubscriptionsJob() {
        int expiredCount = subscriptionService.expireOutdatedSubscriptions();
        if (expiredCount > 0) {
            log.info("Scheduler đã chuyển {} gói dịch vụ quá hạn sang trạng thái EXPIRED", expiredCount);
        }
    }
}
