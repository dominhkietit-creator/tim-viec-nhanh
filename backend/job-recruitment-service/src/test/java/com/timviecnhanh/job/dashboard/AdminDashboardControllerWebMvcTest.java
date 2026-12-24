package com.timviecnhanh.job.dashboard;

import com.timviecnhanh.job.common.exception.GlobalExceptionHandler;
import com.timviecnhanh.job.config.SecurityConfig;
import com.timviecnhanh.job.dashboard.controller.AdminDashboardController;
import com.timviecnhanh.job.dashboard.dto.response.AdminDashboardSummaryResponse;
import com.timviecnhanh.job.dashboard.service.AdminDashboardSummaryService;
import com.timviecnhanh.job.job.dto.response.AdminJobSummaryResponse;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.util.List;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(AdminDashboardController.class)
@Import({SecurityConfig.class, GlobalExceptionHandler.class})
@ActiveProfiles("test")
class AdminDashboardControllerWebMvcTest {
    @Autowired private MockMvc mockMvc;
    @MockitoBean private AdminDashboardSummaryService summaryService;

    @Test
    void adminSummaryIsAdminOnlyAndReturnsPartialStateExplicitly() throws Exception {
        when(summaryService.getSummary()).thenReturn(new AdminDashboardSummaryResponse(
                "PARTIAL", Instant.parse("2026-12-23T00:00:00Z"),
                new AdminDashboardSummaryResponse.CompanyCounts(10, 4, 2, 1, 1, 2),
                new AdminJobSummaryResponse(20L, 3L, 4L, 6L, 5L, 1L, 3L, 2L, 4L,
                        Instant.parse("2026-12-23T00:00:00Z")),
                40L, 3L, List.of("accountsByRole", "aiUsage", "revenue")));

        mockMvc.perform(get("/api/admin/dashboard/summary")
                        .header("X-User-Id", "2005")
                        .header("X-User-Role", "RECRUITER"))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/admin/dashboard/summary")
                        .header("X-User-Id", "1")
                        .header("X-User-Role", "ADMIN"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("PARTIAL"))
                .andExpect(jsonPath("$.data.applications").value(40))
                .andExpect(jsonPath("$.data.unavailableMetrics[0]").value("accountsByRole"));
    }
}
