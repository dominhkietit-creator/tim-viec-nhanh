package com.timviecnhanh.cv;

import com.timviecnhanh.cv.api.CvController;
import com.timviecnhanh.cv.config.SecurityConfig;
import com.timviecnhanh.cv.service.CvService;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;

import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = CvController.class, properties = {
        "JWT_SECRET=0123456789abcdef0123456789abcdef",
        "app.security.trust-gateway-headers=false",
        "app.security.internal-token=test-internal-token"
})
@Import(SecurityConfig.class)
class JwtSecurityWebMvcTest {
    private static final SecretKey SIGNING_KEY =
            Keys.hmacShaKeyFor("0123456789abcdef0123456789abcdef".getBytes(StandardCharsets.UTF_8));

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private CvService cvService;

    @Test
    void candidateBearerIsUsedInsteadOfForgedIdentityHeaders() throws Exception {
        mockMvc.perform(get("/api/cvs/9")
                        .header("Authorization", "Bearer " + token("42", "CANDIDATE"))
                        .header("X-User-Id", "7")
                        .header("X-User-Role", "RECRUITER"))
                .andExpect(status().isOk());

        verify(cvService).detail(42L, 9L);
    }

    @Test
    void identityHeadersAloneAndWrongRoleCannotReadCandidateCv() throws Exception {
        mockMvc.perform(get("/api/cvs/9")
                        .header("X-User-Id", "42")
                        .header("X-User-Role", "CANDIDATE"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/cvs/9")
                        .header("Authorization", "Bearer " + token("43", "RECRUITER")))
                .andExpect(status().isForbidden());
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
}
