package com.timviecnhanh.subscription.common.exception;

import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;

/**
 * Bảng mã lỗi chuẩn của subscription-service.
 * Mỗi mã lỗi gắn với một HTTP status và thông điệp tiếng Việt mặc định rõ ràng.
 */
@Getter
@RequiredArgsConstructor
public enum ErrorCode {

    // Lỗi xác thực & phân quyền
    UNAUTHORIZED("SUB_401", HttpStatus.UNAUTHORIZED, "Bạn cần đăng nhập để thực hiện thao tác này"),
    FORBIDDEN("SUB_403", HttpStatus.FORBIDDEN, "Bạn không có quyền truy cập tài nguyên này"),
    INTERNAL_TOKEN_INVALID("SUB_401_INTERNAL", HttpStatus.UNAUTHORIZED, "Token xác thực nội bộ không hợp lệ"),

    // Lỗi dữ liệu đầu vào
    VALIDATION_ERROR("SUB_400_VALIDATION", HttpStatus.BAD_REQUEST, "Dữ liệu đầu vào không hợp lệ"),
    INVALID_REQUEST("SUB_400_REQUEST", HttpStatus.BAD_REQUEST, "Yêu cầu không hợp lệ"),

    // Lỗi tài nguyên & xung đột
    RESOURCE_NOT_FOUND("SUB_404", HttpStatus.NOT_FOUND, "Không tìm thấy tài nguyên yêu cầu"),
    PLAN_NOT_FOUND("SUB_404_PLAN", HttpStatus.NOT_FOUND, "Không tìm thấy gói dịch vụ"),
    TRANSACTION_NOT_FOUND("SUB_404_TX", HttpStatus.NOT_FOUND, "Không tìm thấy giao dịch thanh toán"),
    CONFLICT("SUB_409", HttpStatus.CONFLICT, "Dữ liệu bị trùng lặp hoặc xung đột trạng thái"),

    // Lỗi nghiệp vụ gói dịch vụ & thanh toán (FR-09 / UC-05)
    PLAN_INACTIVE("SUB_422_PLAN_INACTIVE", HttpStatus.UNPROCESSABLE_ENTITY, "Gói dịch vụ hiện không còn mở bán"),
    PLAN_ROLE_MISMATCH("SUB_403_PLAN_ROLE", HttpStatus.FORBIDDEN, "Gói dịch vụ không áp dụng cho vai trò tài khoản của bạn"),
    FREE_PLAN_NO_CHECKOUT("SUB_400_FREE_PLAN", HttpStatus.BAD_REQUEST, "Gói miễn phí không cần thanh toán"),
    INVALID_PAYMENT_SIGNATURE("SUB_400_SIGNATURE", HttpStatus.BAD_REQUEST, "Chữ ký xác thực thanh toán không hợp lệ"),
    PAYMENT_AMOUNT_MISMATCH("SUB_400_AMOUNT", HttpStatus.BAD_REQUEST, "Số tiền thanh toán không khớp với đơn hàng"),
    INVALID_STATE_TRANSITION("SUB_409_STATE", HttpStatus.CONFLICT, "Không thể chuyển trạng thái giao dịch không hợp lệ"),
    INSUFFICIENT_AI_CREDITS("SUB_409_CREDITS", HttpStatus.CONFLICT, "Số dư AI Credits không đủ để thực hiện"),

    // Lỗi hệ thống nội bộ
    INTERNAL_SERVER_ERROR("SUB_500", HttpStatus.INTERNAL_SERVER_ERROR, "Lỗi hệ thống nội bộ, vui lòng thử lại sau");

    private final String code;
    private final HttpStatus httpStatus;
    private final String defaultMessage;
}
