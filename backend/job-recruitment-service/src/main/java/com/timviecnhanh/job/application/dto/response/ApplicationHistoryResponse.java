package com.timviecnhanh.job.application.dto.response;

import com.timviecnhanh.job.application.entity.ApplicationHistory;

import java.time.Instant;

public record ApplicationHistoryResponse(
        Long id,
        String action,
        String fromStatus,
        String toStatus,
        String fromStage,
        String toStage,
        Long actorUserId,
        String actorRole,
        String reason,
        String resourceType,
        Long resourceId,
        Instant occurredAt
) {
    public static ApplicationHistoryResponse from(ApplicationHistory history) {
        return new ApplicationHistoryResponse(
                history.getId(),
                history.getAction(),
                history.getFromStatus(),
                history.getToStatus(),
                history.getFromStage(),
                history.getToStage(),
                history.getActorUserId(),
                history.getActorRole(),
                history.getReason(),
                history.getResourceType(),
                history.getResourceId(),
                history.getOccurredAt());
    }
}
