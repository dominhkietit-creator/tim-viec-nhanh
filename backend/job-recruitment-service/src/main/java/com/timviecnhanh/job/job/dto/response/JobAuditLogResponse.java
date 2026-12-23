package com.timviecnhanh.job.job.dto.response;

import com.timviecnhanh.job.job.entity.JobAuditLog;

import java.time.Instant;

/**
 * Bản ghi lịch sử hoạt động tin tuyển dụng trả ra cho Job Detail Workspace.
 */
public record JobAuditLogResponse(
        Long id,
        Long jobId,
        Long actorUserId,
        String actorRole,
        String action,
        String fromStatus,
        String toStatus,
        String reason,
        Instant createdAt
) {
    public static JobAuditLogResponse from(JobAuditLog log) {
        return new JobAuditLogResponse(
                log.getId(),
                log.getJobId(),
                log.getActorUserId(),
                log.getActorRole(),
                log.getAction(),
                log.getFromStatus(),
                log.getToStatus(),
                log.getReason(),
                log.getCreatedAt());
    }
}
