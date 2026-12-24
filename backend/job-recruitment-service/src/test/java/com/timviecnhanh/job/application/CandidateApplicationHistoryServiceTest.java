package com.timviecnhanh.job.application;

import com.timviecnhanh.job.application.entity.ApplicationHistory;
import com.timviecnhanh.job.application.repository.ApplicationHistoryRepository;
import com.timviecnhanh.job.application.repository.ApplicationRepository;
import com.timviecnhanh.job.application.service.CandidateApplicationHistoryService;
import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.common.exception.ErrorCode;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;

import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

class CandidateApplicationHistoryServiceTest {
    private final ApplicationRepository applicationRepository = mock(ApplicationRepository.class);
    private final ApplicationHistoryRepository historyRepository = mock(ApplicationHistoryRepository.class);
    private final CandidateApplicationHistoryService service =
            new CandidateApplicationHistoryService(applicationRepository, historyRepository);

    @Test
    void historyRequiresOwnershipAndMapsOnlyPublicStatusFields() {
        when(applicationRepository.existsByIdAndCandidateId(10L, 30L)).thenReturn(true);
        when(historyRepository.findCandidateVisibleStatusHistory(eq(10L), eq(30L), any()))
                .thenReturn(new PageImpl<>(List.of(new ApplicationHistory(
                        null, "STATUS_CHANGED", "PENDING", "REVIEWED", null, null,
                        20L, "RECRUITER", "private reason", null, null, Instant.now())),
                        PageRequest.of(0, 20), 1));

        var result = service.list(10L, 30L, 0, 20);

        assertThat(result.getContent()).hasSize(1);
        assertThat(result.getContent().get(0).fromStatus()).isEqualTo("PENDING");
        assertThat(result.getContent().get(0).toStatus()).isEqualTo("REVIEWED");
        assertThat(result.getContent().get(0).occurredAt()).isNotNull();
    }

    @Test
    void foreignApplicationReturnsNotFoundWithoutReadingHistory() {
        when(applicationRepository.existsByIdAndCandidateId(10L, 999L)).thenReturn(false);

        assertThatThrownBy(() -> service.list(10L, 999L, 0, 20))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.APPLICATION_NOT_FOUND);
        verifyNoInteractions(historyRepository);
    }

    @Test
    void offerWithdrawalKeepsPublicStatusWithoutExposingRawAction() {
        when(applicationRepository.existsByIdAndCandidateId(10L, 30L)).thenReturn(true);
        when(historyRepository.findCandidateVisibleStatusHistory(eq(10L), eq(30L), any()))
                .thenReturn(new PageImpl<>(List.of(new ApplicationHistory(
                        null, "OFFER_WITHDRAWN", "OFFERED", "OFFERED", null, null,
                        20L, "RECRUITER", "private reason", null, null, Instant.now())),
                        PageRequest.of(0, 20), 1));

        var item = service.list(10L, 30L, 0, 20).getContent().get(0);

        assertThat(item.publicStatus()).isEqualTo("INTERVIEWING");
        assertThat(item.action()).isNull();
        assertThat(item.toString()).doesNotContain("OFFER_WITHDRAWN", "private reason");
    }
}
