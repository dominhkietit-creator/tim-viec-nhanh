package com.timviecnhanh.subscription.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.timviecnhanh.subscription.common.dto.ApiResponse;
import com.timviecnhanh.subscription.common.exception.ErrorCode;
import com.timviecnhanh.subscription.common.security.GatewayHeaderAuthFilter;
import com.timviecnhanh.subscription.common.security.InternalTokenAuthFilter;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

/**
 * Cấu hình Spring Security cho subscription-service.
 * <p>
 * - Không lưu session (STATELESS) vì xác thực đi qua API Gateway (Tài liệu 6.3.4).
 * - Tách riêng luồng xác thực người dùng ({@link GatewayHeaderAuthFilter}) và
 *   luồng giao tiếp nội bộ giữa các microservice ({@link InternalTokenAuthFilter}).
 */
@Configuration
@EnableWebSecurity
@EnableMethodSecurity
@RequiredArgsConstructor
public class SecurityConfig {

    private final ObjectMapper objectMapper;

    @Value("${app.security.internal-token}")
    private String internalToken;

    @Value("${JWT_SECRET:}")
    private String jwtSecret;

    @Value("${app.security.trust-gateway-headers:false}")
    private boolean trustGatewayHeaders;

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        if (!trustGatewayHeaders && (jwtSecret == null || jwtSecret.isBlank())) {
            throw new IllegalStateException("JWT_SECRET là bắt buộc trong môi trường production");
        }
        GatewayHeaderAuthFilter gatewayHeaderAuthFilter =
                new GatewayHeaderAuthFilter(jwtSecret, trustGatewayHeaders);
        InternalTokenAuthFilter internalTokenAuthFilter = new InternalTokenAuthFilter(internalToken, objectMapper);

        return http
                .csrf(AbstractHttpConfigurer::disable)
                .httpBasic(AbstractHttpConfigurer::disable)
                .formLogin(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint((req, res, authEx) ->
                                writeErrorResponse(res, ErrorCode.UNAUTHORIZED))
                        .accessDeniedHandler((req, res, deniedEx) ->
                                writeErrorResponse(res, ErrorCode.FORBIDDEN))
                )
                .authorizeHttpRequests(auth -> auth
                        // Endpoint công khai theo Tài liệu 6.1 & Health Check / Swagger
                        .requestMatchers(HttpMethod.GET, "/api/plans", "/api/plans/**").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/payments/webhook").permitAll()
                        .requestMatchers("/actuator/health", "/actuator/health/**").permitAll()
                        .requestMatchers("/v3/api-docs/**", "/swagger-ui/**", "/swagger-ui.html").permitAll()

                        // Endpoint nội bộ chỉ cho các microservice có X-Internal-Token hợp lệ
                        .requestMatchers("/internal/**").hasRole("INTERNAL")

                        // Endpoint quản trị gói dịch vụ chỉ dành cho ADMIN (RBAC A4)
                        .requestMatchers("/api/admin/**").hasRole("ADMIN")

                        // Mọi endpoint /api/** còn lại bắt buộc đã đăng nhập
                        .anyRequest().authenticated()
                )
                .addFilterBefore(internalTokenAuthFilter, UsernamePasswordAuthenticationFilter.class)
                .addFilterBefore(gatewayHeaderAuthFilter, UsernamePasswordAuthenticationFilter.class)
                .build();
    }

    private void writeErrorResponse(HttpServletResponse response, ErrorCode errorCode) throws IOException {
        response.setStatus(errorCode.getHttpStatus().value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        ApiResponse<Void> body = ApiResponse.error(errorCode.getCode(), errorCode.getDefaultMessage());
        response.getWriter().write(objectMapper.writeValueAsString(body));
    }
}
