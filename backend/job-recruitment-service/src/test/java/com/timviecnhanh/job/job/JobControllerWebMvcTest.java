package com.timviecnhanh.job.job;

import com.timviecnhanh.job.common.exception.GlobalExceptionHandler;
import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.common.security.SecurityConstants;
import com.timviecnhanh.job.config.SecurityConfig;
import com.timviecnhanh.job.job.controller.AdminJobController;
import com.timviecnhanh.job.job.controller.RecruiterJobController;
import com.timviecnhanh.job.job.dto.response.JobResponse;
import com.timviecnhanh.job.job.dto.response.AdminJobSummaryResponse;
import com.timviecnhanh.job.job.enums.JobStatus;
import com.timviecnhanh.job.job.enums.RiskLevel;
import com.timviecnhanh.job.job.service.JobService;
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
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import java.time.Instant;
import java.util.List;

/**
 * Kiểm thử WebMvc cho RecruiterJobController và AdminJobController.
 */
@WebMvcTest(controllers = {RecruiterJobController.class, AdminJobController.class})
@Import({SecurityConfig.class, GlobalExceptionHandler.class})
@ActiveProfiles("test")
class JobControllerWebMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private JobService jobService;

    @Test
    @DisplayName("POST /api/jobs chặn CANDIDATE (403) và tạo tin thành công 201 với RECRUITER")
    void postJobShouldEnforceRecruiterRole() throws Exception {
        String payload = """
                {
                  "title": "Thực tập sinh Java Spring Boot",
                  "description": "Phát triển REST API",
                  "requirements": "Nắm vững Java Core",
                  "level": "INTERN",
                  "workType": "INTERNSHIP",
                  "location": "TP. Hồ Chí Minh"
                }
                """;

        mockMvc.perform(post("/api/jobs")
                        .header(SecurityConstants.HEADER_USER_ID, "1001")
                        .header(SecurityConstants.HEADER_USER_ROLE, "CANDIDATE")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isForbidden());

        when(jobService.createJob(eq(2005L), any()))
                .thenReturn(JobResponse.builder().id(801L).status(JobStatus.DRAFT).version(1).build());

        mockMvc.perform(post("/api/jobs")
                        .header(SecurityConstants.HEADER_USER_ID, "2005")
                        .header(SecurityConstants.HEADER_USER_ROLE, "RECRUITER")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.id").value(801))
                .andExpect(jsonPath("$.data.status").value("DRAFT"));
    }

    @Test
    @DisplayName("PATCH /api/admin/jobs/{id}/moderation chặn RECRUITER (403) và duyệt thành công với ADMIN")
    void adminModerationShouldEnforceAdminRole() throws Exception {
        mockMvc.perform(patch("/api/admin/jobs/801/moderation")
                        .header(SecurityConstants.HEADER_USER_ID, "2005")
                        .header(SecurityConstants.HEADER_USER_ROLE, "RECRUITER")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"PUBLISHED\"}"))
                .andExpect(status().isForbidden());

        when(jobService.moderateJob(eq(801L), any()))
                .thenReturn(JobResponse.builder().id(801L).status(JobStatus.PUBLISHED).build());

        mockMvc.perform(patch("/api/admin/jobs/801/moderation")
                        .header(SecurityConstants.HEADER_USER_ID, "1")
                        .header(SecurityConstants.HEADER_USER_ROLE, "ADMIN")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"PUBLISHED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("PUBLISHED"));
    }

    @Test
    @DisplayName("GET /api/admin/jobs/summary trả số liệu toàn hệ thống chỉ cho ADMIN")
    void adminJobSummaryShouldRequireAdminRole() throws Exception {
        when(jobService.getAdminJobSummary()).thenReturn(new AdminJobSummaryResponse(
                96L, 12L, 8L, 36L, 34L, 2L, 4L, 3L, 31L, Instant.parse("2026-12-23T00:00:00Z")));

        mockMvc.perform(get("/api/admin/jobs/summary")
                        .header(SecurityConstants.HEADER_USER_ID, "2005")
                        .header(SecurityConstants.HEADER_USER_ROLE, "RECRUITER"))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/admin/jobs/summary")
                        .header(SecurityConstants.HEADER_USER_ID, "1")
                        .header(SecurityConstants.HEADER_USER_ROLE, "ADMIN"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalJobs").value(96))
                .andExpect(jsonPath("$.data.publishedJobs").value(36))
                .andExpect(jsonPath("$.data.pendingReviewJobs").value(8))
                .andExpect(jsonPath("$.data.expiredJobs").value(2));
    }

    @Test
    @DisplayName("GET /api/admin/jobs lọc riskLevel trước phân trang cùng status và keyword")
    void adminJobListShouldForwardServerSideRiskFilter() throws Exception {
        PageResponse<JobResponse> emptyPage = PageResponse.<JobResponse>builder()
                .content(List.of()).page(2).size(10).totalElements(0).totalPages(0).last(true).build();
        when(jobService.listJobsForAdmin(JobStatus.PUBLISHED, "backend", RiskLevel.HIGH_CAUTION, 2, 10))
                .thenReturn(emptyPage);

        mockMvc.perform(get("/api/admin/jobs")
                        .header(SecurityConstants.HEADER_USER_ID, "1")
                        .header(SecurityConstants.HEADER_USER_ROLE, "ADMIN")
                        .param("status", "PUBLISHED")
                        .param("keyword", "backend")
                        .param("riskLevel", "HIGH_CAUTION")
                        .param("page", "2")
                        .param("size", "10"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.page").value(2))
                .andExpect(jsonPath("$.data.size").value(10));

        verify(jobService).listJobsForAdmin(JobStatus.PUBLISHED, "backend", RiskLevel.HIGH_CAUTION, 2, 10);
    }
}
