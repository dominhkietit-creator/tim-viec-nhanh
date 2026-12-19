package com.example.authuser.dto;

import com.example.authuser.enums.UserStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record UpdateUserStatusRequest(
        @NotNull(message = "Vui lòng chọn trạng thái") UserStatus status,
        @Size(max = 255) String reason) {
}
