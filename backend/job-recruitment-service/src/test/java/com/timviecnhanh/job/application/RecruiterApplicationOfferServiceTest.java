package com.timviecnhanh.job.application;

import com.timviecnhanh.job.application.dto.request.CreateApplicationOfferRequest;
import com.timviecnhanh.job.application.dto.request.RecordOfferResponseRequest;
import com.timviecnhanh.job.application.dto.request.WithdrawApplicationOfferRequest;
import com.timviecnhanh.job.application.dto.request.RespondCandidateOfferRequest;
import com.timviecnhanh.job.notification.service.NotificationService;
import com.timviecnhanh.job.application.dto.response.CandidateOfferResponse;
import com.timviecnhanh.job.application.entity.Application;
import com.timviecnhanh.job.application.entity.ApplicationOffer;
import com.timviecnhanh.job.application.enums.ApplicationRecruitmentStage;
import com.timviecnhanh.job.application.enums.ApplicationStatus;
import com.timviecnhanh.job.application.enums.OfferResponseSource;
import com.timviecnhanh.job.application.enums.OfferStatus;
import com.timviecnhanh.job.application.repository.ApplicationOfferRepository;
import com.timviecnhanh.job.application.repository.ApplicationRepository;
import com.timviecnhanh.job.application.service.ApplicationHistoryWriter;
import com.timviecnhanh.job.application.service.OfferDeliveryTransactionService;
import com.timviecnhanh.job.application.service.OfferMailDeliveryService;
import com.timviecnhanh.job.application.service.RecruiterApplicationOfferService;
import com.timviecnhanh.job.client.ExternalServiceGateway;
import com.timviecnhanh.job.client.dto.CandidateContactDTO;
import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.common.exception.ErrorCode;
import com.timviecnhanh.job.company.entity.Company;
import com.timviecnhanh.job.job.entity.Job;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.time.LocalDate;
import java.math.BigDecimal;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class RecruiterApplicationOfferServiceTest {
    @Mock private ApplicationRepository applicationRepository;
    @Mock private ApplicationOfferRepository offerRepository;
    @Mock private ApplicationHistoryWriter historyWriter;
    @Mock private ExternalServiceGateway external;
    @Mock private OfferMailDeliveryService mailDeliveryService;
    @Mock private OfferDeliveryTransactionService deliveryTransactionService;
    @Mock private NotificationService notificationService;

    private RecruiterApplicationOfferService service;

    @BeforeEach
    void setUp() {
        service = new RecruiterApplicationOfferService(applicationRepository, offerRepository, historyWriter,
                external, mailDeliveryService, deliveryTransactionService, notificationService);
    }

    @Test
    void recruiterRecordedAcceptanceRequiresSentOfferAndKeepsCandidateStatusContract() {
        Application application = application(20L);
        ApplicationOffer offer = offer(application, OfferStatus.SENT);
        when(applicationRepository.findForUpdateById(10L)).thenReturn(Optional.of(application));
        when(offerRepository.findForUpdateById(50L)).thenReturn(Optional.of(offer));
        when(offerRepository.save(offer)).thenReturn(offer);
        when(applicationRepository.save(application)).thenReturn(application);

        var result = service.recordResponse(10L, 50L, 20L,
                new RecordOfferResponseRequest(OfferStatus.ACCEPTED, OfferResponseSource.EMAIL,
                        "message-reference", "Ứng viên xác nhận nhận việc qua email"));

        assertThat(result.status()).isEqualTo(OfferStatus.ACCEPTED);
        assertThat(application.getRecruitmentStage()).isEqualTo(ApplicationRecruitmentStage.OFFER_ACCEPTED);
        assertThat(application.getStatus()).isEqualTo(ApplicationStatus.OFFERED);
        assertThat(offer.getResponseRecordedBy()).isEqualTo(20L);
        verify(historyWriter).append(application, "OFFER_ACCEPTANCE_RECORDED",
                ApplicationStatus.OFFERED, ApplicationStatus.OFFERED,
                ApplicationRecruitmentStage.OFFERED, ApplicationRecruitmentStage.OFFER_ACCEPTED,
                "Nhà tuyển dụng ghi nhận phản hồi từ EMAIL: Ứng viên xác nhận nhận việc qua email",
                20L, "RECRUITER", "OFFER", 50L);
    }

    @Test
    void recruiterCannotRecordResponseForAnotherCompany() {
        Application application = application(20L);
        when(applicationRepository.findForUpdateById(10L)).thenReturn(Optional.of(application));

        assertThatThrownBy(() -> service.recordResponse(10L, 50L, 99L,
                new RecordOfferResponseRequest(OfferStatus.ACCEPTED, OfferResponseSource.EMAIL,
                        null, "Ứng viên xác nhận nhận việc")))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.FORBIDDEN);
        verify(offerRepository, never()).findForUpdateById(any());
        verify(historyWriter, never()).append(any(), anyString(), any(), any(), any(), any(),
                any(), any(), anyString(), any(), any());
    }

    @Test
    void sendingOfferLoadsJobBeforeCheckingOwnershipOutsideTransaction() {
        Application application = application(20L);
        ApplicationOffer offer = offer(application, OfferStatus.DRAFT);
        CandidateContactDTO candidate = CandidateContactDTO.builder()
                .candidateId(30L)
                .fullName("QA Candidate")
                .email("qa-candidate@tvn.example.test")
                .build();
        when(applicationRepository.findWithJobById(10L)).thenReturn(Optional.of(application));
        when(offerRepository.findById(50L)).thenReturn(Optional.of(offer));
        when(external.getCandidateContact(30L)).thenReturn(candidate);
        when(deliveryTransactionService.markSent(10L, 50L, 20L)).thenAnswer(invocation -> {
            offer.setStatus(OfferStatus.SENT);
            return offer;
        });

        var result = service.send(10L, 50L, 20L);

        assertThat(result.status()).isEqualTo(OfferStatus.SENT);
        verify(applicationRepository).findWithJobById(10L);
    }

    @Test
    void withdrawalReturnsRecruiterStageToInterviewingAndPreservesCandidateLegacyStatus() {
        Application application = application(20L);
        ApplicationOffer offer = offer(application, OfferStatus.SENT);
        when(applicationRepository.findForUpdateById(10L)).thenReturn(Optional.of(application));
        when(offerRepository.findForUpdateById(50L)).thenReturn(Optional.of(offer));
        when(offerRepository.save(offer)).thenReturn(offer);
        when(applicationRepository.save(application)).thenReturn(application);

        var result = service.withdraw(10L, 50L, 20L,
                new WithdrawApplicationOfferRequest("QA-simulated employer withdrawal"));

        assertThat(result.status()).isEqualTo(OfferStatus.WITHDRAWN);
        assertThat(result.withdrawalReason()).isEqualTo("QA-simulated employer withdrawal");
        assertThat(result.withdrawnByUserId()).isEqualTo(20L);
        assertThat(result.withdrawnAt()).isNotNull();
        assertThat(offer.getWithdrawalReason()).isEqualTo("QA-simulated employer withdrawal");
        assertThat(offer.getWithdrawnByUserId()).isEqualTo(20L);
        assertThat(offer.getWithdrawnAt()).isNotNull();
        assertThat(application.getStatus()).isEqualTo(ApplicationStatus.OFFERED);
        assertThat(application.getRecruitmentStage()).isEqualTo(ApplicationRecruitmentStage.INTERVIEWING);
        verify(historyWriter).append(application, "OFFER_WITHDRAWN",
                ApplicationStatus.OFFERED, ApplicationStatus.OFFERED,
                ApplicationRecruitmentStage.OFFERED, ApplicationRecruitmentStage.INTERVIEWING,
                "QA-simulated employer withdrawal", 20L, "RECRUITER", "OFFER", 50L);
        verify(applicationRepository).save(application);

        assertThatThrownBy(() -> service.withdraw(10L, 50L, 20L,
                new WithdrawApplicationOfferRequest("Duplicate request")))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.INVALID_STATE_TRANSITION);
        verify(historyWriter, times(1)).append(any(), anyString(), any(), any(), any(), any(),
                any(), any(), anyString(), any(), any());
    }

    @Test
    void withdrawnOfferCannotBeReissuedByAnotherRecruiter() {
        Application application = application(20L);
        when(applicationRepository.findForUpdateById(10L)).thenReturn(Optional.of(application));

        assertThatThrownBy(() -> service.withdraw(10L, 50L, 99L,
                new WithdrawApplicationOfferRequest("Unauthorized attempt")))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.FORBIDDEN);
        verify(offerRepository, never()).findForUpdateById(any());
        verify(historyWriter, never()).append(any(), anyString(), any(), any(), any(), any(),
                any(), any(), anyString(), any(), any());
    }

    @Test
    void acceptedOfferCannotBeWithdrawn() {
        Application application = application(20L);
        application.setRecruitmentStage(ApplicationRecruitmentStage.OFFER_ACCEPTED);
        ApplicationOffer offer = offer(application, OfferStatus.ACCEPTED);
        when(applicationRepository.findForUpdateById(10L)).thenReturn(Optional.of(application));
        when(offerRepository.findForUpdateById(50L)).thenReturn(Optional.of(offer));

        assertThatThrownBy(() -> service.withdraw(10L, 50L, 20L,
                new WithdrawApplicationOfferRequest("Attempt after acceptance")))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.INVALID_STATE_TRANSITION);
        assertThat(offer.getStatus()).isEqualTo(OfferStatus.ACCEPTED);
        assertThat(application.getRecruitmentStage()).isEqualTo(ApplicationRecruitmentStage.OFFER_ACCEPTED);
        verify(historyWriter, never()).append(any(), anyString(), any(), any(), any(), any(),
                any(), any(), anyString(), any(), any());
    }

    @Test
    void replacementOfferCanBeCreatedAfterWithdrawalWithoutChangingLegacyStatus() {
        Application application = application(20L);
        application.setRecruitmentStage(ApplicationRecruitmentStage.INTERVIEWING);
        when(applicationRepository.findForUpdateById(10L)).thenReturn(Optional.of(application));
        when(offerRepository.save(any(ApplicationOffer.class))).thenAnswer(invocation -> {
            ApplicationOffer created = invocation.getArgument(0);
            created.setId(51L);
            return created;
        });

        var result = service.create(10L, 20L, new CreateApplicationOfferRequest(
                new BigDecimal("30000000"), "VND", "FULL_TIME",
                LocalDate.now().plusDays(30), Instant.now().plusSeconds(86_400), "Replacement offer"));

        assertThat(result.id()).isEqualTo(51L);
        assertThat(result.status()).isEqualTo(OfferStatus.DRAFT);
        assertThat(application.getStatus()).isEqualTo(ApplicationStatus.OFFERED);
        assertThat(application.getRecruitmentStage()).isEqualTo(ApplicationRecruitmentStage.INTERVIEWING);
    }

    @Test
    void expiredSentOfferIsShownAsExpiredWithoutDatabaseMutation() {
        Application application=application(20L);
        ApplicationOffer offer=offer(application,OfferStatus.SENT);
        offer.setExpiresAt(Instant.now().minusSeconds(60));

        CandidateOfferResponse response=CandidateOfferResponse.from(offer);

        assertThat(response.publicOfferStatus()).isEqualTo(OfferStatus.EXPIRED);
        assertThat(offer.getStatus()).isEqualTo(OfferStatus.SENT);
    }

    @Test
    void candidateAcceptsSentOfferOnlyWithOwnedApplication() {
        Application application=application(20L);
        ApplicationOffer offer=offer(application,OfferStatus.SENT);
        when(offerRepository.findForUpdateById(50L)).thenReturn(Optional.of(offer));
        when(applicationRepository.findForUpdateById(10L)).thenReturn(Optional.of(application));
        when(offerRepository.save(offer)).thenReturn(offer);
        when(applicationRepository.save(application)).thenReturn(application);

        var result=service.respondForCandidate(
                50L,30L,OfferStatus.ACCEPTED,
                new RespondCandidateOfferRequest("Tôi đồng ý nhận việc"));

        assertThat(result.offerId()).isEqualTo(50L);
        assertThat(result.publicOfferStatus()).isEqualTo(OfferStatus.ACCEPTED);
        assertThat(application.getRecruitmentStage()).isEqualTo(ApplicationRecruitmentStage.OFFER_ACCEPTED);
    }

    private Application application(Long recruiterId) {
        Job job = Job.builder().id(5L).postedBy(recruiterId)
                .company(Company.builder().id(8L).ownerUserId(recruiterId).name("Company").build())
                .title("Backend Engineer").build();
        return Application.builder().id(10L).job(job).candidateId(30L).cvId(40L)
                .status(ApplicationStatus.OFFERED)
                .recruitmentStage(ApplicationRecruitmentStage.OFFERED).build();
    }

    private ApplicationOffer offer(Application application, OfferStatus status) {
        ApplicationOffer offer = new ApplicationOffer();
        offer.setId(50L);
        offer.setApplication(application);
        offer.setStatus(status);
        offer.setExpiresAt(Instant.now().plusSeconds(3600));
        return offer;
    }
}
