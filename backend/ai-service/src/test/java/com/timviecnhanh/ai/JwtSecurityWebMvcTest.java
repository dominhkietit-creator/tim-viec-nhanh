package com.timviecnhanh.ai;

import com.timviecnhanh.ai.api.AiController;
import com.timviecnhanh.ai.config.SecurityConfig;
import com.timviecnhanh.ai.service.AiService;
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

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = AiController.class, properties = {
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
    private AiService aiService;

    @Test
    void recruiterBearerIsUsedAndCandidateCannotCallRecruiterAiApi() throws Exception {
        String body = """
                {"title":"Java Developer","level":"JUNIOR","location":"HCM","description":"Build APIs",
                 "requirements":"Java","benefits":"Flexible","workType":"FULL_TIME","skillIds":[1]}
                """;

        mockMvc.perform(post("/api/ai/recruiter/jd/analyze")
                        .header("Authorization", "Bearer " + token("42", "RECRUITER"))
                        .header("X-User-Id", "99")
                        .header("X-User-Role", "CANDIDATE")
                        .contentType("application/json")
                        .content(body))
                .andExpect(status().isOk());
        verify(aiService).recruiterJobAnalyze(eq(42L), any());

        mockMvc.perform(post("/api/ai/recruiter/jd/analyze")
                        .header("Authorization", "Bearer " + token("43", "CANDIDATE"))
                        .contentType("application/json")
                        .content(body))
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
