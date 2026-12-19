package com.example.authuser.dto;

import jakarta.validation.constraints.NotBlank;

public record VerifyEmailRequest(@NotBlank(message = "Thiếu token") String token) {
}
