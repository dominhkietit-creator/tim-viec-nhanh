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
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import javax.crypto.SecretKey;

/** Validates Bearer access JWTs directly; identity-header trust is test-only. */
@Slf4j
public class GatewayHeaderAuthFilter extends OncePerRequestFilter {
    private final SecretKey key;
    private final boolean trustGatewayHeaders;

    public GatewayHeaderAuthFilter(String jwtSecret, boolean trustGatewayHeaders) {
        this.key = jwtSecret == null || jwtSecret.isBlank()
                ? null
                : Keys.hmacShaKeyFor(jwtSecret.getBytes(StandardCharsets.UTF_8));
        this.trustGatewayHeaders = trustGatewayHeaders;
    }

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

        SecurityContextHolder.clearContext();
        String authorization = request.getHeader("Authorization");
        if (authorization == null || !authorization.startsWith("Bearer ")) {
            if (trustGatewayHeaders) {
                String rawUserId = request.getHeader(SecurityConstants.HEADER_USER_ID);
                String rawRole = request.getHeader(SecurityConstants.HEADER_USER_ROLE);
                Long userId = parsePositiveLong(rawUserId);
                UserRole role = rawRole == null ? null : UserRole.fromHeader(rawRole);
                if (userId != null && role != null) {
                    var authentication = new UsernamePasswordAuthenticationToken(
                            new CurrentUser(userId, role), null,
                            List.of(new SimpleGrantedAuthority("ROLE_" + role.name())));
                    SecurityContextHolder.getContext().setAuthentication(authentication);
                }
            }
            filterChain.doFilter(request, response);
            return;
        }
        if (key == null) {
            filterChain.doFilter(request, response);
            return;
        }
        try {
            Claims claims = Jwts.parser().verifyWith(key).build()
                    .parseSignedClaims(authorization.substring(7)).getPayload();
            if (!"access".equals(claims.get("type", String.class))) {
                filterChain.doFilter(request, response);
                return;
            }
            Long userId = Long.valueOf(claims.getSubject());
            if (userId <= 0) throw new JwtException("invalid subject");
            UserRole role = UserRole.fromHeader(claims.get("role", String.class));
            if (role == null) throw new JwtException("invalid role");
            CurrentUser currentUser = new CurrentUser(userId, role);
            var authority = new SimpleGrantedAuthority("ROLE_" + role.name());
            var authentication = new UsernamePasswordAuthenticationToken(
                    currentUser, null, List.of(authority));
            SecurityContextHolder.getContext().setAuthentication(authentication);
        } catch (JwtException | IllegalArgumentException ex) {
            SecurityContextHolder.clearContext();
        }

        filterChain.doFilter(request, response);
    }

    private Long parsePositiveLong(String value) {
        if (value == null || value.isBlank()) return null;
        try {
            long parsed = Long.parseLong(value.trim());
            return parsed > 0 ? parsed : null;
        } catch (NumberFormatException ex) {
            return null;
        }
    }
}
