package com.timviecnhanh.subscription.common.security;

/**
 * Ba vai trò người dùng chuẩn trong hệ thống Tìm Việc Nhanh (FR-01 / Ma trận RBAC 2.4).
 */
public enum UserRole {
    CANDIDATE,
    RECRUITER,
    ADMIN;

    /**
     * Phân tích chuỗi vai trò từ header {@code X-User-Role} (chấp nhận cả tiền tố {@code ROLE_}).
     * Trả về {@code null} nếu không hợp lệ.
     */
    public static UserRole fromHeader(String rawRole) {
        if (rawRole == null || rawRole.isBlank()) {
            return null;
        }
        String normalized = rawRole.trim().toUpperCase();
        if (normalized.startsWith("ROLE_")) {
            normalized = normalized.substring(5);
        }
        try {
            return UserRole.valueOf(normalized);
        } catch (IllegalArgumentException ex) {
            return null;
        }
    }
}
