package com.timviecnhanh.job.common.security;

/**
 * Thông tin người dùng hiện tại trích xuất từ header nội bộ do API Gateway truyền xuống.
 *
 * @param userId Mã định danh người dùng ({@code users.id} từ auth-user-service).
 * @param role   Vai trò phân quyền ({@code CANDIDATE}, {@code RECRUITER}, {@code ADMIN}).
 */
public record CurrentUser(Long userId, UserRole role) {

    public boolean isAdmin() {
        return role == UserRole.ADMIN;
    }

    public boolean isRecruiter() {
        return role == UserRole.RECRUITER;
    }

    public boolean isCandidate() {
        return role == UserRole.CANDIDATE;
    }
}
