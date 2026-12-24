package com.timviecnhanh.subscription.subscription.repository;

import com.timviecnhanh.subscription.subscription.entity.UserSubscription;
import com.timviecnhanh.subscription.subscription.enums.SubscriptionStatus;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

/**
 * Repository truy vấn bảng {@code user_subscriptions}.
 * Sử dụng index {@code idx_sub_active(user_id, status, end_date)} để tra cứu nhanh gói đang hoạt động.
 */
public interface UserSubscriptionRepository extends JpaRepository<UserSubscription, Long> {

    /**
     * Lấy gói đang ở trạng thái ACTIVE và còn hiệu lực (end_date IS NULL hoặc end_date > now) của người dùng.
     */
    @EntityGraph(attributePaths = "plan")
    @Query("""
            SELECT us FROM UserSubscription us
            WHERE us.userId = :userId
              AND us.status = com.timviecnhanh.subscription.subscription.enums.SubscriptionStatus.ACTIVE
              AND us.startDate <= :now
              AND (us.endDate IS NULL OR us.endDate > :now)
            ORDER BY us.endDate DESC, us.id DESC
            """)
    Optional<UserSubscription> findFirstActiveByUserId(@Param("userId") Long userId, @Param("now") Instant now);

    @EntityGraph(attributePaths = "plan")
    Optional<UserSubscription> findFirstByUserIdAndStatusInAndEndDateLessThanEqualOrderByEndDateDescIdDesc(
            Long userId, List<SubscriptionStatus> statuses, Instant now);

    /**
     * Trừ AI Credits nguyên tử ngay ở tầng SQL để chống race condition khi nhiều request gọi đồng thời.
     * Trả về số dòng được cập nhật (1 = trừ thành công, 0 = không đủ credits hoặc không có gói ACTIVE).
     */
    @Modifying
    @Query("""
            UPDATE UserSubscription us
            SET us.aiCreditsRemaining = us.aiCreditsRemaining - :amount
            WHERE us.id = :subscriptionId
              AND us.status = com.timviecnhanh.subscription.subscription.enums.SubscriptionStatus.ACTIVE
              AND us.startDate <= :now
              AND (us.endDate IS NULL OR us.endDate > :now)
              AND :amount > 0
              AND us.aiCreditsRemaining >= :amount
            """)
    int consumeAiCreditsAtomically(@Param("subscriptionId") Long subscriptionId, @Param("amount") int amount,
                                   @Param("now") Instant now);

    @Query("SELECT us.aiCreditsRemaining FROM UserSubscription us WHERE us.id = :subscriptionId")
    int remainingCredits(@Param("subscriptionId") Long subscriptionId);

    /**
     * Chuyển hàng loạt các gói ACTIVE đã quá hạn sang EXPIRED (dùng bởi Scheduler định kỳ).
     */
    @Modifying
    @Query("""
            UPDATE UserSubscription us
            SET us.status = :expiredStatus
            WHERE us.status = :activeStatus
              AND us.endDate IS NOT NULL
              AND us.endDate <= :now
            """)
    int markExpiredSubscriptions(
            @Param("activeStatus") SubscriptionStatus activeStatus,
            @Param("expiredStatus") SubscriptionStatus expiredStatus,
            @Param("now") Instant now);
}
