package com.timviecnhanh.job.dashboard;

import com.timviecnhanh.job.application.repository.ApplicationRepository;
import com.timviecnhanh.job.company.enums.VerificationStatus;
import com.timviecnhanh.job.company.repository.CompanyRepository;
import com.timviecnhanh.job.dashboard.service.AdminDashboardSummaryService;
import com.timviecnhanh.job.job.dto.response.AdminJobSummaryResponse;
import com.timviecnhanh.job.job.repository.JobRepository;
import com.timviecnhanh.job.report.enums.ReportStatus;
import com.timviecnhanh.job.report.repository.JobReportRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.Collection;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AdminDashboardSummaryServiceTest {
    @Mock private CompanyRepository companyRepository;
    @Mock private JobRepository jobRepository;
    @Mock private ApplicationRepository applicationRepository;
    @Mock private JobReportRepository reportRepository;

    private AdminDashboardSummaryService service;

    @BeforeEach
    void setUp() {
        service = new AdminDashboardSummaryService(
                companyRepository, jobRepository, applicationRepository, reportRepository);
    }

    @Test
    void summaryMarksCrossServiceMetricsUnavailableInsteadOfReportingZero() {
        when(companyRepository.countByVerificationStatus(VerificationStatus.VERIFIED)).thenReturn(3L);
        when(companyRepository.countByVerificationStatus(VerificationStatus.PENDING)).thenReturn(2L);
        when(companyRepository.countByVerificationStatus(VerificationStatus.NEEDS_ADDITIONAL_DOCUMENTS)).thenReturn(1L);
        when(companyRepository.countByVerificationStatus(VerificationStatus.REJECTED)).thenReturn(1L);
        when(companyRepository.countByVerificationStatus(VerificationStatus.UNVERIFIED)).thenReturn(4L);
        when(jobRepository.getAdminJobSummary(any(Instant.class))).thenReturn(
                new AdminJobSummaryResponse(10L, 1L, 2L, 3L, 3L, 0L, 1L, 0L, 3L, Instant.now()));
        when(applicationRepository.count()).thenReturn(20L);
        when(reportRepository.countByStatusIn(any())).thenReturn(5L);

        var result = service.getSummary();

        assertThat(result.status()).isEqualTo("PARTIAL");
        assertThat(result.companies().total()).isEqualTo(11L);
        assertThat(result.applications()).isEqualTo(20L);
        assertThat(result.openReports()).isEqualTo(5L);
        assertThat(result.unavailableMetrics()).containsExactly("accountsByRole", "aiUsage", "revenue");
        verify(reportRepository).countByStatusIn(argThat((Collection<ReportStatus> statuses) ->
                statuses.containsAll(java.util.List.of(ReportStatus.OPEN, ReportStatus.REVIEWED))));
    }
}
