package com.timviecnhanh.subscription.common;

import com.timviecnhanh.subscription.common.security.CurrentUser;
import com.timviecnhanh.subscription.config.SecurityConfig;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.security.core.Authentication;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = JwtSecurityWebMvcTest.ProtectedController.class, properties = {
        "JWT_SECRET=0123456789abcdef0123456789abcdef",
        "app.security.trust-gateway-headers=false",
        "app.security.internal-token=test-internal-token"
})
@Import({SecurityConfig.class, JwtSecurityWebMvcTest.ProtectedController.class})
class JwtSecurityWebMvcTest {
    private static final SecretKey SIGNING_KEY =
            Keys.hmacShaKeyFor("0123456789abcdef0123456789abcdef".getBytes(StandardCharsets.UTF_8));

    @Autowired
    private MockMvc mockMvc;

    @Test
    void bearerClaimsAreUsedAndForgedHeadersAreIgnored() throws Exception {
        mockMvc.perform(get("/api/subscriptions/probe")
                        .header("Authorization", "Bearer " + token("42", "CANDIDATE"))
                        .header("X-User-Id", "1")
                        .header("X-User-Role", "ADMIN"))
                .andExpect(status().isOk())
                .andExpect(content().string("42:CANDIDATE"));

        mockMvc.perform(get("/api/admin/probe")
                        .header("Authorization", "Bearer " + token("42", "CANDIDATE")))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/subscriptions/probe")
                        .header("X-User-Id", "42")
                        .header("X-User-Role", "CANDIDATE"))
                .andExpect(status().isUnauthorized());
    }

    private static String token(String subject, String role) {
        Instant now = Instant.now();
        return Jwts.builder()
                .subject(subject)
                .claim("role", role)
                .claim("type", "access")
                .issuedAt(Date.from(now.minusSeconds(1)))
                .expiration(Date.from(now.plusSeconds(120)))
                .signWith(SIGNING_KEY)
                .compact();
    }

    @RestController
    static class ProtectedController {
        @GetMapping("/api/subscriptions/probe")
        String subscription(Authentication authentication) {
            CurrentUser user = (CurrentUser) authentication.getPrincipal();
            return user.userId() + ":" + user.role();
        }

        @GetMapping("/api/admin/probe")
        String admin() {
            return "admin";
        }
    }
}
