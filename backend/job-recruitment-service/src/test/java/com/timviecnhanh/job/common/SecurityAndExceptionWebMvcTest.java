package com.timviecnhanh.job.common;

import com.timviecnhanh.job.common.dto.ApiResponse;
import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.common.exception.ErrorCode;
import com.timviecnhanh.job.common.exception.GlobalExceptionHandler;
import com.timviecnhanh.job.common.security.CurrentUser;
import com.timviecnhanh.job.common.security.SecurityConstants;
import com.timviecnhanh.job.common.security.SecurityUtils;
import com.timviecnhanh.job.common.security.GatewayHeaderAuthFilter;
import com.timviecnhanh.job.config.SecurityConfig;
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
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.security.core.context.SecurityContextHolder;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * Kiểm thử tầng bảo mật (GatewayHeaderAuthFilter, InternalTokenAuthFilter, SecurityConfig)
 * và GlobalExceptionHandler cho job-recruitment-service.
 */
@WebMvcTest(controllers = SecurityAndExceptionWebMvcTest.DummyJobTestController.class)
@Import({SecurityConfig.class, GlobalExceptionHandler.class, SecurityAndExceptionWebMvcTest.DummyJobTestController.class})
@ActiveProfiles("test")
class SecurityAndExceptionWebMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    @DisplayName("Production mode không tin X-User-Id/X-User-Role nếu thiếu Bearer hợp lệ")
    void untrustedIdentityHeadersMustBeIgnoredInProductionMode() throws Exception {
        GatewayHeaderAuthFilter filter = new GatewayHeaderAuthFilter(
                "0123456789abcdef0123456789abcdef", false);
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setRequestURI("/api/recruiter/jobs");
        request.addHeader(SecurityConstants.HEADER_USER_ID, "2005");
        request.addHeader(SecurityConstants.HEADER_USER_ROLE, "RECRUITER");
        MockHttpServletResponse response = new MockHttpServletResponse();
        SecurityContextHolder.clearContext();

        filter.doFilter(request, response, new MockFilterChain());

        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
    }

    @Test
    @DisplayName("GET /api/jobs và GET /api/skills cho phép truy cập công khai không cần header")
    void publicJobAndSkillEndpointsShouldAllowAnonymous() throws Exception {
        mockMvc.perform(get("/api/jobs"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").value("jobs-public"));

        mockMvc.perform(get("/api/skills"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").value("skills-public"));
    }

    @Test
    @DisplayName("POST /api/jobs yêu cầu đăng nhập (401 nếu thiếu header)")
    void postJobWithoutHeadersShouldReturn401() throws Exception {
        mockMvc.perform(post("/api/jobs")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Java Intern\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("JOB_401"));
    }

    @Test
    @DisplayName("GET /api/recruiter/discovery chặn 403 đối với CANDIDATE và cho phép RECRUITER")
    void recruiterRouteShouldEnforceRecruiterRole() throws Exception {
        mockMvc.perform(get("/api/recruiter/discovery")
                        .header(SecurityConstants.HEADER_USER_ID, "1001")
                        .header(SecurityConstants.HEADER_USER_ROLE, "CANDIDATE"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("JOB_403"));

        mockMvc.perform(get("/api/recruiter/discovery")
                        .header(SecurityConstants.HEADER_USER_ID, "2005")
                        .header(SecurityConstants.HEADER_USER_ROLE, "RECRUITER"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").value("2005:RECRUITER"));
    }

    @Test
    @DisplayName("GET /api/admin/jobs chặn 403 đối với RECRUITER và cho phép ADMIN")
    void adminRouteShouldEnforceAdminRole() throws Exception {
        mockMvc.perform(get("/api/admin/jobs")
                        .header(SecurityConstants.HEADER_USER_ID, "2005")
                        .header(SecurityConstants.HEADER_USER_ROLE, "RECRUITER"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("JOB_403"));

        mockMvc.perform(get("/api/admin/jobs")
                        .header(SecurityConstants.HEADER_USER_ID, "1")
                        .header(SecurityConstants.HEADER_USER_ROLE, "ADMIN"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").value("admin-ok"));
    }

    @Test
    @DisplayName("GET /internal/jobs/published-summary kiểm tra X-Internal-Token nghiêm ngặt")
    void internalRouteShouldRequireValidInternalToken() throws Exception {
        mockMvc.perform(get("/internal/jobs/published-summary"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("JOB_401_INTERNAL"));

        mockMvc.perform(get("/internal/jobs/published-summary")
                        .header(SecurityConstants.HEADER_INTERNAL_TOKEN, "wrong-token"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("JOB_401_INTERNAL"));

        mockMvc.perform(get("/internal/jobs/published-summary")
                        .header(SecurityConstants.HEADER_INTERNAL_TOKEN, "test-internal-token-123"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").value("internal-ok"));
    }

    @Test
    @DisplayName("GlobalExceptionHandler xử lý BusinessException, Validation 400 và che lỗi 500")
    void exceptionHandlerShouldMapErrorsSafely() throws Exception {
        mockMvc.perform(get("/api/test/biz-err")
                        .header(SecurityConstants.HEADER_USER_ID, "1001")
                        .header(SecurityConstants.HEADER_USER_ROLE, "CANDIDATE"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("JOB_409_DUPLICATE_APPLY"));

        mockMvc.perform(post("/api/jobs")
                        .header(SecurityConstants.HEADER_USER_ID, "2005")
                        .header(SecurityConstants.HEADER_USER_ROLE, "RECRUITER")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("JOB_400_VALIDATION"))
                .andExpect(jsonPath("$.data.title").exists());

        mockMvc.perform(get("/api/test/unexpected")
                        .header(SecurityConstants.HEADER_USER_ID, "1001")
                        .header(SecurityConstants.HEADER_USER_ROLE, "CANDIDATE"))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.code").value("JOB_500"))
                .andExpect(jsonPath("$.message", not(containsString("db-password-leak"))));
    }

    @RestController
    static class DummyJobTestController {

        @GetMapping("/api/jobs")
        ApiResponse<String> publicJobs() {
            return ApiResponse.ok("jobs-public");
        }

        @GetMapping("/api/skills")
        ApiResponse<String> publicSkills() {
            return ApiResponse.ok("skills-public");
        }

        @PostMapping("/api/jobs")
        ApiResponse<String> createJob(@Valid @RequestBody CreateDummyJob req) {
            return ApiResponse.ok(req.title());
        }

        @GetMapping("/api/recruiter/discovery")
        ApiResponse<String> recruiterDiscovery() {
            CurrentUser user = SecurityUtils.requireCurrentUser();
            return ApiResponse.ok(user.userId() + ":" + user.role().name());
        }

        @GetMapping("/api/admin/jobs")
        ApiResponse<String> adminJobs() {
            return ApiResponse.ok("admin-ok");
        }

        @GetMapping("/internal/jobs/published-summary")
        ApiResponse<String> internalJobs() {
            return ApiResponse.ok("internal-ok");
        }

        @GetMapping("/api/test/biz-err")
        ApiResponse<Void> bizErr() {
            throw new BusinessException(ErrorCode.DUPLICATE_APPLICATION);
        }

        @GetMapping("/api/test/unexpected")
        ApiResponse<Void> unexpected() {
            throw new IllegalStateException("db-password-leak-must-not-show");
        }

        record CreateDummyJob(@NotBlank(message = "Tiêu đề không được trống") String title) {
        }
    }
}
