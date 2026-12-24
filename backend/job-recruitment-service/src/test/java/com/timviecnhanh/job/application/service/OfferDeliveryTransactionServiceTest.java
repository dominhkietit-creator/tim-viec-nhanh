package com.timviecnhanh.job.application.service;

import com.timviecnhanh.job.application.entity.Application;
import com.timviecnhanh.job.application.entity.ApplicationOffer;
import com.timviecnhanh.job.application.enums.ApplicationRecruitmentStage;
import com.timviecnhanh.job.application.enums.ApplicationStatus;
import com.timviecnhanh.job.application.enums.OfferStatus;
import com.timviecnhanh.job.application.repository.ApplicationHistoryRepository;
import com.timviecnhanh.job.application.repository.ApplicationOfferRepository;
import com.timviecnhanh.job.application.repository.ApplicationRepository;
import com.timviecnhanh.job.company.entity.Company;
import com.timviecnhanh.job.job.entity.Job;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

class OfferDeliveryTransactionServiceTest {
    private final ApplicationRepository applicationRepository = mock(ApplicationRepository.class);
    private final ApplicationOfferRepository offerRepository = mock(ApplicationOfferRepository.class);
    private final ApplicationHistoryRepository historyRepository = mock(ApplicationHistoryRepository.class);
    private final ApplicationHistoryWriter historyWriter = new ApplicationHistoryWriter(historyRepository);
    private final OfferDeliveryTransactionService service = new OfferDeliveryTransactionService(
            applicationRepository, offerRepository, historyWriter);

    @Test
    void replacementOfferCanBeSentWithLegacyOfferedStatus() {
        Application application = Application.builder()
                .id(10L)
                .job(Job.builder().id(5L).postedBy(20L).title("Engineer")
                        .company(Company.builder().id(8L).name("Company").build())
                        .build())
                .candidateId(30L)
                .status(ApplicationStatus.OFFERED)
                .recruitmentStage(ApplicationRecruitmentStage.INTERVIEWING)
                .build();
        ApplicationOffer offer = new ApplicationOffer();
        offer.setId(50L);
        offer.setApplication(application);
        offer.setStatus(OfferStatus.DRAFT);
        offer.setExpiresAt(Instant.now().plusSeconds(3600));

        when(applicationRepository.findForUpdateById(10L)).thenReturn(Optional.of(application));
        when(offerRepository.findForUpdateById(50L)).thenReturn(Optional.of(offer));
        when(applicationRepository.save(application)).thenReturn(application);

        OfferMailPayload payload = service.begin(10L, 50L, 20L, "candidate@example.test", "Candidate");
        assertThat(payload.recipient()).isEqualTo("candidate@example.test");
        assertThat(offer.getStatus()).isEqualTo(OfferStatus.SENDING);

        when(offerRepository.findForUpdateById(50L)).thenReturn(Optional.of(offer));
        service.markSent(10L, 50L, 20L);

        assertThat(application.getStatus()).isEqualTo(ApplicationStatus.OFFERED);
        assertThat(application.getRecruitmentStage()).isEqualTo(ApplicationRecruitmentStage.OFFERED);
        assertThat(offer.getStatus()).isEqualTo(OfferStatus.SENT);
        verify(applicationRepository, times(1)).save(application);
    }
}
