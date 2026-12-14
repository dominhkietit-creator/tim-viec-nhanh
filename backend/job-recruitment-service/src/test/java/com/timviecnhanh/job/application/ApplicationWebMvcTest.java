package com.timviecnhanh.job.application;

import com.timviecnhanh.job.application.controller.CandidateApplicationController;
import com.timviecnhanh.job.application.controller.RecruiterApplicationController;
import com.timviecnhanh.job.application.dto.response.ApplicationResponse;
import com.timviecnhanh.job.application.enums.ApplicationStatus;
import com.timviecnhanh.job.application.service.ApplicationService;
import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.common.exception.GlobalExceptionHandler;
import com.timviecnhanh.job.config.SecurityConfig;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.Page;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Kiểm thử WebMvc phân quyền & validate cho API ứng tuyển (Bước B9).
 */
@WebMvcTest(controllers = {CandidateApplicationController.class, RecruiterApplicationController.class})
@Import({SecurityConfig.class, GlobalExceptionHandler.class})
@ActiveProfiles("test")
class ApplicationWebMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private ApplicationService applicationService;

    @Test
    void applyToJob_asCandidate_returns201_andInvalidCvIdReturns400() throws Exception {
        ApplicationResponse mockRes = ApplicationResponse.builder()
                .id(1L)
                .jobId(100L)
                .candidateId(11L)
                .cvId(55L)
                .status(ApplicationStatus.PENDING)
                .appliedAt(Instant.now())
                .build();
        when(applicationService.applyToJob(eq(100L), eq(11L), any())).thenReturn(mockRes);

        mockMvc.perform(post("/api/jobs/100/apply")
                        .header("X-User-Id", "11")
                        .header("X-User-Role", "CANDIDATE")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"cvId":55,"coverLetter":"Xin ứng tuyển"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.status").value("PENDING"));

        mockMvc.perform(post("/api/jobs/100/apply")
                        .header("X-User-Id", "11")
                        .header("X-User-Role", "CANDIDATE")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"cvId":-1}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("JOB_400_VALIDATION"));
    }

    @Test
    void applyToJob_asRecruiter_returns403() throws Exception {
        mockMvc.perform(post("/api/jobs/100/apply")
                        .header("X-User-Id", "20")
                        .header("X-User-Role", "RECRUITER")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"cvId":55}
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("JOB_403"));
    }

    @Test
    void recruiterApplicationEndpoints_enforceRecruiterRole() throws Exception {
        when(applicationService.listJobApplicationsForRecruiter(100L, 20L, 0, 20))
                .thenReturn(PageResponse.from(Page.empty()));

        mockMvc.perform(get("/api/recruiter/jobs/100/applications")
                        .header("X-User-Id", "20")
                        .header("X-User-Role", "RECRUITER"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true));

        mockMvc.perform(patch("/api/applications/1/status")
                        .header("X-User-Id", "11")
                        .header("X-User-Role", "CANDIDATE")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"status":"REVIEWED"}
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("JOB_403"));
    }
}
