package com.timviecnhanh.job.notification.dto;

import com.timviecnhanh.job.notification.entity.InAppNotification;
import com.timviecnhanh.job.notification.enums.NotificationType;

import java.time.Instant;

public record NotificationResponse(
        Long id,
        NotificationType type,
        String title,
        String message,
        String resourceType,
        Long resourceId,
        Instant createdAt,
        Instant readAt
) {
    public static NotificationResponse from(InAppNotification notification) {
        return new NotificationResponse(notification.getId(),notification.getType(),
                notification.getTitle(),notification.getMessage(),
                notification.getResourceType(),notification.getResourceId(),
                notification.getCreatedAt(),notification.getReadAt());
    }
}
