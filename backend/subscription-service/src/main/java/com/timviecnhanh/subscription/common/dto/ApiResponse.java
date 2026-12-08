package com.timviecnhanh.subscription.common.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;

/**
 * Định dạng phản hồi chuẩn dùng thống nhất cho toàn bộ REST API của service.
 * Mọi response thành công hay lỗi đều đi qua cấu trúc này để Frontend xử lý đồng nhất.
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

    /**
     * Tạo phản hồi thành công kèm dữ liệu.
     */
    public static <T> ApiResponse<T> ok(T data) {
        return ok("Thành công", data);
    }

    /**
     * Tạo phản hồi thành công kèm thông điệp tùy chỉnh và dữ liệu.
     */
    public static <T> ApiResponse<T> ok(String message, T data) {
        return ApiResponse.<T>builder()
                .success(true)
                .code("SUCCESS")
                .message(message)
                .data(data)
                .timestamp(Instant.now())
                .build();
    }

    /**
     * Tạo phản hồi lỗi không kèm dữ liệu chi tiết.
     */
    public static <T> ApiResponse<T> error(String code, String message) {
        return error(code, message, null);
    }

    /**
     * Tạo phản hồi lỗi kèm chi tiết (ví dụ danh sách lỗi validate từng trường).
     */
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
