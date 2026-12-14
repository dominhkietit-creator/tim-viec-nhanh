package com.timviecnhanh.subscription.subscription.dto.response;

import lombok.Builder;

import java.time.Instant;

/**
 * Hợp đồng DTO nội bộ cho endpoint {@code GET /internal/subs/{userId}/cv-access} (Tài liệu Mục 6.2 — STT 6).
 * Dùng bởi {@code cv-service} để kiểm tra quyền sử dụng mẫu CV cao cấp ({@code is_premium = TRUE}).
 */
@Builder
public record CvAccessDTO(
        Long userId,
        String planCode,
        Boolean allowPremiumCvTemplates,
        Instant endDate
) {
}
