package com.timviecnhanh.job.discovery;

import com.timviecnhanh.job.client.ExternalServiceGateway;
import com.timviecnhanh.job.client.dto.DiscoverableCandidateDTO;
import com.timviecnhanh.job.client.dto.CandidateDiscoveryPageDTO;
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
        when(companyRepository.findForDiscoveryByOwnerUserId(20L)).thenReturn(Optional.of(verifiedCompany()));
        when(jobRepository.hasOpenJob(eq(10L), eq(JobStatus.PUBLISHED), any())).thenReturn(true);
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
    void skillFilterReturnsExplicitUnavailableInsteadOfFalseEmptyPage() {
        assertThatThrownBy(() -> discoveryService.discoverCandidates(
                20L,null,null,null,null,null,null,"1","updatedAt",0,20,"127.0.0.1"))
                .isInstanceOf(BusinessException.class)
                .extracting(ex->((BusinessException)ex).getErrorCode())
                .isEqualTo(ErrorCode.DISCOVERY_SKILL_FILTER_UNAVAILABLE);
    }

    @Test
    void discover_unverifiedCompany_throws403CompanyNotVerified() {
        Company unverified = Company.builder()
                .id(10L)
                .ownerUserId(20L)
                .verificationStatus(VerificationStatus.PENDING)
                .build();
        when(companyRepository.findForDiscoveryByOwnerUserId(20L)).thenReturn(Optional.of(unverified));

        assertThatThrownBy(() -> discoveryService.discoverCandidates(20L, null, null, null, null, 0, 20, "127.0.0.1"))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.COMPANY_NOT_VERIFIED);
    }

    @Test
    void discover_noPublishedJob_throws403Forbidden() {
        when(companyRepository.findForDiscoveryByOwnerUserId(20L)).thenReturn(Optional.of(verifiedCompany()));
        when(jobRepository.hasOpenJob(eq(10L), eq(JobStatus.PUBLISHED), any())).thenReturn(false);

        assertThatThrownBy(() -> discoveryService.discoverCandidates(20L, null, null, null, null, 0, 20, "127.0.0.1"))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.DISCOVERY_ACCESS_DENIED);
    }

    @Test
    void discover_rateLimitExceeded_throws429() {
        when(companyRepository.findForDiscoveryByOwnerUserId(20L)).thenReturn(Optional.of(verifiedCompany()));
        when(jobRepository.hasOpenJob(eq(10L), eq(JobStatus.PUBLISHED), any())).thenReturn(true);
        when(accessLogRepository.countByRecruiterIdAndAccessedAtAfter(eq(20L), any())).thenReturn(30L);

        assertThatThrownBy(() -> discoveryService.discoverCandidates(20L, null, null, null, null, 0, 20, "127.0.0.1"))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.DISCOVERY_RATE_LIMIT_EXCEEDED);
    }

    @Test
    void discover_monthlyQuotaExceeded_throws403QuotaExceeded() {
        when(companyRepository.findForDiscoveryByOwnerUserId(20L)).thenReturn(Optional.of(verifiedCompany()));
        when(jobRepository.hasOpenJob(eq(10L), eq(JobStatus.PUBLISHED), any())).thenReturn(true);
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
    void discover_zeroPlanAllowanceIsFeatureNotIncluded() {
        when(companyRepository.findForDiscoveryByOwnerUserId(20L)).thenReturn(Optional.of(verifiedCompany()));
        when(jobRepository.hasOpenJob(eq(10L), eq(JobStatus.PUBLISHED), any())).thenReturn(true);
        when(externalServiceGateway.getRecruiterQuota(20L)).thenReturn(
                SubscriptionQuotaDTO.builder().planCode("FREE_RECRUITER")
                        .maxCandidateDiscoveryViews(0).build());

        assertThatThrownBy(() -> discoveryService.discoverCandidates(
                20L, null, null, null, null, 0, 20, "127.0.0.1"))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.DISCOVERY_FEATURE_NOT_INCLUDED);
        verify(accessLogRepository, never()).countDistinctCandidatesViewedSince(anyLong(), any());
        verify(externalServiceGateway, never()).searchDiscoverableCandidates(any(), any(), any(), any(), anyInt(), anyInt());
    }

    @Test
    void discoverExpiredSubscriptionIsReportedBeforeFeatureOrQuota() {
        when(companyRepository.findForDiscoveryByOwnerUserId(20L)).thenReturn(Optional.of(verifiedCompany()));
        when(jobRepository.hasOpenJob(eq(10L), eq(JobStatus.PUBLISHED), any())).thenReturn(true);
        when(externalServiceGateway.getRecruiterQuota(20L)).thenReturn(
                SubscriptionQuotaDTO.builder().planCode("FREE_RECRUITER")
                        .subscriptionExpired(true).maxCandidateDiscoveryViews(0).build());

        assertThatThrownBy(() -> discoveryService.discoverCandidates(
                20L, null, null, null, null, 0, 20, "127.0.0.1"))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.SUBSCRIPTION_EXPIRED);
    }

    @Test
    void discover_verifiedAndWithinQuota_returnsAnonymousCandidatesAndSavesAuditLogs() {
        when(companyRepository.findForDiscoveryByOwnerUserId(20L)).thenReturn(Optional.of(verifiedCompany()));
        when(jobRepository.hasOpenJob(eq(10L), eq(JobStatus.PUBLISHED), any())).thenReturn(true);
        when(accessLogRepository.countByRecruiterIdAndAccessedAtAfter(eq(20L), any())).thenReturn(0L);
        when(externalServiceGateway.getRecruiterQuota(20L)).thenReturn(
                SubscriptionQuotaDTO.builder().planCode("RECRUITER_BASIC").maxCandidateDiscoveryViews(30).build());
        when(accessLogRepository.countDistinctCandidatesViewedSince(eq(20L), any())).thenReturn(28L);

        List<DiscoverableCandidateDTO> candidates = List.of(
                DiscoverableCandidateDTO.builder().candidateId(1001L).university("HITC").build(),
                DiscoverableCandidateDTO.builder().candidateId(1002L).university("UIT").build(),
                DiscoverableCandidateDTO.builder().candidateId(1003L).university("HUST").build()
        );
        when(externalServiceGateway.searchDiscoverableCandidates(
                null,null,null,null,null,null,null,"updatedAt",0,20))
                .thenReturn(new CandidateDiscoveryPageDTO(candidates,0,20,candidates.size(),1));

        // 1001 chưa xem (29/30), 1002 đã xem rồi (vẫn 29/30), 1003 chưa xem (30/30)
        when(accessLogRepository.viewedIds(eq(20L), eq(List.of(1001L, 1002L, 1003L)), any()))
                .thenReturn(List.of(1002L));

        when(externalServiceGateway.primaryCvIds(List.of(1001L,1002L,1003L)))
                .thenReturn(java.util.Map.of(1003L, 9003L, 1001L, 9001L));
        CandidateDiscoveryResponse res = discoveryService.discoverCandidates(
                20L, null, null, null, null, 0, 20, "10.0.0.1, 192.168.1.1");

        assertThat(res.getCandidates()).extracting(DiscoverableCandidateDTO::getPrimaryCvId)
                .containsExactly(9001L, null, 9003L);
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

    @Test
    void onlyOneResultWhenWindowHasOneViewLeft() {
        when(companyRepository.findForDiscoveryByOwnerUserId(20L)).thenReturn(Optional.of(verifiedCompany()));
        when(jobRepository.hasOpenJob(eq(10L), eq(JobStatus.PUBLISHED), any())).thenReturn(true);
        when(accessLogRepository.countByRecruiterIdAndAccessedAtAfter(eq(20L), any())).thenReturn(29L);
        when(externalServiceGateway.getRecruiterQuota(20L)).thenReturn(
                SubscriptionQuotaDTO.builder().maxCandidateDiscoveryViews(100).build());
        var windowCandidates=List.of(DiscoverableCandidateDTO.builder().candidateId(1001L).build(),
                                    DiscoverableCandidateDTO.builder().candidateId(1002L).build());
        when(externalServiceGateway.searchDiscoverableCandidates(
                null,null,null,null,null,null,null,"updatedAt",0,20))
                .thenReturn(new CandidateDiscoveryPageDTO(windowCandidates,0,20,2,1));
        when(externalServiceGateway.primaryCvIds(List.of(1001L))).thenReturn(java.util.Map.of(1001L, 7001L));
        var result = discoveryService.discoverCandidates(20L, null, null, null, null, 0, 20, null);
        assertThat(result.getCandidates().get(0).getPrimaryCvId()).isEqualTo(7001L);
        verify(externalServiceGateway).primaryCvIds(List.of(1001L));
        assertThat(result.getCandidates()).hasSize(1);
        assertThat(result.getRemainingViewsThisMonth()).isEqualTo(99);
        verify(accessLogRepository).saveAll(argThat(items -> items.spliterator().getExactSizeIfKnown() == 1));
    }

    @Test
    void revokedQuotaBlocksPreviouslySeenCvBeforeFetchingSummary() {
        when(companyRepository.findForDiscoveryByOwnerUserId(20L)).thenReturn(Optional.of(verifiedCompany()));
        when(jobRepository.hasOpenJob(eq(10L), eq(JobStatus.PUBLISHED), any())).thenReturn(true);
        when(externalServiceGateway.getRecruiterQuota(20L)).thenReturn(
                SubscriptionQuotaDTO.builder().maxCandidateDiscoveryViews(0).build());
        assertThatThrownBy(() -> discoveryService.viewCandidateCvSummary(20L,1001L,99L,null))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode()).isEqualTo(ErrorCode.DISCOVERY_FEATURE_NOT_INCLUDED);
        verify(externalServiceGateway, never()).getCvSummary(any());
        verify(accessLogRepository, never()).viewedIds(any(), any(), any());
    }
}
