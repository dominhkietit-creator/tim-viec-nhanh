package com.timviecnhanh.job.notification.controller;

import com.timviecnhanh.job.common.dto.ApiResponse;
import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.common.security.CurrentUser;
import com.timviecnhanh.job.common.security.SecurityUtils;
import com.timviecnhanh.job.notification.dto.NotificationResponse;
import com.timviecnhanh.job.notification.enums.NotificationType;
import com.timviecnhanh.job.notification.service.NotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/notifications")
@PreAuthorize("isAuthenticated()")
@RequiredArgsConstructor
public class NotificationController {
    private final NotificationService notificationService;

    @GetMapping("/me")
    public ApiResponse<PageResponse<NotificationResponse>> list(
            @RequestParam(required=false) Boolean read,
            @RequestParam(required=false) NotificationType type,
            @RequestParam(defaultValue="0") int page,
            @RequestParam(defaultValue="20") int size) {
        CurrentUser user=SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(notificationService.list(user.userId(),read,type,page,size));
    }

    @GetMapping("/me/unread-count")
    public ApiResponse<Long> unreadCount() {
        CurrentUser user=SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(notificationService.unreadCount(user.userId()));
    }

    @PatchMapping("/{id}/read")
    public ApiResponse<NotificationResponse> markRead(@PathVariable Long id) {
        CurrentUser user=SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(notificationService.markRead(user.userId(),id));
    }

    @PatchMapping("/me/read-all")
    public ApiResponse<Integer> markAllRead() {
        CurrentUser user=SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(notificationService.markAllRead(user.userId()));
    }
}
