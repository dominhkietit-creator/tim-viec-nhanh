package com.timviecnhanh.ai.config;

import com.timviecnhanh.ai.api.Contracts.ApiResponse;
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
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import javax.crypto.SecretKey;

@Configuration @EnableMethodSecurity
public class SecurityConfig {
    @Bean SecurityFilterChain chain(HttpSecurity http, ObjectMapper json,
             @Value("${app.security.internal-token}") String token,
             @Value("${JWT_SECRET:}") String jwtSecret,
             @Value("${app.security.trust-gateway-headers:false}") boolean trustGatewayHeaders) throws Exception {
        if (!trustGatewayHeaders && (jwtSecret==null || jwtSecret.isBlank()))
            throw new IllegalStateException("JWT_SECRET là bắt buộc trong môi trường production");
        return http.csrf(c -> c.disable()).httpBasic(c -> c.disable()).formLogin(c -> c.disable())
            .sessionManagement(c -> c.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .exceptionHandling(c -> c.authenticationEntryPoint((q,s,e) -> error(s,json,401))
                                     .accessDeniedHandler((q,s,e) -> error(s,json,403)))
            .authorizeHttpRequests(c -> c
                .requestMatchers("/actuator/health").permitAll()
                .requestMatchers("/internal/**").hasRole("INTERNAL")
                .requestMatchers("/api/admin/**").hasRole("ADMIN")
                
                .requestMatchers("/api/ai/recruiter/**").hasRole("RECRUITER")
                .requestMatchers("/api/ai/**").hasRole("CANDIDATE")
                .anyRequest().denyAll())
            .addFilterBefore(new IdentityFilter(token,json,jwtSecret,trustGatewayHeaders), UsernamePasswordAuthenticationFilter.class).build();
    }
    static void error(HttpServletResponse res, ObjectMapper json, int status) throws IOException {
        res.setStatus(status); res.setContentType("application/json"); res.setCharacterEncoding("UTF-8");
        json.writeValue(res.getWriter(),ApiResponse.error("HTTP_"+status, status==401?"Chưa xác thực":"Không có quyền truy cập"));
    }
    static class IdentityFilter extends OncePerRequestFilter {
        final String token; final ObjectMapper json; final SecretKey key; final boolean trustGatewayHeaders;
        IdentityFilter(String token,ObjectMapper json,String jwtSecret,boolean trustGatewayHeaders) { this.token=token; this.json=json; this.key=jwtSecret==null||jwtSecret.isBlank()?null:Keys.hmacShaKeyFor(jwtSecret.getBytes(StandardCharsets.UTF_8)); this.trustGatewayHeaders=trustGatewayHeaders; }
        @Override protected boolean shouldNotFilterAsyncDispatch() { return false; }
        @Override protected void doFilterInternal(HttpServletRequest req,HttpServletResponse res,FilterChain chain) throws ServletException,IOException {
            String path=req.getRequestURI().substring(req.getContextPath().length());
            if (path.equals("/internal") || path.startsWith("/internal/")) {
                String provided=req.getHeader("X-Internal-Token");
                if (token.isBlank() || provided==null || !MessageDigest.isEqual(token.getBytes(StandardCharsets.UTF_8),provided.getBytes(StandardCharsets.UTF_8))) {
                    error(res,json,401); return;
                }
                authenticate("internal-service","INTERNAL");
            } else {
                if (trustGatewayHeaders) {
                    String id=req.getHeader("X-User-Id"), role=req.getHeader("X-User-Role");
                    try {
                        if (id!=null && Long.parseLong(id)>0 && List.of("CANDIDATE","RECRUITER","ADMIN").contains(role==null?"":role))
                            authenticate(Long.valueOf(id),role);
                    } catch(NumberFormatException ignored) {}
                }
                authenticateFromBearer(req);
            }
            chain.doFilter(req,res);
        }
        void authenticateFromBearer(HttpServletRequest req) {
            String authorization=req.getHeader("Authorization");
            if (authorization==null || !authorization.startsWith("Bearer ") || key==null) return;
            try {
                Claims claims=Jwts.parser().verifyWith(key).build()
                        .parseSignedClaims(authorization.substring(7)).getPayload();
                if (!"access".equals(claims.get("type",String.class))) return;
                Long id=Long.valueOf(claims.getSubject());
                String role=claims.get("role",String.class);
                if (id>0 && List.of("CANDIDATE","RECRUITER","ADMIN").contains(role))
                    authenticate(id,role);
            } catch(JwtException|IllegalArgumentException ignored) {
                SecurityContextHolder.clearContext();
            }
        }
        void authenticate(Object id,String role) {
            SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(id,null,List.of(new SimpleGrantedAuthority("ROLE_"+role))));
        }
    }
}
