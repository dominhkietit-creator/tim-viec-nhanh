package com.example.authuser.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ResetPasswordRequest(
        @NotBlank(message = "Thiếu token") String token,
        @NotBlank @Size(min = 8, message = "Mật khẩu mới tối thiểu 8 ký tự") String newPassword) {
}
