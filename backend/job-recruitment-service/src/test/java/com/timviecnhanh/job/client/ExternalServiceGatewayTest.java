package com.timviecnhanh.job.client;

import com.timviecnhanh.job.client.dto.CandidateContactDTO;
import com.timviecnhanh.job.client.dto.DiscoverableCandidateDTO;
import com.timviecnhanh.job.client.dto.SubscriptionQuotaDTO;
import com.timviecnhanh.job.client.dto.CvSnapshotDTO;
import com.timviecnhanh.job.client.feign.AuthUserFeignClient;
import com.timviecnhanh.job.client.feign.CvFeignClient;
import com.timviecnhanh.job.client.feign.SubscriptionFeignClient;
import com.timviecnhanh.job.common.dto.ApiResponse;
import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.common.exception.ErrorCode;
import feign.FeignException;
import feign.Request;
import feign.RequestTemplate;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

/**
 * Kiểm thử đơn vị cho {@link FeignExternalServiceGateway} (fallback 503/404)
 * và {@link StubExternalServiceGateway} (chế độ dev-stub độc lập) — Bước B10.
 */
@ExtendWith(MockitoExtension.class)
class ExternalServiceGatewayTest {

    @Mock
    private SubscriptionFeignClient subscriptionFeignClient;

    @Mock
    private AuthUserFeignClient authUserFeignClient;

    @Mock
    private CvFeignClient cvFeignClient;

    @InjectMocks
    private FeignExternalServiceGateway feignGateway;

    private Request dummyRequest() {
        return Request.create(Request.HttpMethod.GET, "http://localhost:8081/internal/test",
                Collections.emptyMap(), null, StandardCharsets.UTF_8, new RequestTemplate());
    }

    @Test
    void feignGateway_getRecruiterQuota_success() {
        SubscriptionQuotaDTO quota = SubscriptionQuotaDTO.builder()
                .userId(20L)
                .planCode("RECRUITER_BASIC")
                .maxCandidateDiscoveryViews(30)
                .activePaidPlan(true)
                .build();
        when(subscriptionFeignClient.getUserQuota(20L, "RECRUITER"))
                .thenReturn(ApiResponse.ok(quota));

        SubscriptionQuotaDTO result = feignGateway.getRecruiterQuota(20L);

        assertThat(result.getPlanCode()).isEqualTo("RECRUITER_BASIC");
        assertThat(result.getMaxCandidateDiscoveryViews()).isEqualTo(30);
    }

    @Test
    void feignGateway_upstreamUnavailable_throws503() {
        when(subscriptionFeignClient.getUserQuota(20L, "RECRUITER"))
                .thenThrow(new FeignException.ServiceUnavailable("down", dummyRequest(), null, null));

        assertThatThrownBy(() -> feignGateway.getRecruiterQuota(20L))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.SUBSCRIPTION_SERVICE_UNAVAILABLE);
    }

    @Test
    void feignGateway_candidateNotFound_throws404() {
        when(authUserFeignClient.getCandidateContact(999L))
                .thenThrow(new FeignException.NotFound("not found", dummyRequest(), null, null));

        assertThatThrownBy(() -> feignGateway.getCandidateContact(999L))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.RESOURCE_NOT_FOUND);
    }

    @Test
    void stubGateway_returnsRealisticDataAndFiltersCorrectly() {
        StubExternalServiceGateway stub = new StubExternalServiceGateway();

        SubscriptionQuotaDTO quota = stub.getRecruiterQuota(20L);
        assertThat(quota.isActivePaidPlan()).isTrue();
        assertThat(quota.getMaxCandidateDiscoveryViews()).isEqualTo(30);

        List<DiscoverableCandidateDTO> javaCandidates = stub.searchDiscoverableCandidates(
                null, "Hồ Chí Minh", null, "Java", 0, 20);
        assertThat(javaCandidates).hasSize(1);
        assertThat(javaCandidates.get(0).getCandidateId()).isEqualTo(1001L);

        CandidateContactDTO contact = stub.getCandidateContact(1001L);
        assertThat(contact.getEmail()).contains("1001");
    }

    @Test
    void checksOnlyCvOwnershipWithoutFetchingTheSummary() {
        when(cvFeignClient.belongsTo(99L, 5L)).thenReturn(ApiResponse.ok(true));
        when(cvFeignClient.belongsTo(99L, 6L)).thenReturn(ApiResponse.ok(false));
        assertThat(feignGateway.ownsCv(5L, 99L)).isTrue();
        assertThat(feignGateway.ownsCv(6L, 99L)).isFalse();
    }

    @Test
    void missingOwnershipResponseCannotAuthorizeApplication() {
        assertThatThrownBy(() -> feignGateway.ownsCv(5L, 99L)).isInstanceOf(BusinessException.class);
    }

    @Test
    void rejectsCvIdsOutsideTheRequestedPageAndDuplicateOwnership() {
        var ids = List.of(1001L,1002L);
        when(cvFeignClient.primaryIds(ids)).thenReturn(ApiResponse.ok(java.util.Map.of(1003L, 9L)))
                .thenReturn(ApiResponse.ok(java.util.Map.of(1001L, 8L, 1002L, 8L)));
        assertThatThrownBy(() -> feignGateway.primaryCvIds(ids)).isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> feignGateway.primaryCvIds(ids)).isInstanceOf(BusinessException.class);
    }

    @Test
    void cvSnapshotMapsVersionConflictToSpecific409Code() {
        when(cvFeignClient.getApplicationSnapshot(99L,5L,1))
                .thenThrow(new FeignException.Conflict("stale", dummyRequest(), null, null));

        assertThatThrownBy(() -> feignGateway.getCvSnapshot(99L,5L,1))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.CV_VERSION_CONFLICT);
    }

    @Test
    void cvSnapshotMapsMissingCvToSpecific404Code() {
        when(cvFeignClient.getApplicationSnapshot(99L,5L,null))
                .thenThrow(new FeignException.NotFound("missing", dummyRequest(), null, null));

        assertThatThrownBy(() -> feignGateway.getCvSnapshot(99L,5L,null))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.CV_NOT_FOUND);
    }
}
