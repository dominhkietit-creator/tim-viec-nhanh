package com.timviecnhanh.subscription.subscription;

import com.timviecnhanh.subscription.common.exception.GlobalExceptionHandler;
import com.timviecnhanh.subscription.common.security.SecurityConstants;
import com.timviecnhanh.subscription.common.security.UserRole;
import com.timviecnhanh.subscription.config.SecurityConfig;
import com.timviecnhanh.subscription.internal.controller.InternalSubscriptionController;
import com.timviecnhanh.subscription.subscription.controller.SubscriptionController;
import com.timviecnhanh.subscription.subscription.dto.response.ConsumeCreditsResponse;
import com.timviecnhanh.subscription.subscription.dto.response.CvAccessDTO;
import com.timviecnhanh.subscription.subscription.dto.response.MySubscriptionResponse;
import com.timviecnhanh.subscription.subscription.dto.response.QuotaDTO;
import com.timviecnhanh.subscription.subscription.enums.SubscriptionStatus;
import com.timviecnhanh.subscription.subscription.service.SubscriptionService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Kiểm thử WebMvc cho SubscriptionController (/api/subscriptions/me)
 * và InternalSubscriptionController (/internal/subs/{userId}/quota, /cv-access).
 */
@WebMvcTest(controllers = {SubscriptionController.class, InternalSubscriptionController.class})
@Import({SecurityConfig.class, GlobalExceptionHandler.class})
@ActiveProfiles("test")
class SubscriptionControllerWebMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private SubscriptionService subscriptionService;

    @Test
    @DisplayName("GET /api/subscriptions/me trả về 401 khi thiếu header xác thực từ Gateway")
    void mySubscriptionWithoutHeadersShouldReturn401() throws Exception {
        mockMvc.perform(get("/api/subscriptions/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("SUB_401"));
    }

    @Test
    @DisplayName("GET /api/subscriptions/me trả về thông tin gói của người dùng đang đăng nhập")
    void mySubscriptionWithValidHeadersShouldReturn200() throws Exception {
        MySubscriptionResponse res = MySubscriptionResponse.builder()
                .userId(1001L)
                .planCode("PRO_STUDENT_MONTHLY")
                .planName("Pro Sinh viên (1 tháng)")
                .status(SubscriptionStatus.ACTIVE)
                .fallbackFree(false)
                .maxMatchResults(50)
                .aiCreditsRemaining(10)
                .build();
        when(subscriptionService.getMySubscription(1001L, UserRole.CANDIDATE)).thenReturn(res);

        mockMvc.perform(get("/api/subscriptions/me")
                        .header(SecurityConstants.HEADER_USER_ID, "1001")
                        .header(SecurityConstants.HEADER_USER_ROLE, "CANDIDATE"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.planCode").value("PRO_STUDENT_MONTHLY"))
                .andExpect(jsonPath("$.data.maxMatchResults").value(50));
    }

    @Test
    @DisplayName("GET /internal/subs/{userId}/quota trả về 401 khi không có X-Internal-Token")
    void internalQuotaWithoutTokenShouldReturn401() throws Exception {
        mockMvc.perform(get("/internal/subs/1001/quota"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("SUB_401_INTERNAL"));
    }

    @Test
    @DisplayName("GET /internal/subs/{userId}/quota trả về QuotaDTO khi đúng X-Internal-Token")
    void internalQuotaWithValidTokenShouldReturn200() throws Exception {
        QuotaDTO quota = QuotaDTO.builder()
                .userId(1001L)
                .planCode("PRO_STUDENT_MONTHLY")
                .activePaidPlan(true)
                .maxMatchResults(50)
                .monthlyAiInterviews(15)
                .aiCreditsRemaining(10)
                .build();
        when(subscriptionService.getUserQuota(1001L, UserRole.CANDIDATE)).thenReturn(quota);

        mockMvc.perform(get("/internal/subs/1001/quota")
                        .param("role", "CANDIDATE")
                        .header(SecurityConstants.HEADER_INTERNAL_TOKEN, "test-internal-token-123"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.planCode").value("PRO_STUDENT_MONTHLY"))
                .andExpect(jsonPath("$.data.monthlyAiInterviews").value(15));
    }

    @Test
    @DisplayName("GET /internal/subs/{userId}/cv-access trả về CvAccessDTO khi đúng X-Internal-Token")
    void internalCvAccessWithValidTokenShouldReturn200() throws Exception {
        CvAccessDTO access = CvAccessDTO.builder()
                .userId(1001L)
                .planCode("PRO_STUDENT_MONTHLY")
                .allowPremiumCvTemplates(true)
                .build();
        when(subscriptionService.getCvAccess(1001L)).thenReturn(access);

        mockMvc.perform(get("/internal/subs/1001/cv-access")
                        .header(SecurityConstants.HEADER_INTERNAL_TOKEN, "test-internal-token-123"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.allowPremiumCvTemplates").value(true));
    }

    @Test
    @DisplayName("POST /internal/subs/{userId}/credits/consume kiểm tra X-Internal-Token, validate và trừ thành công")
    void internalConsumeCreditsShouldValidateAndSucceed() throws Exception {
        mockMvc.perform(post("/internal/subs/1001/credits/consume")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"amount\":1,\"reason\":\"MOCK_INTERVIEW\"}"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/internal/subs/1001/credits/consume")
                        .header(SecurityConstants.HEADER_INTERNAL_TOKEN, "test-internal-token-123")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"amount\":0}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("SUB_400_VALIDATION"));

        when(subscriptionService.consumeAiCredits(eq(1001L), any()))
                .thenReturn(ConsumeCreditsResponse.builder()
                        .userId(1001L).consumedAmount(2).remainingCredits(8).build());

        mockMvc.perform(post("/internal/subs/1001/credits/consume")
                        .header(SecurityConstants.HEADER_INTERNAL_TOKEN, "test-internal-token-123")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"amount\":2,\"reason\":\"MOCK_INTERVIEW\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.remainingCredits").value(8));
    }
}
