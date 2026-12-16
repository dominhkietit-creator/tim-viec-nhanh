package com.example.authuser.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

/** Doc X-User-Id / X-User-Role do API Gateway gan sau khi da verify JWT. */
public class GatewayHeaderFilter extends OncePerRequestFilter {

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        String id = req.getHeader("X-User-Id");
        String role = req.getHeader("X-User-Role");
        if (id != null && role != null) {
            try {
                var auth = new UsernamePasswordAuthenticationToken(
                        Long.valueOf(id), null, List.of(new SimpleGrantedAuthority("ROLE_" + role)));
                SecurityContextHolder.getContext().setAuthentication(auth);
            } catch (NumberFormatException ignored) {
                // header sai dinh dang -> coi nhu chua xac thuc
            }
        }
        chain.doFilter(req, res);
    }
}
