package com.example.authuser.dto;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** PATCH: trường null = không thay đổi; chuỗi rỗng ở phone/avatarUrl = xóa giá trị. */
public record UpdateUserRequest(
        @Size(max = 120, message = "Họ tên tối đa 120 ký tự") String fullName,
        @Pattern(regexp = "^$|^[0-9+()\\-\\s]{8,20}$", message = "Số điện thoại không hợp lệ (8–20 ký tự số)") String phone,
        @Size(max = 500, message = "URL ảnh đại diện tối đa 500 ký tự") String avatarUrl) {
}
