package com.timviecnhanh.job.notification.service;

import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.notification.dto.NotificationResponse;
import com.timviecnhanh.job.notification.enums.NotificationType;

public interface NotificationService {
    PageResponse<NotificationResponse> list(Long recipientUserId,Boolean read,NotificationType type,int page,int size);
    long unreadCount(Long recipientUserId);
    NotificationResponse markRead(Long recipientUserId,Long notificationId);
    int markAllRead(Long recipientUserId);
    void create(Long recipientUserId,NotificationType type,String title,String message,
                String resourceType,Long resourceId,String eventKey);
}
