package com.timviecnhanh.subscription.common;

import com.timviecnhanh.subscription.common.dto.ApiResponse;
import com.timviecnhanh.subscription.common.exception.BusinessException;
import com.timviecnhanh.subscription.common.exception.ErrorCode;
import com.timviecnhanh.subscription.common.exception.GlobalExceptionHandler;
import com.timviecnhanh.subscription.common.security.CurrentUser;
import com.timviecnhanh.subscription.common.security.SecurityConstants;
import com.timviecnhanh.subscription.common.security.SecurityUtils;
import com.timviecnhanh.subscription.config.SecurityConfig;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Kiểm thử tầng bảo mật (GatewayHeaderAuthFilter, InternalTokenAuthFilter, SecurityConfig)
 * và bộ xử lý lỗi tập trung (GlobalExceptionHandler).
 */
@WebMvcTest(controllers = SecurityAndExceptionWebMvcTest.DummyTestController.class)
@Import({SecurityConfig.class, GlobalExceptionHandler.class, SecurityAndExceptionWebMvcTest.DummyTestController.class})
@ActiveProfiles("test")
class SecurityAndExceptionWebMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    @DisplayName("Endpoint công khai /api/plans cho phép truy cập không cần header")
    void publicEndpointShouldAllowAnonymous() throws Exception {
        mockMvc.perform(get("/api/plans"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data").value("public-ok"));
    }

    @Test
    @DisplayName("Endpoint cần đăng nhập trả về 401 khi thiếu header X-User-Id / X-User-Role")
    void protectedEndpointShouldReturn401WhenMissingHeaders() throws Exception {
        mockMvc.perform(get("/api/subscriptions/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.code").value("SUB_401"));
    }

    @Test
    @DisplayName("Endpoint cần đăng nhập trả về 401 khi X-User-Id không hợp lệ")
    void protectedEndpointShouldReturn401WhenMalformedUserId() throws Exception {
        mockMvc.perform(get("/api/subscriptions/me")
                        .header(SecurityConstants.HEADER_USER_ID, "not-a-number")
                        .header(SecurityConstants.HEADER_USER_ROLE, "CANDIDATE"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("SUB_401"));
    }

    @Test
    @DisplayName("Endpoint cần đăng nhập thành công khi có X-User-Id và X-User-Role hợp lệ")
    void protectedEndpointShouldSucceedWithValidGatewayHeaders() throws Exception {
        mockMvc.perform(get("/api/subscriptions/me")
                        .header(SecurityConstants.HEADER_USER_ID, "1001")
                        .header(SecurityConstants.HEADER_USER_ROLE, "CANDIDATE"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data").value("1001:CANDIDATE"));
    }

    @Test
    @DisplayName("Endpoint /api/admin/** trả về 403 khi vai trò là CANDIDATE")
    void adminEndpointShouldReturn403ForCandidate() throws Exception {
        mockMvc.perform(get("/api/admin/plans")
                        .header(SecurityConstants.HEADER_USER_ID, "1001")
                        .header(SecurityConstants.HEADER_USER_ROLE, "CANDIDATE"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("SUB_403"));
    }

    @Test
    @DisplayName("Endpoint /api/admin/** cho phép vai trò ADMIN truy cập")
    void adminEndpointShouldAllowAdmin() throws Exception {
        mockMvc.perform(get("/api/admin/plans")
                        .header(SecurityConstants.HEADER_USER_ID, "1")
                        .header(SecurityConstants.HEADER_USER_ROLE, "ADMIN"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").value("admin-ok"));
    }

    @Test
    @DisplayName("Endpoint /internal/** trả về 401 khi thiếu X-Internal-Token")
    void internalEndpointShouldReturn401WhenMissingToken() throws Exception {
        mockMvc.perform(get("/internal/subs/1001/quota"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("SUB_401_INTERNAL"));
    }

    @Test
    @DisplayName("Endpoint /internal/** trả về 401 khi sai X-Internal-Token")
    void internalEndpointShouldReturn401WhenWrongToken() throws Exception {
        mockMvc.perform(get("/internal/subs/1001/quota")
                        .header(SecurityConstants.HEADER_INTERNAL_TOKEN, "wrong-token"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("SUB_401_INTERNAL"));
    }

    @Test
    @DisplayName("Endpoint /internal/** thành công khi đúng X-Internal-Token")
    void internalEndpointShouldSucceedWithValidToken() throws Exception {
        mockMvc.perform(get("/internal/subs/1001/quota")
                        .header(SecurityConstants.HEADER_INTERNAL_TOKEN, "test-internal-token-123"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").value("internal-ok"));
    }

    @Test
    @DisplayName("BusinessException trả về đúng HTTP status và mã lỗi nghiệp vụ")
    void businessExceptionShouldReturnMappedStatusAndCode() throws Exception {
        mockMvc.perform(get("/api/test/business-error")
                        .header(SecurityConstants.HEADER_USER_ID, "1001")
                        .header(SecurityConstants.HEADER_USER_ROLE, "CANDIDATE"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.code").value("SUB_404_PLAN"));
    }

    @Test
    @DisplayName("Lỗi validate @Valid trả về 400 kèm chi tiết từng trường")
    void validationErrorShouldReturn400WithFieldMap() throws Exception {
        mockMvc.perform(post("/api/test/validate")
                        .header(SecurityConstants.HEADER_USER_ID, "1001")
                        .header(SecurityConstants.HEADER_USER_ROLE, "CANDIDATE")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("SUB_400_VALIDATION"))
                .andExpect(jsonPath("$.data.name").exists());
    }

    @Test
    @DisplayName("Lỗi không lường trước trả về 500 và không làm lộ thông tin nội bộ")
    void unexpectedExceptionShouldNotLeakInternalDetails() throws Exception {
        mockMvc.perform(get("/api/test/unexpected-error")
                        .header(SecurityConstants.HEADER_USER_ID, "1001")
                        .header(SecurityConstants.HEADER_USER_ROLE, "CANDIDATE"))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.code").value("SUB_500"))
                .andExpect(jsonPath("$.message", not(containsString("secret-sql-error"))));
    }

    @RestController
    static class DummyTestController {

        @GetMapping("/api/plans")
        ApiResponse<String> publicPlans() {
            return ApiResponse.ok("public-ok");
        }

        @GetMapping("/api/subscriptions/me")
        ApiResponse<String> mySubscription() {
            CurrentUser user = SecurityUtils.requireCurrentUser();
            return ApiResponse.ok(user.userId() + ":" + user.role().name());
        }

        @GetMapping("/api/admin/plans")
        ApiResponse<String> adminPlans() {
            return ApiResponse.ok("admin-ok");
        }

        @GetMapping("/internal/subs/1001/quota")
        ApiResponse<String> internalQuota() {
            return ApiResponse.ok("internal-ok");
        }

        @GetMapping("/api/test/business-error")
        ApiResponse<Void> businessError() {
            throw new BusinessException(ErrorCode.PLAN_NOT_FOUND);
        }

        @PostMapping("/api/test/validate")
        ApiResponse<String> validate(@Valid @RequestBody SampleRequest req) {
            return ApiResponse.ok(req.name());
        }

        @GetMapping("/api/test/unexpected-error")
        ApiResponse<Void> unexpectedError() {
            throw new IllegalStateException("secret-sql-error-must-not-leak");
        }

        record SampleRequest(@NotBlank(message = "Tên không được để trống") String name) {
        }
    }
}
