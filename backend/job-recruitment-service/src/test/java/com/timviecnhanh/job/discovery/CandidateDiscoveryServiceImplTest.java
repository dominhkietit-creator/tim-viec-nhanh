package com.timviecnhanh.job.discovery;

import com.timviecnhanh.job.client.ExternalServiceGateway;
import com.timviecnhanh.job.client.dto.DiscoverableCandidateDTO;
import com.timviecnhanh.job.client.dto.SubscriptionQuotaDTO;
import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.common.exception.ErrorCode;
import com.timviecnhanh.job.company.entity.Company;
import com.timviecnhanh.job.company.enums.VerificationStatus;
import com.timviecnhanh.job.company.repository.CompanyRepository;
import com.timviecnhanh.job.discovery.dto.response.CandidateDiscoveryResponse;
import com.timviecnhanh.job.discovery.repository.CandidateAccessLogRepository;
import com.timviecnhanh.job.discovery.service.impl.CandidateDiscoveryServiceImpl;
import com.timviecnhanh.job.job.enums.JobStatus;
import com.timviecnhanh.job.job.repository.JobRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/**
 * Kiểm thử đơn vị cho Candidate Discovery, chống crawl và hạn mức B2B (Bước B11 / UC-04).
 */
@ExtendWith(MockitoExtension.class)
class CandidateDiscoveryServiceImplTest {

    @Test
    void cvSummaryMustBelongToRequestedCandidate() {
        when(companyRepository.findByOwnerUserId(20L)).thenReturn(Optional.of(verifiedCompany()));
        when(jobRepository.existsByCompanyIdAndStatus(10L, JobStatus.PUBLISHED)).thenReturn(true);
        when(externalServiceGateway.getRecruiterQuota(20L)).thenReturn(
                SubscriptionQuotaDTO.builder().maxCandidateDiscoveryViews(30).build());
        when(externalServiceGateway.getCvSummary(99L)).thenReturn(
                com.timviecnhanh.job.client.dto.CvSummaryDTO.builder().cvId(99L).candidateId(1002L).build());
        assertThatThrownBy(() -> discoveryService.viewCandidateCvSummary(20L,1001L,99L,"127.0.0.1"))
                .isInstanceOf(BusinessException.class)
                .extracting(e -> ((BusinessException)e).getErrorCode()).isEqualTo(ErrorCode.FORBIDDEN);
        verify(accessLogRepository,never()).save(any());
    }

    @Mock
    private CompanyRepository companyRepository;

    @Mock
    private JobRepository jobRepository;

    @Mock
    private CandidateAccessLogRepository accessLogRepository;

    @Mock
    private ExternalServiceGateway externalServiceGateway;

    @InjectMocks
    private CandidateDiscoveryServiceImpl discoveryService;

    private Company verifiedCompany() {
        return Company.builder()
                .id(10L)
                .ownerUserId(20L)
                .name("FPT Software")
                .verificationStatus(VerificationStatus.VERIFIED)
                .build();
    }

    @Test
    void discover_unverifiedCompany_throws403CompanyNotVerified() {
        Company unverified = Company.builder()
                .id(10L)
                .ownerUserId(20L)
                .verificationStatus(VerificationStatus.PENDING)
                .build();
        when(companyRepository.findByOwnerUserId(20L)).thenReturn(Optional.of(unverified));

        assertThatThrownBy(() -> discoveryService.discoverCandidates(20L, null, null, null, null, 0, 20, "127.0.0.1"))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.COMPANY_NOT_VERIFIED);
    }

    @Test
    void discover_noPublishedJob_throws403Forbidden() {
        when(companyRepository.findByOwnerUserId(20L)).thenReturn(Optional.of(verifiedCompany()));
        when(jobRepository.existsByCompanyIdAndStatus(10L, JobStatus.PUBLISHED)).thenReturn(false);

        assertThatThrownBy(() -> discoveryService.discoverCandidates(20L, null, null, null, null, 0, 20, "127.0.0.1"))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.FORBIDDEN);
    }

    @Test
    void discover_rateLimitExceeded_throws429() {
        when(companyRepository.findByOwnerUserId(20L)).thenReturn(Optional.of(verifiedCompany()));
        when(jobRepository.existsByCompanyIdAndStatus(10L, JobStatus.PUBLISHED)).thenReturn(true);
        when(accessLogRepository.countByRecruiterIdAndAccessedAtAfter(eq(20L), any())).thenReturn(30L);

        assertThatThrownBy(() -> discoveryService.discoverCandidates(20L, null, null, null, null, 0, 20, "127.0.0.1"))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.DISCOVERY_RATE_LIMIT_EXCEEDED);
    }

    @Test
    void discover_monthlyQuotaExceeded_throws403QuotaExceeded() {
        when(companyRepository.findByOwnerUserId(20L)).thenReturn(Optional.of(verifiedCompany()));
        when(jobRepository.existsByCompanyIdAndStatus(10L, JobStatus.PUBLISHED)).thenReturn(true);
        when(accessLogRepository.countByRecruiterIdAndAccessedAtAfter(eq(20L), any())).thenReturn(5L);
        when(externalServiceGateway.getRecruiterQuota(20L)).thenReturn(
                SubscriptionQuotaDTO.builder().planCode("RECRUITER_BASIC").maxCandidateDiscoveryViews(30).build());
        when(accessLogRepository.countDistinctCandidatesViewedSince(eq(20L), any())).thenReturn(30L);

        assertThatThrownBy(() -> discoveryService.discoverCandidates(20L, null, null, null, null, 0, 20, "127.0.0.1"))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.DISCOVERY_QUOTA_EXCEEDED);
    }

    @Test
    void discover_verifiedAndWithinQuota_returnsAnonymousCandidatesAndSavesAuditLogs() {
        when(companyRepository.findByOwnerUserId(20L)).thenReturn(Optional.of(verifiedCompany()));
        when(jobRepository.existsByCompanyIdAndStatus(10L, JobStatus.PUBLISHED)).thenReturn(true);
        when(accessLogRepository.countByRecruiterIdAndAccessedAtAfter(eq(20L), any())).thenReturn(0L);
        when(externalServiceGateway.getRecruiterQuota(20L)).thenReturn(
                SubscriptionQuotaDTO.builder().planCode("RECRUITER_BASIC").maxCandidateDiscoveryViews(30).build());
        when(accessLogRepository.countDistinctCandidatesViewedSince(eq(20L), any())).thenReturn(28L);

        List<DiscoverableCandidateDTO> candidates = List.of(
                DiscoverableCandidateDTO.builder().candidateId(1001L).university("HITC").build(),
                DiscoverableCandidateDTO.builder().candidateId(1002L).university("UIT").build(),
                DiscoverableCandidateDTO.builder().candidateId(1003L).university("HUST").build()
        );
        when(externalServiceGateway.searchDiscoverableCandidates(null, null, null, null, 0, 20))
                .thenReturn(candidates);

        // 1001 chưa xem (29/30), 1002 đã xem rồi (vẫn 29/30), 1003 chưa xem (30/30)
        when(accessLogRepository.existsByRecruiterIdAndCandidateIdAndAccessedAtAfter(eq(20L), eq(1001L), any()))
                .thenReturn(false);
        when(accessLogRepository.existsByRecruiterIdAndCandidateIdAndAccessedAtAfter(eq(20L), eq(1002L), any()))
                .thenReturn(true);
        when(accessLogRepository.existsByRecruiterIdAndCandidateIdAndAccessedAtAfter(eq(20L), eq(1003L), any()))
                .thenReturn(false);

        CandidateDiscoveryResponse res = discoveryService.discoverCandidates(
                20L, null, null, null, null, 0, 20, "10.0.0.1, 192.168.1.1");

        assertThat(res.getCandidates()).hasSize(3);
        assertThat(res.getDistinctCandidatesViewedThisMonth()).isEqualTo(30);
        assertThat(res.getRemainingViewsThisMonth()).isZero();
        verify(accessLogRepository).saveAll(argThat(iterable -> {
            int count = 0;
            for (var item : iterable) {
                assertThat(item.getIpAddress()).isEqualTo("10.0.0.1");
                count++;
            }
            return count == 3;
        }));
    }
}
