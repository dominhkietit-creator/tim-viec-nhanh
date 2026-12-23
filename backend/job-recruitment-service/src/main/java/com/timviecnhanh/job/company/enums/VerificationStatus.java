package com.timviecnhanh.job.company.enums;

/**
 * Trạng thái xác minh pháp nhân doanh nghiệp (Bảng companies.verification_status).
 * Trạng thái {@code VERIFIED} là chốt chặn bắt buộc cho tính năng Candidate Discovery (FR-06 / UC-04).
 */
public enum VerificationStatus {
    UNVERIFIED,
    PENDING,
    VERIFIED,
    REJECTED,
    NEEDS_ADDITIONAL_DOCUMENTS
}
