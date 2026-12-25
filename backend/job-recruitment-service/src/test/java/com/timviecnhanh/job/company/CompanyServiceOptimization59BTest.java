package com.timviecnhanh.job.company;

import com.timviecnhanh.job.company.dto.response.CompanyTrustSignalsResponse;
import com.timviecnhanh.job.company.dto.response.CompanyVerificationStatsResponse;
import com.timviecnhanh.job.company.entity.Company;
import com.timviecnhanh.job.company.enums.VerificationAction;
import com.timviecnhanh.job.company.enums.VerificationStatus;
import com.timviecnhanh.job.company.repository.CompanyAssetRepository;
import com.timviecnhanh.job.company.repository.CompanyRepository;
import com.timviecnhanh.job.company.repository.CompanyVerificationHistoryRepository;
import com.timviecnhanh.job.company.service.impl.CompanyServiceImpl;
import com.timviecnhanh.job.job.entity.Job;
import com.timviecnhanh.job.job.enums.JobStatus;
import com.timviecnhanh.job.job.repository.JobRepository;
import com.timviecnhanh.job.notification.service.NotificationService;
import com.timviecnhanh.job.report.enums.ReportStatus;
import com.timviecnhanh.job.report.repository.JobReportRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;
import java.util.stream.IntStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CompanyServiceOptimization59BTest {

    @Mock private CompanyRepository companyRepository;
    @Mock private CompanyVerificationHistoryRepository verificationHistoryRepository;
    @Mock private CompanyAssetRepository companyAssetRepository;
    @Mock private JobRepository jobRepository;
    @Mock private JobReportRepository jobReportRepository;
    @Mock private NotificationService notificationService;

    @InjectMocks
    private CompanyServiceImpl companyService;

    @Test
    void getTrustSignalsUsesSingleAggregateQueryInsteadOfNPlusOneForFiftyJobs() {
        Company company = new Company();
        company.setId(42L);
        company.setOwnerUserId(100L);
        company.setName("Demo Studio");
        company.setVerificationStatus(VerificationStatus.VERIFIED);

        List<Job> fiftyJobs = IntStream.rangeClosed(1, 50)
                .mapToObj(i -> {
                    Job j = new Job();
                    j.setId((long) i);
                    j.setStatus(i <= 2 ? JobStatus.HIDDEN : JobStatus.PUBLISHED);
                    return j;
                })
                .toList();

        when(companyRepository.findByOwnerUserId(100L)).thenReturn(Optional.of(company));
        when(verificationHistoryRepository.countByCompanyIdAndAction(42L, VerificationAction.REJECTED)).thenReturn(0L);
        when(verificationHistoryRepository.countByCompanyIdAndAction(42L, VerificationAction.REVOKED)).thenReturn(0L);
        when(jobRepository.findAllByCompanyId(42L)).thenReturn(fiftyJobs);
        when(jobReportRepository.countByCompanyIdAndStatus(42L, ReportStatus.OPEN)).thenReturn(3L);

        CompanyTrustSignalsResponse result = companyService.getTrustSignals(100L);

        assertThat(result.openJobReports()).isEqualTo(3L);
        assertThat(result.hiddenOrRejectedJobs()).isEqualTo(2L);
        assertThat(result.hasCriticalSignal()).isTrue();
        verify(jobReportRepository, times(1)).countByCompanyIdAndStatus(42L, ReportStatus.OPEN);
        verify(jobReportRepository, never()).countByJobIdAndStatus(anyLong(), any());
    }

    @Test
    void getVerificationStatsIncludesUnverifiedStatusForConsistentAdminCounts() {
        when(companyRepository.countByVerificationStatus(VerificationStatus.PENDING)).thenReturn(13L);
        when(companyRepository.countByVerificationStatus(VerificationStatus.NEEDS_ADDITIONAL_DOCUMENTS)).thenReturn(0L);
        when(companyRepository.countByVerificationStatus(VerificationStatus.VERIFIED)).thenReturn(2L);
        when(companyRepository.countByVerificationStatus(VerificationStatus.REJECTED)).thenReturn(2L);
        when(companyRepository.countByVerificationStatus(VerificationStatus.UNVERIFIED)).thenReturn(1L);
        when(verificationHistoryRepository.countByAction(VerificationAction.REVOKED)).thenReturn(0L);

        CompanyVerificationStatsResponse stats = companyService.getVerificationStats();

        assertThat(stats.pending()).isEqualTo(13L);
        assertThat(stats.needsAdditionalDocuments()).isEqualTo(0L);
        assertThat(stats.approved()).isEqualTo(2L);
        assertThat(stats.rejected()).isEqualTo(2L);
        assertThat(stats.unverified()).isEqualTo(1L);
        assertThat(stats.pending() + stats.needsAdditionalDocuments() + stats.approved() + stats.rejected() + stats.unverified())
                .isEqualTo(18L);
    }
}
