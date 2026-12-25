package com.example.authuser.dto;

import com.example.authuser.enums.Role;

public record UserInfo(Long id, String email, String fullName, String avatarUrl, Role role) {
}
