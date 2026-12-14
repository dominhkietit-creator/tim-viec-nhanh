package com.timviecnhanh.job.job.enums;

/**
 * Chỉ báo mức độ thận trọng của tin tuyển dụng (FR-05 — Bảng jobs.risk_level).
 * Lưu ý nghiệp vụ: hệ thống chỉ cảnh báo mức độ thận trọng, KHÔNG kết luận tin là lừa đảo.
 */
public enum RiskLevel {
    LOW,
    NEEDS_VERIFICATION,
    HIGH_CAUTION
}
