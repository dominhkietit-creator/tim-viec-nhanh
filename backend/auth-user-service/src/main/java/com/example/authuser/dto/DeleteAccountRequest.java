package com.example.authuser.dto;

import jakarta.validation.constraints.NotBlank;

/** Xác nhận xóa tài khoản bằng mật khẩu. */
public record DeleteAccountRequest(@NotBlank(message = "Vui lòng nhập mật khẩu để xác nhận") String password) {
}
