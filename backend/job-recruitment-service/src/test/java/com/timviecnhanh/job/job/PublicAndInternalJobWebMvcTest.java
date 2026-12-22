package com.timviecnhanh.job.job;

import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.common.exception.GlobalExceptionHandler;
import com.timviecnhanh.job.common.security.SecurityConstants;
import com.timviecnhanh.job.config.SecurityConfig;
import com.timviecnhanh.job.internal.controller.InternalJobController;
import com.timviecnhanh.job.job.controller.PublicJobController;
import com.timviecnhanh.job.job.dto.response.JobResponse;
import com.timviecnhanh.job.job.dto.response.JobSnapshotDTO;
import com.timviecnhanh.job.job.enums.JobStatus;
import com.timviecnhanh.job.job.enums.RiskLevel;
import com.timviecnhanh.job.job.service.JobQueryService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Kiểm thử WebMvc cho PublicJobController (/api/jobs) và InternalJobController (/internal/jobs/published-summary).
 */
@WebMvcTest(controllers = {PublicJobController.class, InternalJobController.class})
@Import({SecurityConfig.class, GlobalExceptionHandler.class})
@ActiveProfiles("test")
class PublicAndInternalJobWebMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private JobQueryService jobQueryService;

    @Test
    @DisplayName("GET /api/jobs và GET /api/jobs/{slug} công khai không cần đăng nhập")
    void publicJobSearchAndDetailShouldReturn200() throws Exception {
        JobResponse job = JobResponse.builder()
                .id(801L).slug("java-intern-801").title("Java Intern")
                .status(JobStatus.PUBLISHED).riskLevel(RiskLevel.HIGH_CAUTION).riskSignals(List.of("Không cung cấp OTP")).build();
        when(jobQueryService.searchPublishedJobs(any())).thenReturn(PageResponse.<JobResponse>builder()
                .content(List.of(job)).page(0).size(20).totalElements(1).totalPages(1).last(true).build());
        when(jobQueryService.getPublishedJobBySlug("java-intern-801")).thenReturn(job);

        mockMvc.perform(get("/api/jobs").param("keyword", "Java").param("level", "INTERN"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].slug").value("java-intern-801"));

        mockMvc.perform(get("/api/jobs/java-intern-801"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.title").value("Java Intern"))
                .andExpect(jsonPath("$.data.riskLevel").value("HIGH_CAUTION"))
                .andExpect(jsonPath("$.data.riskSignals[0]").value("Không cung cấp OTP"));
    }

    @Test
    @DisplayName("GET /internal/jobs/published-summary yêu cầu X-Internal-Token hợp lệ")
    void internalPublishedSummaryShouldRequireToken() throws Exception {
        mockMvc.perform(get("/internal/jobs/published-summary"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("JOB_401_INTERNAL"));

        when(jobQueryService.getPublishedSnapshotsForAi()).thenReturn(List.of(
                JobSnapshotDTO.builder().jobId(801L).version(2).requiredSkillIds(List.of(1L)).build()));

        mockMvc.perform(get("/internal/jobs/published-summary")
                        .header(SecurityConstants.HEADER_INTERNAL_TOKEN, "test-internal-token-123"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].jobId").value(801))
                .andExpect(jsonPath("$.data[0].version").value(2));
    }
}
