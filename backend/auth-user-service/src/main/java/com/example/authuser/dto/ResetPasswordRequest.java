package com.example.authuser.dto;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record ResetPasswordRequest(
        @NotBlank @Email @Size(max = 150) String email,
        @NotBlank @Pattern(regexp = "[0-9]{6}", message = "Mã OTP phải có 6 chữ số") String otp,
        @NotBlank @Size(min = 8, max = 72) String newPassword) {}
