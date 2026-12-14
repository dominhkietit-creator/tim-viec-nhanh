package com.timviecnhanh.job.report;

import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.common.exception.GlobalExceptionHandler;
import com.timviecnhanh.job.config.SecurityConfig;
import com.timviecnhanh.job.job.enums.JobStatus;
import com.timviecnhanh.job.job.enums.RiskLevel;
import com.timviecnhanh.job.report.controller.AdminJobReportController;
import com.timviecnhanh.job.report.controller.JobReportController;
import com.timviecnhanh.job.report.dto.response.JobReportResponse;
import com.timviecnhanh.job.report.enums.ReportReasonCode;
import com.timviecnhanh.job.report.enums.ReportStatus;
import com.timviecnhanh.job.report.service.JobReportService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import org.springframework.data.domain.Page;

import java.time.Instant;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Kiểm thử WebMvc phân quyền & validate cho API báo cáo tin tuyển dụng (Bước B8).
 */
@WebMvcTest(controllers = {JobReportController.class, AdminJobReportController.class})
@Import({SecurityConfig.class, GlobalExceptionHandler.class})
@ActiveProfiles("test")
class JobReportWebMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private JobReportService jobReportService;

    @Test
    void reportJob_asCandidate_returns201() throws Exception {
        JobReportResponse mockRes = JobReportResponse.builder()
                .id(1L)
                .jobId(100L)
                .jobTitle("Backend Intern")
                .jobStatus(JobStatus.PUBLISHED)
                .jobRiskLevel(RiskLevel.NEEDS_VERIFICATION)
                .reporterUserId(11L)
                .reasonCode(ReportReasonCode.ASKING_FOR_MONEY)
                .status(ReportStatus.OPEN)
                .createdAt(Instant.now())
                .build();

        when(jobReportService.createReport(eq(100L), eq(11L), any())).thenReturn(mockRes);

        mockMvc.perform(post("/api/jobs/100/reports")
                        .header("X-User-Id", "11")
                        .header("X-User-Role", "CANDIDATE")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"reasonCode":"ASKING_FOR_MONEY","details":"Đòi cọc phỏng vấn"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.status").value("OPEN"));
    }

    @Test
    void reportJob_asRecruiter_returns403() throws Exception {
        mockMvc.perform(post("/api/jobs/100/reports")
                        .header("X-User-Id", "20")
                        .header("X-User-Role", "RECRUITER")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"reasonCode":"FAKE_COMPANY"}
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("JOB_403"));
    }

    @Test
    void adminEndpoints_enforceAdminRole() throws Exception {
        when(jobReportService.listReportsForAdmin(ReportStatus.OPEN, 0, 20))
                .thenReturn(PageResponse.from(Page.empty()));

        mockMvc.perform(get("/api/admin/reports?status=OPEN")
                        .header("X-User-Id", "99")
                        .header("X-User-Role", "ADMIN"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true));

        mockMvc.perform(patch("/api/admin/reports/1")
                        .header("X-User-Id", "11")
                        .header("X-User-Role", "CANDIDATE")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"status":"RESOLVED","hideJob":true}
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("JOB_403"));
    }
}
