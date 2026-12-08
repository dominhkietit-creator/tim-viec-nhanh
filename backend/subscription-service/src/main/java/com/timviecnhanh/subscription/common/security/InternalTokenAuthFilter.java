package com.timviecnhanh.subscription.common.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.timviecnhanh.subscription.common.dto.ApiResponse;
import com.timviecnhanh.subscription.common.exception.ErrorCode;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.List;

/**
 * Bộ lọc bảo vệ các endpoint nội bộ {@code /internal/**} dùng cho giao tiếp giữa các Microservices.
 * <p>
 * Bổ sung bảo mật so với tài liệu gốc: yêu cầu header {@code X-Internal-Token} khớp với biến môi trường
 * {@code INTERNAL_API_TOKEN}, sử dụng so sánh thời gian hằng số ({@link MessageDigest#isEqual})
 * để phòng chống tấn công đo thời gian (timing attack).
 */
@Slf4j
@RequiredArgsConstructor
public class InternalTokenAuthFilter extends OncePerRequestFilter {

    private final String expectedToken;
    private final ObjectMapper objectMapper;

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !request.getRequestURI().startsWith("/internal/");
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {

        String providedToken = request.getHeader(SecurityConstants.HEADER_INTERNAL_TOKEN);

        if (!isTokenValid(providedToken)) {
            log.warn("Từ chối truy cập nội bộ trái phép vào {} do thiếu hoặc sai X-Internal-Token",
                    request.getRequestURI());
            SecurityContextHolder.clearContext();
            writeUnauthorizedResponse(response);
            return;
        }

        var authentication = new UsernamePasswordAuthenticationToken(
                "internal-service",
                null,
                List.of(new SimpleGrantedAuthority(SecurityConstants.ROLE_INTERNAL)));
        SecurityContextHolder.getContext().setAuthentication(authentication);

        filterChain.doFilter(request, response);
    }

    private boolean isTokenValid(String providedToken) {
        if (expectedToken == null || expectedToken.isBlank() || providedToken == null || providedToken.isBlank()) {
            return false;
        }
        return MessageDigest.isEqual(
                expectedToken.getBytes(StandardCharsets.UTF_8),
                providedToken.getBytes(StandardCharsets.UTF_8));
    }

    private void writeUnauthorizedResponse(HttpServletResponse response) throws IOException {
        ErrorCode errorCode = ErrorCode.INTERNAL_TOKEN_INVALID;
        response.setStatus(errorCode.getHttpStatus().value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        ApiResponse<Void> body = ApiResponse.error(errorCode.getCode(), errorCode.getDefaultMessage());
        response.getWriter().write(objectMapper.writeValueAsString(body));
    }
}
