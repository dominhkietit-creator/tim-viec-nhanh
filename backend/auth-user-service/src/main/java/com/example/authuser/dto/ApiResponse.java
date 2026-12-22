package com.example.authuser.dto;

/** Internal service response shared with the job service's Feign contract. */
public record ApiResponse<T>(boolean success, String code, T data) {
    public static <T> ApiResponse<T> ok(T data) {
        return new ApiResponse<>(true, "SUCCESS", data);
    }
}
