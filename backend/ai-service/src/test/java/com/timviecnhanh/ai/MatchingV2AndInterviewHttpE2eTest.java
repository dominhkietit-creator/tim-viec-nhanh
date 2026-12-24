package com.timviecnhanh.ai;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.timviecnhanh.ai.api.Contracts.*;
import com.timviecnhanh.ai.repository.*;
import com.timviecnhanh.ai.service.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Phase 5.7B.1: Real HTTP + Spring Boot + H2 DB isolated integration E2E for:
 * - Matching V2 (POST /api/ai/v2/cvs/{cvId}/matches/{jobId}) with AI_MATCHING_V2_ENABLED=true
 * - AI Interview Coach (POST /api/ai/interviews, answers, finish, persisted session & quota)
 */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:ai_e2e_57b1;MODE=MySQL;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "spring.flyway.enabled=false",
        "app.ai.mode=RULES",
        "app.ai.matching-v2-enabled=true",
        "app.ai.daily-request-limit=10",
        "app.security.trust-gateway-headers=true",
        "JWT_SECRET=test-secret-at-least-32-characters-long"
})
@AutoConfigureMockMvc
@Transactional
class MatchingV2AndInterviewHttpE2eTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired SessionRepository sessions;
    @Autowired MessageRepository messages;
    @Autowired MatchRepository matches;
    @MockitoBean ExternalServices external;
    @MockitoBean UsageAudit audit;

    private CvData sampleCv() throws Exception {
        return new CvData(
                7L, 42L, 1, "BUILDER",
                json.readTree("{\"personal\":{\"fullName\":\"Nguyễn Minh Quân\",\"email\":\"quan@example.test\"},\"experience\":[{\"role\":\"Backend Developer\",\"startDate\":\"2023-01\",\"endDate\":\"2025-01\",\"bullets\":[\"Xây dựng API Spring Boot và MySQL\"]}],\"projects\":[{\"name\":\"Hệ thống tuyển dụng\"}]}"),
                List.of(new CvSkill(1L, "Java"), new CvSkill(2L, "Spring Boot"), new CvSkill(3L, "Docker")),
                24, 1
        );
    }

    private JobData sampleJob() {
        return new JobData(9L, 1, "Java Backend Engineer", "MIDDLE", "FULL_TIME", "HCM", 24, List.of(1L, 2L), List.of(3L, 4L));
    }

    private JobData sparseJob() {
        return new JobData(10L, 1, "Generalist", "FRESHER", "FULL_TIME", "HN", 0, List.of(), List.of());
    }

    @BeforeEach
    void setup() throws Exception {
        when(external.cvForAi(42L, 7L)).thenReturn(sampleCv());
        when(external.cvForAi(eq(99L), eq(7L)))
                .thenThrow(new ResponseStatusException(HttpStatus.FORBIDDEN, "Không có quyền truy cập CV"));
        when(external.skills()).thenReturn(List.of(
                new Skill(1L, "Java", List.of()),
                new Skill(2L, "Spring Boot", List.of("Spring")),
                new Skill(3L, "Docker", List.of()),
                new Skill(4L, "Kubernetes", List.of("K8s"))
        ));
        when(external.jobs()).thenReturn(List.of(sampleJob(), sparseJob()));
        when(external.quota(42L)).thenReturn(new Quota(5, 3, 0));
        when(external.quota(99L)).thenReturn(new Quota(5, 3, 0));
    }

    @Test
    void matchingV2RealHttpApiReturnsExplainableBreakdownAndConsumesSingleQuota() throws Exception {
        // 1. Capabilities confirm V2 ON
        String capBody = mvc.perform(get("/api/ai/capabilities")
                        .header("X-User-Id", "42")
                        .header("X-User-Role", "CANDIDATE"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        JsonNode cap = json.readTree(capBody).path("data");
        assertThat(cap.path("matchingV2Enabled").asBoolean()).isTrue();

        // 2. Real POST /api/ai/v2/cvs/7/matches/9
        String body = mvc.perform(post("/api/ai/v2/cvs/7/matches/9")
                        .header("X-User-Id", "42")
                        .header("X-User-Role", "CANDIDATE"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        JsonNode data = json.readTree(body).path("data");
        assertThat(data.path("engineType").asText()).isEqualTo("RULES");
        assertThat(data.path("engineVersion").asText()).contains("v2");
        assertThat(data.path("overallScore").isNumber()).isTrue();
        assertThat(data.path("overallScore").asDouble()).isGreaterThan(50.0);
        assertThat(data.path("matchedRequiredSkills").toString()).contains("Java", "Spring Boot");
        assertThat(data.path("relatedSkills").toString()).contains("Kubernetes");
        assertThat(data.path("experienceMatch").isObject()).isTrue();
        assertThat(data.path("dataCompleteness").asText()).isEqualTo("COMPLETE");

        // 3. Exactly one quota consumption recorded
        verify(audit, times(1)).record(eq(42L), anyString(), anyString(), any(), eq(true));

        // 4. Missing data job handled cleanly without crashing
        String sparseBody = mvc.perform(post("/api/ai/v2/cvs/7/matches/10")
                        .header("X-User-Id", "42")
                        .header("X-User-Role", "CANDIDATE"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        JsonNode sparseData = json.readTree(sparseBody).path("data");
        assertThat(sparseData.path("dataCompleteness").asText()).isIn("INSUFFICIENT", "PARTIAL");

        // 5. Cross-user CV ownership enforced (403)
        mvc.perform(post("/api/ai/v2/cvs/7/matches/9")
                        .header("X-User-Id", "99")
                        .header("X-User-Role", "CANDIDATE"))
                .andExpect(status().isForbidden());

        // 6. Unpublished / nonexistent job rejected (404)
        mvc.perform(post("/api/ai/v2/cvs/7/matches/999")
                        .header("X-User-Id", "42")
                        .header("X-User-Role", "CANDIDATE"))
                .andExpect(status().isNotFound());
    }

    @Test
    void interviewCoachFullHttpLifecyclePreservesSessionIdPersistsStateAndCompletesWithFeedback() throws Exception {
        // 1. Create session via real HTTP API
        String createPayload = json.writeValueAsString(new StartInterview(7L, 9L, InterviewType.MIXED, Difficulty.INTERN, 3));
        String createdBody = mvc.perform(post("/api/ai/interviews")
                        .header("X-User-Id", "42")
                        .header("X-User-Role", "CANDIDATE")
                        .header("Idempotency-Key", "e2e-57b1-session-01")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createPayload))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        JsonNode created = json.readTree(createdBody).path("data");
        long sessionId = created.path("id").asLong();
        assertThat(sessionId).isPositive();
        assertThat(created.path("messages")).hasSize(1);
        assertThat(created.path("messages").get(0).path("aiQuestion").asText()).isNotBlank();

        // 2. Submit turn 1 (TEXT mode), turn 2 (after LOCAL_VOICE transcript review), turn 3 (switched back to TEXT)
        String[] answers = {
                "Em đã phát triển hệ thống tuyển dụng bằng Java Spring Boot và tối ưu truy vấn MySQL giảm 35% thời gian phản hồi.",
                "Khi triển khai Docker, em tách Dockerfile đa tầng và kiểm thử tự động trước khi phát hành để giảm lỗi môi trường.",
                "Em áp dụng kiểm thử đơn vị và tích hợp để đảm bảo dữ liệu ứng tuyển nhất quán và đo lường kết quả rõ ràng."
        };
        for (int i = 0; i < answers.length; i++) {
            String ansBody = mvc.perform(post("/api/ai/interviews/" + sessionId + "/answers")
                            .header("X-User-Id", "42")
                            .header("X-User-Role", "CANDIDATE")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(json.writeValueAsString(new Answer(i + 1, answers[i]))))
                    .andExpect(status().isOk())
                    .andReturn().getResponse().getContentAsString();
            JsonNode afterTurn = json.readTree(ansBody).path("data");
            assertThat(afterTurn.path("id").asLong()).isEqualTo(sessionId);
            assertThat(afterTurn.path("answeredCount").asInt()).isEqualTo(i + 1);
        }

        // 3. Complete session & verify feedback + persisted state
        String finishedBody = mvc.perform(post("/api/ai/interviews/" + sessionId + "/finish")
                        .header("X-User-Id", "42")
                        .header("X-User-Role", "CANDIDATE"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        JsonNode finished = json.readTree(finishedBody).path("data");
        assertThat(finished.path("id").asLong()).isEqualTo(sessionId);
        assertThat(finished.path("status").asText()).isEqualTo("COMPLETED");
        assertThat(finished.path("overallScore").asDouble()).isBetween(0.0, 100.0);
        assertThat(finished.path("summaryFeedback").asText()).isNotBlank();

        // 4. Verify persisted DB rows & cross-user isolation
        assertThat(sessions.findById(sessionId)).isPresent();
        assertThat(messages.count()).isGreaterThanOrEqualTo(3L);
        mvc.perform(get("/api/ai/interviews/" + sessionId)
                        .header("X-User-Id", "99")
                        .header("X-User-Role", "CANDIDATE"))
                .andExpect(status().isNotFound());
    }
}
