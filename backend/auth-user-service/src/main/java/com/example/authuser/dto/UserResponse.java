package com.example.authuser.dto;

import com.example.authuser.entity.User;
import com.example.authuser.enums.Role;
import com.example.authuser.enums.UserStatus;

import java.time.LocalDateTime;

public record UserResponse(Long id, String email, String fullName, String phone, String avatarUrl,
                           Role role, UserStatus status, boolean emailVerified, LocalDateTime createdAt) {

    public static UserResponse from(User u) {
        return new UserResponse(u.getId(), u.getEmail(), u.getFullName(), u.getPhone(), u.getAvatarUrl(),
                u.getRole(), u.getStatus(), u.isEmailVerified(), u.getCreatedAt());
    }
}
