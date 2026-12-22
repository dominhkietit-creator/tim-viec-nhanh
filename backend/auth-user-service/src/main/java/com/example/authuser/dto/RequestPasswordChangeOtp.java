package com.example.authuser.dto;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RequestPasswordChangeOtp(@NotBlank @Size(max = 256) String currentPassword) {}
