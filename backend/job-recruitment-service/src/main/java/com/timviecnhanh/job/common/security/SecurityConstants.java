package com.timviecnhanh.job.common.security;

/**
 * Hằng số HTTP Header dùng trong xác thực qua API Gateway và giao tiếp nội bộ giữa các Microservices.
 */
public final class SecurityConstants {

    private SecurityConstants() {
    }

    public static final String HEADER_USER_ID = "X-User-Id";
    public static final String HEADER_USER_ROLE = "X-User-Role";
    public static final String HEADER_INTERNAL_TOKEN = "X-Internal-Token";
    public static final String ROLE_INTERNAL = "ROLE_INTERNAL";
}
