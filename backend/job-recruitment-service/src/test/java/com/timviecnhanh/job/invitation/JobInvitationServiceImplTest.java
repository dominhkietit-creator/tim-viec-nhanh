package com.timviecnhanh.job.invitation;

import com.timviecnhanh.job.client.ExternalServiceGateway;
import com.timviecnhanh.job.client.dto.CandidateContactDTO;
import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.common.exception.ErrorCode;
import com.timviecnhanh.job.company.entity.Company;
import com.timviecnhanh.job.company.enums.VerificationStatus;
import com.timviecnhanh.job.company.repository.CompanyRepository;
import com.timviecnhanh.job.discovery.enums.AccessActionType;
import com.timviecnhanh.job.discovery.repository.CandidateAccessLogRepository;
import com.timviecnhanh.job.invitation.dto.request.CreateInvitationRequest;
import com.timviecnhanh.job.invitation.dto.request.RespondInvitationRequest;
import com.timviecnhanh.job.invitation.dto.response.InvitationResponse;
import com.timviecnhanh.job.invitation.entity.JobInvitation;
import com.timviecnhanh.job.invitation.enums.InvitationStatus;
import com.timviecnhanh.job.invitation.repository.JobInvitationRepository;
import com.timviecnhanh.job.invitation.service.impl.JobInvitationServiceImpl;
import com.timviecnhanh.job.notification.service.NotificationService;
import com.timviecnhanh.job.job.entity.Job;
import com.timviecnhanh.job.job.enums.JobStatus;
import com.timviecnhanh.job.job.repository.JobRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

/**
 * Kiểm thử đơn vị cho lời mời kết nối, mở khóa liên hệ khi ACCEPTED và hết hạn tự động (Bước B12).
 */
@ExtendWith(MockitoExtension.class)
class JobInvitationServiceImplTest {

    @Mock
    private JobInvitationRepository invitationRepository;

    @Mock
    private CompanyRepository companyRepository;

    @Mock
    private JobRepository jobRepository;

    @Mock
    private CandidateAccessLogRepository accessLogRepository;

    @Mock
    private ExternalServiceGateway externalServiceGateway;
    @Mock
    private NotificationService notificationService;

    @InjectMocks
    private JobInvitationServiceImpl invitationService;

    private Company verifiedCompany() {
        return Company.builder()
                .id(10L)
                .ownerUserId(20L)
                .name("FPT Software")
                .verificationStatus(VerificationStatus.VERIFIED)
                .build();
    }

    private Job publishedJob() {
        return Job.builder()
                .id(100L)
                .company(verifiedCompany())
                .postedBy(20L)
                .title("Thực tập sinh Java")
                .slug("thuc-tap-sinh-java-100")
                .status(JobStatus.PUBLISHED)
                .build();
    }

    @Test
    void sendInvitation_verifiedAndOwnPublishedJob_savesAndLogsAudit() {
        when(companyRepository.findByOwnerUserId(20L)).thenReturn(Optional.of(verifiedCompany()));
        when(jobRepository.findWithCompanyById(100L)).thenReturn(Optional.of(publishedJob()));
        when(invitationRepository.existsByJobIdAndCandidateId(100L, 1001L)).thenReturn(false);
        when(invitationRepository.saveAndFlush(any(JobInvitation.class))).thenAnswer(inv -> {
            JobInvitation ji = inv.getArgument(0);
            ji.setId(1L);
            ji.setCreatedAt(Instant.now());
            ji.setUpdatedAt(Instant.now());
            return ji;
        });

        CreateInvitationRequest req = CreateInvitationRequest.builder()
                .jobId(100L)
                .candidateId(1001L)
                .message("Mời bạn trao đổi vị trí Java Intern")
                .build();

        InvitationResponse res = invitationService.sendInvitation(20L, req, "127.0.0.1");

        assertThat(res.getId()).isEqualTo(1L);
        assertThat(res.getStatus()).isEqualTo(InvitationStatus.SENT);
        verify(accessLogRepository).save(argThat(log ->
                log.getActionType() == AccessActionType.SEND_INVITATION
                        && log.getCandidateId().equals(1001L)
                        && log.getRecruiterId().equals(20L)));
    }

    @Test
    void sendInvitation_unverifiedCompany_throws403() {
        Company unverified = Company.builder()
                .id(10L)
                .ownerUserId(20L)
                .verificationStatus(VerificationStatus.UNVERIFIED)
                .build();
        when(companyRepository.findByOwnerUserId(20L)).thenReturn(Optional.of(unverified));

        CreateInvitationRequest req = CreateInvitationRequest.builder().jobId(100L).candidateId(1001L).build();

        assertThatThrownBy(() -> invitationService.sendInvitation(20L, req, "127.0.0.1"))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.COMPANY_NOT_VERIFIED);
    }

    @Test
    void cancelInvitation_sentInvitation_preservesRowAndSetsCancelled() {
        JobInvitation inv=JobInvitation.builder()
                .id(5L).job(publishedJob()).recruiterId(20L).candidateId(1001L)
                .createdAt(Instant.now()).status(InvitationStatus.SENT).build();
        when(invitationRepository.findForUpdateById(5L)).thenReturn(Optional.of(inv));
        when(invitationRepository.save(any(JobInvitation.class))).thenAnswer(a->a.getArgument(0));

        InvitationResponse response=invitationService.cancelInvitation(5L,20L);

        assertThat(response.getStatus()).isEqualTo(InvitationStatus.CANCELLED);
        verify(invitationRepository).save(inv);
    }

    @Test
    void cancelInvitation_wrongRecruiter_throwsForbidden() {
        JobInvitation inv=JobInvitation.builder()
                .id(5L).job(publishedJob()).recruiterId(21L).candidateId(1001L)
                .status(InvitationStatus.SENT).build();
        when(invitationRepository.findForUpdateById(5L)).thenReturn(Optional.of(inv));

        assertThatThrownBy(() -> invitationService.cancelInvitation(5L,20L))
                .isInstanceOf(BusinessException.class)
                .extracting(ex->((BusinessException)ex).getErrorCode())
                .isEqualTo(ErrorCode.FORBIDDEN);
    }

    @Test
    void sendInvitation_duplicate_throws409() {
        when(companyRepository.findByOwnerUserId(20L)).thenReturn(Optional.of(verifiedCompany()));
        when(jobRepository.findWithCompanyById(100L)).thenReturn(Optional.of(publishedJob()));
        when(invitationRepository.existsByJobIdAndCandidateId(100L, 1001L)).thenReturn(true);

        CreateInvitationRequest req = CreateInvitationRequest.builder().jobId(100L).candidateId(1001L).build();

        assertThatThrownBy(() -> invitationService.sendInvitation(20L, req, "127.0.0.1"))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.DUPLICATE_INVITATION);
    }

    @Test
    void respondToInvitation_candidateAccepts_setsContactSharedAt() {
        JobInvitation inv = JobInvitation.builder()
                .id(5L)
                .job(publishedJob())
                .recruiterId(20L)
                .candidateId(1001L)
                .createdAt(Instant.now()).status(InvitationStatus.SENT)
                .build();
        when(invitationRepository.findForUpdateById(5L)).thenReturn(Optional.of(inv));
        when(invitationRepository.save(any(JobInvitation.class))).thenAnswer(a -> a.getArgument(0));

        InvitationResponse res = invitationService.respondToInvitation(
                5L, 1001L, RespondInvitationRequest.builder().status(InvitationStatus.ACCEPTED).build());

        assertThat(res.getStatus()).isEqualTo(InvitationStatus.ACCEPTED);
        assertThat(res.getContactSharedAt()).isNotNull();
    }

    @Test
    void respondToInvitation_otherCandidate_throws403Idor() {
        JobInvitation inv = JobInvitation.builder()
                .id(5L)
                .job(publishedJob())
                .recruiterId(20L)
                .candidateId(1001L)
                .createdAt(Instant.now()).status(InvitationStatus.SENT)
                .build();
        when(invitationRepository.findForUpdateById(5L)).thenReturn(Optional.of(inv));

        assertThatThrownBy(() -> invitationService.respondToInvitation(
                5L, 9999L, RespondInvitationRequest.builder().status(InvitationStatus.ACCEPTED).build()))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.FORBIDDEN);
    }

    @Test
    void getUnlockedContact_whenNotAccepted_throws403ContactLocked() {
        JobInvitation inv = JobInvitation.builder()
                .id(5L)
                .job(publishedJob())
                .recruiterId(20L)
                .candidateId(1001L)
                .status(InvitationStatus.SENT)
                .build();
        when(invitationRepository.findWithJobById(5L)).thenReturn(Optional.of(inv));

        assertThatThrownBy(() -> invitationService.getUnlockedCandidateContact(5L, 20L))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.CONTACT_NOT_SHARED);

        verify(externalServiceGateway, never()).getCandidateContact(any());
    }

    @Test
    void getUnlockedContact_whenAccepted_returnsContactFromAuthUserService() {
        JobInvitation inv = JobInvitation.builder()
                .id(5L)
                .job(publishedJob())
                .recruiterId(20L)
                .candidateId(1001L)
                .status(InvitationStatus.ACCEPTED)
                .contactSharedAt(Instant.now())
                .build();
        when(invitationRepository.findWithJobById(5L)).thenReturn(Optional.of(inv));
        when(externalServiceGateway.getCandidateContact(1001L)).thenReturn(
                CandidateContactDTO.builder()
                        .candidateId(1001L)
                        .fullName("Nguyễn Văn A")
                        .email("a@hitc.edu.vn")
                        .phone("0901234567")
                        .build());

        CandidateContactDTO contact = invitationService.getUnlockedCandidateContact(5L, 20L);

        assertThat(contact.getEmail()).isEqualTo("a@hitc.edu.vn");
        assertThat(contact.getPhone()).isEqualTo("0901234567");
    }

    @Test
    void expireOverdueInvitations_delegatesBulkUpdate() {
        when(invitationRepository.markExpiredInvitations(
                eq(InvitationStatus.SENT), eq(InvitationStatus.EXPIRED), any(Instant.class)))
                .thenReturn(4);

        int count = invitationService.expireOverdueInvitations();

        assertThat(count).isEqualTo(4);
    }

    @Test
    void expiredInvitationCannotUnlockContactBeforeSchedulerRuns() {
        JobInvitation inv = JobInvitation.builder().id(5L).candidateId(1001L)
                .createdAt(Instant.EPOCH).status(InvitationStatus.SENT).build();
        when(invitationRepository.findForUpdateById(5L)).thenReturn(Optional.of(inv));
        assertThatThrownBy(() -> invitationService.respondToInvitation(5L, 1001L,
                RespondInvitationRequest.builder().status(InvitationStatus.ACCEPTED).build()))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode()).isEqualTo(ErrorCode.INVALID_STATE_TRANSITION);
        assertThat(inv.getContactSharedAt()).isNull();
        verify(invitationRepository, never()).save(any());
    }
}
