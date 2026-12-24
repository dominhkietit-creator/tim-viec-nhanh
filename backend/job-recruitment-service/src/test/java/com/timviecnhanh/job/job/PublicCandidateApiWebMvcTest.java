package com.timviecnhanh.job.job;

import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.common.exception.GlobalExceptionHandler;
import com.timviecnhanh.job.company.controller.PublicCompanyController;
import com.timviecnhanh.job.company.dto.response.PublicCompanyResponse;
import com.timviecnhanh.job.company.service.PublicCompanyService;
import com.timviecnhanh.job.config.SecurityConfig;
import com.timviecnhanh.job.job.controller.PublicJobController;
import com.timviecnhanh.job.job.dto.response.JobResponse;
import com.timviecnhanh.job.job.dto.response.PublicJobResponse;
import com.timviecnhanh.job.job.enums.JobStatus;
import com.timviecnhanh.job.job.service.JobQueryService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = {PublicJobController.class, PublicCompanyController.class})
@Import({SecurityConfig.class, GlobalExceptionHandler.class})
@ActiveProfiles("test")
class PublicCandidateApiWebMvcTest {
    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private JobQueryService jobQueryService;

    @MockitoBean
    private PublicCompanyService publicCompanyService;

    @Test
    void publicJobSearchIsAnonymousAndPassesCandidateFilters() throws Exception {
        when(jobQueryService.searchPublishedJobs(any())).thenReturn(PageResponse.from(
                new org.springframework.data.domain.PageImpl<>(List.of())));

        mockMvc.perform(get("/api/jobs")
                        .param("industry", "Software")
                        .param("salaryMin", "10000000")
                        .param("salaryMax", "30000000")
                        .param("experienceMinMonths", "6")
                        .param("experienceMaxMonths", "36")
                        .param("postedWithinDays", "30")
                        .param("workType", "HYBRID"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content").isArray());

        verify(jobQueryService).searchPublishedJobs(org.mockito.ArgumentMatchers.argThat(criteria ->
                criteria.industry().equals("Software")
                        && criteria.salaryMin() == 10_000_000
                        && criteria.salaryMax() == 30_000_000
                        && criteria.experienceMinMonths() == 6
                        && criteria.experienceMaxMonths() == 36
                        && criteria.postedWithinDays() == 30));
    }

    @Test
    void publicJobDetailOmitsRecruiterAndModerationFields() throws Exception {
        when(jobQueryService.getPublishedJobBySlug("public-job")).thenReturn(JobResponse.builder()
                .id(1L)
                .companyId(2L)
                .companyName("Public Company")
                .postedBy(99L)
                .title("Public Job")
                .slug("public-job")
                .status(JobStatus.PUBLISHED)
                .rejectionReason("internal reason")
                .moderationAction("APPROVED")
                .moderatedAt(java.time.Instant.parse("2026-01-01T00:00:00Z"))
                .sourceUrl("https://private.example.test")
                .version(4)
                .build());

        mockMvc.perform(get("/api/jobs/public-job"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.title").value("Public Job"))
                .andExpect(jsonPath("$.data.companyVerified").value(false))
                .andExpect(jsonPath("$.data.postedBy").doesNotExist())
                .andExpect(jsonPath("$.data.rejectionReason").doesNotExist())
                .andExpect(jsonPath("$.data.moderationAction").doesNotExist())
                .andExpect(jsonPath("$.data.moderatedAt").doesNotExist())
                .andExpect(jsonPath("$.data.sourceUrl").doesNotExist())
                .andExpect(jsonPath("$.data.version").doesNotExist());
    }

    @Test
    void publicCompanyDirectoryIsAnonymousAndUsesPublicDto() throws Exception {
        when(publicCompanyService.search(null, null, 0, 20)).thenReturn(PageResponse.from(
                new org.springframework.data.domain.PageImpl<>(List.of(
                        new PublicCompanyResponse(2L, "Public Company", null, null, null,
                                "Software", "1-10", "TP.HCM", null, null, null, true)))));

        mockMvc.perform(get("/api/companies/public"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].name").value("Public Company"))
                .andExpect(jsonPath("$.data.content[0].verified").value(true))
                .andExpect(jsonPath("$.data.content[0].taxCode").doesNotExist())
                .andExpect(jsonPath("$.data.content[0].recruitmentContactEmail").doesNotExist());
    }
}
