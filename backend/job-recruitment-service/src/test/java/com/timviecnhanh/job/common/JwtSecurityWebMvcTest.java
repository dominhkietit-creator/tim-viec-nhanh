package com.timviecnhanh.job.common;

import com.timviecnhanh.job.common.security.CurrentUser;
import com.timviecnhanh.job.config.SecurityConfig;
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
    void validBearerIsAuthoritativeAndRoleBoundariesAreEnforced() throws Exception {
        String recruiter = token("71", "RECRUITER", "access", SIGNING_KEY, Instant.now().plusSeconds(120));

        mockMvc.perform(get("/api/recruiter/probe")
                        .header("Authorization", "Bearer " + recruiter)
                        .header("X-User-Id", "1")
                        .header("X-User-Role", "ADMIN"))
                .andExpect(status().isOk())
                .andExpect(content().string("71:RECRUITER"));

        mockMvc.perform(get("/api/admin/probe").header("Authorization", "Bearer " + recruiter))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/recruiter/probe")
                        .header("Authorization", "Bearer "
                                + token("72", "CANDIDATE", "access", SIGNING_KEY, Instant.now().plusSeconds(120))))
                .andExpect(status().isForbidden());
    }

    @Test
    void missingOrInvalidAccessTokensAreUnauthorizedEvenWithForgedIdentityHeaders() throws Exception {
        String wrongSignature = token("71", "RECRUITER", "access",
                Keys.hmacShaKeyFor("abcdef0123456789abcdef0123456789".getBytes(StandardCharsets.UTF_8)),
                Instant.now().plusSeconds(120));
        String expired = token("71", "RECRUITER", "access", SIGNING_KEY, Instant.now().minusSeconds(1));
        String refresh = token("71", "RECRUITER", "refresh", SIGNING_KEY, Instant.now().plusSeconds(120));
        String invalidRole = token("71", "SUPERUSER", "access", SIGNING_KEY, Instant.now().plusSeconds(120));

        for (String authorization : new String[]{null, "Bearer " + wrongSignature, "Bearer " + expired,
                "Bearer " + refresh, "Bearer " + invalidRole}) {
            var request = get("/api/recruiter/probe")
                    .header("X-User-Id", "71")
                    .header("X-User-Role", "RECRUITER");
            if (authorization != null) request.header("Authorization", authorization);
            mockMvc.perform(request).andExpect(status().isUnauthorized());
        }
    }

    @Test
    void internalRoutesRequireTheServiceCredentialRatherThanAUserBearer() throws Exception {
        String recruiter = token("71", "RECRUITER", "access", SIGNING_KEY, Instant.now().plusSeconds(120));

        mockMvc.perform(get("/internal/probe").header("Authorization", "Bearer " + recruiter))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/internal/probe")
                        .header("X-Internal-Token", "test-internal-token")
                        .header("X-User-Id", "1")
                        .header("X-User-Role", "ADMIN"))
                .andExpect(status().isOk())
                .andExpect(content().string("internal-service"));
    }

    private static String token(String subject, String role, String type, SecretKey key, Instant expiresAt) {
        Instant now = Instant.now();
        return Jwts.builder()
                .subject(subject)
                .claim("role", role)
                .claim("type", type)
                .issuedAt(Date.from(now.minusSeconds(1)))
                .expiration(Date.from(expiresAt))
                .signWith(key)
                .compact();
    }

    @RestController
    static class ProtectedController {
        @GetMapping("/api/recruiter/probe")
        String recruiter(Authentication authentication) {
            CurrentUser user = (CurrentUser) authentication.getPrincipal();
            return user.userId() + ":" + user.role();
        }

        @GetMapping("/api/admin/probe")
        String admin() {
            return "admin";
        }

        @GetMapping("/internal/probe")
        String internal(Authentication authentication) {
            return authentication.getPrincipal().toString();
        }
    }
}
