package com.timviecnhanh.job.common.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;

/**
 * Định dạng phản hồi chuẩn đồng bộ với toàn bộ các Microservices trong dự án Tìm Việc Nhanh.
 *
 * @param <T> Kiểu dữ liệu trả về trong trường {@code data}.
 */
@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@JsonInclude(JsonInclude.Include.NON_NULL)
public class ApiResponse<T> {

    private boolean success;
    private String code;
    private String message;
    private T data;
    private Instant timestamp;

    public T data() {
        return data;
    }

    public static <T> ApiResponse<T> ok(T data) {
        return ok("Thành công", data);
    }

    public static <T> ApiResponse<T> ok(String message, T data) {
        return ApiResponse.<T>builder()
                .success(true)
                .code("SUCCESS")
                .message(message)
                .data(data)
                .timestamp(Instant.now())
                .build();
    }

    public static <T> ApiResponse<T> error(String code, String message) {
        return error(code, message, null);
    }

    public static <T> ApiResponse<T> error(String code, String message, T details) {
        return ApiResponse.<T>builder()
                .success(false)
                .code(code)
                .message(message)
                .data(details)
                .timestamp(Instant.now())
                .build();
    }
}
