package com.timviecnhanh.job.application.entity;

import java.time.Instant;

/**
 * Bản ghi lịch sử xử lý hồ sơ ứng tuyển lưu trong cột JSON {@code applications.status_history}.
 */
public record ApplicationHistoryEntry(
        String action,
        String fromStatus,
        String toStatus,
        String note,
        Long actorUserId,
        Instant occurredAt
) {
}
