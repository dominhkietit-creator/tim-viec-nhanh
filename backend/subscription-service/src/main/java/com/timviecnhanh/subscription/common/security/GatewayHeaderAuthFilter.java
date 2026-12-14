package com.timviecnhanh.subscription.common.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

/**
 * Bộ lọc xác thực theo mô hình Gateway-Offloaded Authentication (Tài liệu 6.3.4).
 * <p>
 * API Gateway là nơi duy nhất kiểm tra chữ ký và hạn JWT, sau đó chuyển tiếp {@code X-User-Id}
 * và {@code X-User-Role} xuống các service nội bộ. Service chỉ được truy cập qua mạng nội bộ
 * phía sau API Gateway để tránh giả mạo header.
 */
@Slf4j
public class GatewayHeaderAuthFilter extends OncePerRequestFilter {

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        // Endpoint /internal/** sử dụng InternalTokenAuthFilter riêng
        return request.getRequestURI().startsWith("/internal/");
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {

        String rawUserId = request.getHeader(SecurityConstants.HEADER_USER_ID);
        String rawRole = request.getHeader(SecurityConstants.HEADER_USER_ROLE);

        if (rawUserId != null && !rawUserId.isBlank() && rawRole != null && !rawRole.isBlank()) {
            Long userId = parsePositiveLong(rawUserId);
            UserRole role = UserRole.fromHeader(rawRole);

            if (userId != null && role != null) {
                CurrentUser currentUser = new CurrentUser(userId, role);
                var authority = new SimpleGrantedAuthority("ROLE_" + role.name());
                var authentication = new UsernamePasswordAuthenticationToken(
                        currentUser, null, List.of(authority));
                SecurityContextHolder.getContext().setAuthentication(authentication);
            } else {
                // Header sai định dạng -> xóa context để SecurityFilterChain chặn 401 ở các API yêu cầu đăng nhập
                log.warn("Header X-User-Id hoặc X-User-Role không hợp lệ trên đường dẫn {}", request.getRequestURI());
                SecurityContextHolder.clearContext();
            }
        }

        filterChain.doFilter(request, response);
    }

    private Long parsePositiveLong(String value) {
        try {
            long parsed = Long.parseLong(value.trim());
            return parsed > 0 ? parsed : null;
        } catch (NumberFormatException ex) {
            return null;
        }
    }
}
