package com.timviecnhanh.job.discovery;

import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.common.exception.GlobalExceptionHandler;
import com.timviecnhanh.job.config.SecurityConfig;
import com.timviecnhanh.job.discovery.controller.AdminAccessLogController;
import com.timviecnhanh.job.discovery.controller.RecruiterDiscoveryController;
import com.timviecnhanh.job.discovery.dto.response.CandidateDiscoveryResponse;
import com.timviecnhanh.job.discovery.service.CandidateDiscoveryService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.Page;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Kiểm thử WebMvc phân quyền cho Candidate Discovery và Audit Logs (Bước B11).
 */
@WebMvcTest(controllers = {RecruiterDiscoveryController.class, AdminAccessLogController.class})
@Import({SecurityConfig.class, GlobalExceptionHandler.class})
@ActiveProfiles("test")
class DiscoveryWebMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private CandidateDiscoveryService discoveryService;

    @Test
    void recruiterDiscovery_enforcesRecruiterRole() throws Exception {
        when(discoveryService.discoverCandidates(eq(20L), any(), any(), any(), any(),
                        isNull(), isNull(), isNull(), eq("updatedAt"), eq(0), eq(20), any()))
                .thenReturn(CandidateDiscoveryResponse.builder()
                        .planCode("RECRUITER_BASIC")
                        .monthlyQuotaLimit(30)
                        .distinctCandidatesViewedThisMonth(1)
                        .remainingViewsThisMonth(29)
                        .candidates(List.of())
                        .build());

        mockMvc.perform(get("/api/recruiter/discovery")
                        .header("X-User-Id", "20")
                        .header("X-User-Role", "RECRUITER"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.planCode").value("RECRUITER_BASIC"));

        mockMvc.perform(get("/api/recruiter/discovery")
                        .header("X-User-Id", "11")
                        .header("X-User-Role", "CANDIDATE"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("JOB_403"));
    }

    @Test
    void adminAccessLogs_enforcesAdminRole() throws Exception {
        when(discoveryService.listAccessLogsForAdmin(null, 0, 20))
                .thenReturn(PageResponse.from(Page.empty()));

        mockMvc.perform(get("/api/admin/access-logs")
                        .header("X-User-Id", "99")
                        .header("X-User-Role", "ADMIN"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true));

        mockMvc.perform(get("/api/admin/access-logs")
                        .header("X-User-Id", "20")
                        .header("X-User-Role", "RECRUITER"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("JOB_403"));
    }
}
