package com.example.authuser.dto;

public record AuthResponse(String accessToken, String refreshToken, UserInfo user) {
}
