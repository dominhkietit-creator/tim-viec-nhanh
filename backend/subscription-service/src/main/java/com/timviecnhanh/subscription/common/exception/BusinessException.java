package com.timviecnhanh.subscription.common.exception;

import lombok.Getter;

/**
 * Ngoại lệ nghiệp vụ có kiểm soát dùng để báo lỗi rõ ràng từ tầng Service.
 * Sẽ được {@link GlobalExceptionHandler} bắt và chuyển thành {@code ApiResponse} chuẩn.
 */
@Getter
public class BusinessException extends RuntimeException {

    private final ErrorCode errorCode;
    private final Object details;

    public BusinessException(ErrorCode errorCode) {
        super(errorCode.getDefaultMessage());
        this.errorCode = errorCode;
        this.details = null;
    }

    public BusinessException(ErrorCode errorCode, String customMessage) {
        super(customMessage);
        this.errorCode = errorCode;
        this.details = null;
    }

    public BusinessException(ErrorCode errorCode, String customMessage, Object details) {
        super(customMessage);
        this.errorCode = errorCode;
        this.details = details;
    }
}
