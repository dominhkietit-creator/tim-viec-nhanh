package com.timviecnhanh.subscription.common.security;

/**
 * Tên các HTTP Header bảo mật dùng trong giao tiếp qua API Gateway và nội bộ giữa các Microservices.
 */
public final class SecurityConstants {

    private SecurityConstants() {
    }

    /** Header chứa users.id do API Gateway gắn sau khi xác thực JWT (Tài liệu 6.3.4). */
    public static final String HEADER_USER_ID = "X-User-Id";

    /** Header chứa vai trò người dùng do API Gateway gắn sau khi xác thực JWT (Tài liệu 6.3.4). */
    public static final String HEADER_USER_ROLE = "X-User-Role";

    /** Header chứa token bí mật cho các lời gọi nội bộ /internal/** giữa các Microservices. */
    public static final String HEADER_INTERNAL_TOKEN = "X-Internal-Token";

    public static final String ROLE_INTERNAL = "ROLE_INTERNAL";
}
