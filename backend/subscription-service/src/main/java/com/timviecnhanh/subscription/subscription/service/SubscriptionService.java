package com.timviecnhanh.subscription.subscription.service;

import com.timviecnhanh.subscription.common.security.UserRole;
import com.timviecnhanh.subscription.plan.entity.SubscriptionPlan;
import com.timviecnhanh.subscription.subscription.dto.request.ConsumeCreditsRequest;
import com.timviecnhanh.subscription.subscription.dto.response.ConsumeCreditsResponse;
import com.timviecnhanh.subscription.subscription.dto.response.CvAccessDTO;
import com.timviecnhanh.subscription.subscription.dto.response.MySubscriptionResponse;
import com.timviecnhanh.subscription.subscription.dto.response.QuotaDTO;
import com.timviecnhanh.subscription.subscription.entity.UserSubscription;

/**
 * Giao diện nghiệp vụ tra cứu gói hiện tại, hạn mức tính năng, trừ AI Credits và kích hoạt gói sau thanh toán.
 */
public interface SubscriptionService {

    /**
     * Lấy thông tin gói dịch vụ đang có hiệu lực của người dùng hiện tại;
     * nếu chưa mua gói thì tự động áp quyền lợi mặc định theo vai trò (FR-09).
     */
    MySubscriptionResponse getMySubscription(Long userId, UserRole role);

    /**
     * Tra cứu hạn mức tính năng tổng hợp cho các microservice nội bộ ({@code ai-service}, {@code job-recruitment-service}).
     */
    QuotaDTO getUserQuota(Long userId, UserRole fallbackRole);

    /**
     * Tra cứu quyền sử dụng mẫu CV cao cấp cho {@code cv-service}.
     */
    CvAccessDTO getCvAccess(Long userId);

    /**
     * Kích hoạt mới hoặc gia hạn gói dịch vụ cho người dùng sau khi Webhook xác nhận thanh toán hợp lệ (UC-05).
     */
    UserSubscription activateOrExtendSubscription(Long userId, SubscriptionPlan newPlan);

    /**
     * Trừ AI Credits nguyên tử ở tầng SQL chống race condition khi {@code ai-service} gọi đồng thời.
     */
    ConsumeCreditsResponse consumeAiCredits(Long userId, ConsumeCreditsRequest request);

    /**
     * Đánh dấu các gói {@code ACTIVE} đã quá {@code end_date} sang {@code EXPIRED}; trả về số bản ghi đã cập nhật.
     */
    int expireOutdatedSubscriptions();
}
