package com.timviecnhanh.ai;
import com.timviecnhanh.ai.api.*;
import com.timviecnhanh.ai.config.SecurityConfig;
import com.timviecnhanh.ai.service.AiService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import com.timviecnhanh.ai.api.Contracts.Answer;
import java.util.function.Consumer;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.mockito.Mockito.*;

@WebMvcTest(controllers={AiController.class,AdminAiController.class},properties={
  "app.security.trust-gateway-headers=true"
}) @Import(SecurityConfig.class)
class SecurityWebMvcTest {
    @Autowired MockMvc mvc;
    @MockitoBean AiService service;
    @Test void anonymousCannotUseAi() throws Exception { mvc.perform(get("/api/ai/usage/me")).andExpect(status().isUnauthorized()); }
    @Test void recruiterCannotAnalyzeCandidateCvs() throws Exception {
        mvc.perform(post("/api/ai/cvs/7/analyze").header("X-User-Id","42").header("X-User-Role","RECRUITER").header("Idempotency-Key","analysis-0001")).andExpect(status().isForbidden()); verifyNoInteractions(service);
    }
    @Test void recruiterCanAnalyzeJobDescriptionAndCandidateCannot() throws Exception {
        String body="{\"title\":\"Java Developer\",\"level\":\"JUNIOR\",\"location\":\"HCM\",\"description\":\"Xây dựng REST API bằng Java\",\"requirements\":\"Java, Spring Boot\",\"benefits\":\"Lương cạnh tranh\",\"workType\":\"FULL_TIME\",\"skillIds\":[1]}";
        mvc.perform(post("/api/ai/recruiter/jd/analyze")
                .header("X-User-Id","42").header("X-User-Role","RECRUITER")
                .contentType("application/json").content(body))
            .andExpect(status().isOk());
        verify(service).recruiterJobAnalyze(eq(42L), any());
        clearInvocations(service);
        mvc.perform(post("/api/ai/recruiter/jd/analyze")
                .header("X-User-Id","43").header("X-User-Role","CANDIDATE")
                .contentType("application/json").content(body))
            .andExpect(status().isForbidden());
        verifyNoInteractions(service);
    }
    @Test void validCandidateIdentityComesFromGateway() throws Exception {
        mvc.perform(post("/api/ai/cvs/7/analyze").header("X-User-Id","42").header("X-User-Role","CANDIDATE").header("Idempotency-Key","analysis-0001")).andExpect(status().isOk()); verify(service).analyze(42L,7L,"analysis-0001");
    }
    @Test void idempotencyKeyIsRequired() throws Exception {
        mvc.perform(post("/api/ai/cvs/7/analyze").header("X-User-Id","42").header("X-User-Role","CANDIDATE")).andExpect(status().isBadRequest());
    }
    @Test void adminUsageCannotBeReadByCandidate() throws Exception {
        mvc.perform(get("/api/admin/ai/usage").header("X-User-Id","42").header("X-User-Role","CANDIDATE")).andExpect(status().isForbidden());
        mvc.perform(get("/api/admin/ai/usage").header("X-User-Id","1").header("X-User-Role","ADMIN")).andExpect(status().isOk());
    }
    @Test void invalidStartIsRejectedBeforeService() throws Exception {
        mvc.perform(post("/api/ai/interviews").header("X-User-Id","42").header("X-User-Role","CANDIDATE").header("Idempotency-Key","session-0001").contentType("application/json").content("{}"))
            .andExpect(status().isBadRequest()); verifyNoInteractions(service);
    }
    @Test void candidateStreamEmitsFeedbackBeforeReportingAFailedTurn() throws Exception {
        doAnswer(call -> {
            call.<Consumer<String>>getArgument(3).accept("Bạn đã giải thích rõ ví dụ.");
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"Không tạo được câu tiếp theo.");
        }).when(service).answer(eq(42L),eq(7L),any(Answer.class),any());
        var result=mvc.perform(post("/api/ai/interviews/7/answers/stream")
                .header("X-User-Id","42").header("X-User-Role","CANDIDATE")
                .contentType("application/json").content("{\"turnOrder\":1,\"answer\":\"Em đã mô tả ví dụ.\"}"))
            .andExpect(request().asyncStarted()).andReturn();
        mvc.perform(asyncDispatch(result)).andExpect(status().isOk())
            .andExpect(content().string(org.hamcrest.Matchers.matchesPattern("(?s).*\\\"type\\\":\\\"feedback\\\".*\\\"type\\\":\\\"error\\\".*")));
    }
}
