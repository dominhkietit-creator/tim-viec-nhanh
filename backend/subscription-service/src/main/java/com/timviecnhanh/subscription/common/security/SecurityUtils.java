package com.timviecnhanh.subscription.common.security;

import com.timviecnhanh.subscription.common.exception.BusinessException;
import com.timviecnhanh.subscription.common.exception.ErrorCode;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

/**
 * Tiện ích lấy thông tin {@link CurrentUser} từ {@link SecurityContextHolder} trong các Controller/Service.
 */
public final class SecurityUtils {

    private SecurityUtils() {
    }

    /**
     * Trả về người dùng đang đăng nhập; ném {@link ErrorCode#UNAUTHORIZED} nếu chưa xác thực.
     */
    public static CurrentUser requireCurrentUser() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !(authentication.getPrincipal() instanceof CurrentUser currentUser)) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED);
        }
        return currentUser;
    }
}
