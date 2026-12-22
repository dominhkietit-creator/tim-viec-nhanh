package com.timviecnhanh.cv.config;

import com.timviecnhanh.cv.api.Contracts.ApiResponse;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.*;
import jakarta.servlet.http.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.*;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.*;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.filter.OncePerRequestFilter;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.List;

@Configuration @EnableMethodSecurity
public class SecurityConfig {
    @Bean SecurityFilterChain chain(HttpSecurity http, ObjectMapper json,
             @Value("${app.security.internal-token}") String token) throws Exception {
        return http.csrf(c -> c.disable()).httpBasic(c -> c.disable()).formLogin(c -> c.disable())
            .sessionManagement(c -> c.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .exceptionHandling(c -> c.authenticationEntryPoint((q,s,e) -> error(s,json,401))
                                     .accessDeniedHandler((q,s,e) -> error(s,json,403)))
            .authorizeHttpRequests(c -> c
                .requestMatchers("/actuator/health").permitAll()
                .requestMatchers("/internal/**").hasRole("INTERNAL")
                .requestMatchers("/api/admin/**").hasRole("ADMIN")
                .requestMatchers(org.springframework.http.HttpMethod.GET,"/api/cv-templates").permitAll()
                .requestMatchers("/api/cvs/**", "/api/cvs").hasRole("CANDIDATE")
                .anyRequest().denyAll())
            .addFilterBefore(new IdentityFilter(token,json), UsernamePasswordAuthenticationFilter.class).build();
    }
    static void error(HttpServletResponse res, ObjectMapper json, int status) throws IOException {
        res.setStatus(status); res.setContentType("application/json"); res.setCharacterEncoding("UTF-8");
        json.writeValue(res.getWriter(),ApiResponse.error("HTTP_"+status, status==401?"Chưa xác thực":"Không có quyền truy cập"));
    }
    static class IdentityFilter extends OncePerRequestFilter {
        final String token; final ObjectMapper json;
        IdentityFilter(String token,ObjectMapper json) { this.token=token; this.json=json; }
        @Override protected void doFilterInternal(HttpServletRequest req,HttpServletResponse res,FilterChain chain) throws ServletException,IOException {
            String path=req.getRequestURI().substring(req.getContextPath().length());
            if (path.equals("/internal") || path.startsWith("/internal/")) {
                String provided=req.getHeader("X-Internal-Token");
                if (token.isBlank() || provided==null || !MessageDigest.isEqual(token.getBytes(StandardCharsets.UTF_8),provided.getBytes(StandardCharsets.UTF_8))) {
                    error(res,json,401); return;
                }
                authenticate("internal-service","INTERNAL");
            } else {
                String id=req.getHeader("X-User-Id"), role=req.getHeader("X-User-Role");
                try {
                    if (id!=null && Long.parseLong(id)>0 && List.of("CANDIDATE","RECRUITER","ADMIN").contains(role==null?"":role))
                        authenticate(Long.valueOf(id),role);
                } catch(NumberFormatException ignored) { /* invalid identity stays unauthenticated */ }
            }
            chain.doFilter(req,res);
        }
        void authenticate(Object id,String role) {
            SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(id,null,List.of(new SimpleGrantedAuthority("ROLE_"+role))));
        }
    }
}
