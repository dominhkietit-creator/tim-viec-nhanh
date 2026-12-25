package com.timviecnhanh.job.application;

import com.timviecnhanh.job.application.dto.request.ApplyJobRequest;
import com.timviecnhanh.job.application.dto.request.UpdateApplicationStatusRequest;
import com.timviecnhanh.job.application.dto.response.ApplicationResponse;
import com.timviecnhanh.job.application.entity.Application;
import com.timviecnhanh.job.application.entity.ApplicationCvSnapshot;
import com.timviecnhanh.job.application.entity.ApplicationOffer;
import com.timviecnhanh.job.application.enums.ApplicationRecruitmentStage;
import com.timviecnhanh.job.application.enums.ApplicationStatus;
import com.timviecnhanh.job.application.enums.OfferStatus;
import com.timviecnhanh.job.application.repository.ApplicationRepository;
import com.timviecnhanh.job.application.repository.ApplicationOfferRepository;
import com.timviecnhanh.job.application.repository.ApplicationCvSnapshotRepository;
import com.timviecnhanh.job.client.dto.CvSnapshotDTO;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.timviecnhanh.job.application.service.impl.ApplicationServiceImpl;
import com.timviecnhanh.job.application.service.ApplicationHistoryWriter;
import com.fasterxml.jackson.databind.JsonNode;
import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.common.exception.ErrorCode;
import com.timviecnhanh.job.company.entity.Company;
import com.timviecnhanh.job.job.entity.Job;
import com.timviecnhanh.job.job.enums.JobStatus;
import com.timviecnhanh.job.job.repository.JobRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import com.timviecnhanh.job.notification.service.NotificationService;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Optional;
import java.util.List;
import java.util.ArrayList;
import java.util.concurrent.atomic.AtomicLong;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/**
 * Kiểm thử đơn vị cho nghiệp vụ ứng tuyển & quản lý hồ sơ ứng tuyển (Bước B9).
 */
@ExtendWith(MockitoExtension.class)
class ApplicationServiceImplTest {

    @Mock
    private ApplicationRepository applicationRepository;

    @Mock
    private JobRepository jobRepository;

    @Mock
    private com.timviecnhanh.job.client.ExternalServiceGateway external;

    @Mock
    private ApplicationHistoryWriter historyWriter;

    @Mock
    private ApplicationOfferRepository offerRepository;

    @Mock
    private ApplicationCvSnapshotRepository snapshotRepository;

    @Spy
    private ObjectMapper objectMapper = new ObjectMapper();
    @Mock
    private NotificationService notificationService;

    @InjectMocks
    private ApplicationServiceImpl applicationService;

    private Job buildJob(Long id, Long postedBy, JobStatus status, Instant expiresAt) {
        return Job.builder()
                .id(id)
                .company(Company.builder().id(10L).name("FPT Software").build())
                .postedBy(postedBy)
                .title("Thực tập sinh Spring Boot")
                .slug("thuc-tap-sinh-spring-boot-" + id)
                .status(status)
                .expiresAt(expiresAt)
                .build();
    }

    @Test
    void cannotApplyWithAnotherUsersCv() {
        Job job = buildJob(100L, 20L, JobStatus.PUBLISHED, null);
        when(jobRepository.findWithCompanyById(100L)).thenReturn(Optional.of(job));
        when(external.ownsCv(5L, 99L)).thenReturn(false);
        assertThatThrownBy(() -> applicationService.applyToJob(100L, 5L, ApplyJobRequest.builder().cvId(99L).build()))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode()).isEqualTo(ErrorCode.FORBIDDEN);
        verify(applicationRepository, never()).saveAndFlush(any());
    }

    @Test
    void applyToJob_publishedAndActive_savesPendingApplication() {
        Job job = buildJob(100L, 20L, JobStatus.PUBLISHED, Instant.now().plus(7, ChronoUnit.DAYS));
        when(jobRepository.findWithCompanyById(100L)).thenReturn(Optional.of(job));
        when(applicationRepository.existsByJobIdAndCandidateId(100L, 5L)).thenReturn(false);
        when(external.ownsCv(5L, 99L)).thenReturn(true);
        when(external.getCvSnapshot(99L, 5L, null)).thenReturn(CvSnapshotDTO.builder()
                .cvId(99L).candidateId(5L).cvVersion(1).sourceType("BUILDER")
                .templateId(1L).templateVersion("1").title("CV QA")
                .skills(List.of()).pdf(new byte[]{1,2,3}).build());
        when(applicationRepository.saveAndFlush(any(Application.class))).thenAnswer(inv -> {
            Application a = inv.getArgument(0);
            a.setId(1L);
            a.setAppliedAt(Instant.now());
            a.setUpdatedAt(Instant.now());
            return a;
        });

        ApplyJobRequest req = ApplyJobRequest.builder()
                .cvId(99L)
                .coverLetter("  Em rất yêu thích vị trí này  ")
                .build();

        ApplicationResponse res = applicationService.applyToJob(100L, 5L, req);

        assertThat(res.getId()).isEqualTo(1L);
        assertThat(res.getStatus()).isEqualTo(ApplicationStatus.PENDING);
        assertThat(res.getCoverLetter()).isEqualTo("Em rất yêu thích vị trí này");
        assertThat(res.getCvId()).isEqualTo(99L);
    }

    @Test
    void applyToJob_expiredJob_throws422() {
        Job expiredJob = buildJob(101L, 20L, JobStatus.PUBLISHED, Instant.now().minus(1, ChronoUnit.HOURS));
        when(jobRepository.findWithCompanyById(101L)).thenReturn(Optional.of(expiredJob));

        ApplyJobRequest req = ApplyJobRequest.builder().cvId(99L).build();

        assertThatThrownBy(() -> applicationService.applyToJob(101L, 5L, req))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.JOB_NOT_ACCEPTING_APPLICATIONS);
    }

    @Test
    void applyToJob_expectedVersionConflict_doesNotCreateApplication() {
        Job job = buildJob(100L, 20L, JobStatus.PUBLISHED, Instant.now().plus(7, ChronoUnit.DAYS));
        when(jobRepository.findWithCompanyById(100L)).thenReturn(Optional.of(job));
        when(applicationRepository.existsByJobIdAndCandidateId(100L, 5L)).thenReturn(false);
        when(external.ownsCv(5L, 99L)).thenReturn(true);
        when(external.getCvSnapshot(99L, 5L, 1))
                .thenThrow(new BusinessException(ErrorCode.CONFLICT,
                        "CV đã thay đổi; hãy xem lại phiên bản mới nhất"));

        ApplyJobRequest req = ApplyJobRequest.builder().cvId(99L).expectedVersion(1).build();

        assertThatThrownBy(() -> applicationService.applyToJob(100L, 5L, req))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.CONFLICT));
        verify(applicationRepository, never()).saveAndFlush(any());
    }

    @Test
    void applyToJob_duplicateOrRaceCondition_throws409() {
        Job job = buildJob(100L, 20L, JobStatus.PUBLISHED, null);
        when(jobRepository.findWithCompanyById(100L)).thenReturn(Optional.of(job));
        when(applicationRepository.existsByJobIdAndCandidateId(100L, 5L)).thenReturn(false);
        when(external.ownsCv(5L, 99L)).thenReturn(true);
        when(external.getCvSnapshot(99L, 5L, null)).thenReturn(CvSnapshotDTO.builder()
                .cvId(99L).candidateId(5L).cvVersion(1).sourceType("BUILDER")
                .templateId(1L).templateVersion("1").title("CV QA")
                .skills(List.of()).pdf(new byte[]{1,2,3}).build());
        when(applicationRepository.saveAndFlush(any(Application.class)))
                .thenThrow(new DataIntegrityViolationException("uk_applications_job_candidate"));

        ApplyJobRequest req = ApplyJobRequest.builder().cvId(99L).build();

        assertThatThrownBy(() -> applicationService.applyToJob(100L, 5L, req))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.DUPLICATE_APPLICATION);
    }

    @Test
    void withdrawApplication_ownerAndPending_transitionsToWithdrawn() {
        Job job = buildJob(100L, 20L, JobStatus.PUBLISHED, null);
        Application app = Application.builder()
                .id(10L)
                .job(job)
                .candidateId(5L)
                .cvId(99L)
                .status(ApplicationStatus.PENDING)
                .appliedAt(Instant.now())
                .build();

        when(applicationRepository.findForUpdateById(10L)).thenReturn(Optional.of(app));
        when(applicationRepository.save(any(Application.class))).thenAnswer(inv -> inv.getArgument(0));

        ApplicationResponse res = applicationService.withdrawApplication(10L, 5L);

        assertThat(res.getStatus()).isEqualTo(ApplicationStatus.WITHDRAWN);
    }

    @Test
    void withdrawApplication_otherCandidate_throws403Idor() {
        Job job = buildJob(100L, 20L, JobStatus.PUBLISHED, null);
        Application app = Application.builder()
                .id(10L)
                .job(job)
                .candidateId(5L)
                .cvId(99L)
                .status(ApplicationStatus.PENDING)
                .build();

        when(applicationRepository.findForUpdateById(10L)).thenReturn(Optional.of(app));

        assertThatThrownBy(() -> applicationService.withdrawApplication(10L, 999L))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.FORBIDDEN);
    }

    @Test
    void updateStatus_recruiterOwnerValidTransition_succeeds_andBlocksWithdrawn() {
        Job job = buildJob(100L, 20L, JobStatus.PUBLISHED, null);
        Application app = Application.builder()
                .id(10L)
                .job(job)
                .candidateId(5L)
                .cvId(99L)
                .status(ApplicationStatus.PENDING)
                .build();

        when(applicationRepository.findForUpdateById(10L)).thenReturn(Optional.of(app));
        when(applicationRepository.save(any(Application.class))).thenAnswer(inv -> inv.getArgument(0));

        // Chặn Recruiter đặt WITHDRAWN
        assertThatThrownBy(() -> applicationService.updateApplicationStatusByRecruiter(
                10L, 20L, UpdateApplicationStatusRequest.builder().status(ApplicationStatus.WITHDRAWN).build()))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.INVALID_STATE_TRANSITION);

        // Hợp lệ: PENDING -> REVIEWED
        ApplicationResponse res = applicationService.updateApplicationStatusByRecruiter(
                10L, 20L, UpdateApplicationStatusRequest.builder().status(ApplicationStatus.REVIEWED).build());
        assertThat(res.getStatus()).isEqualTo(ApplicationStatus.REVIEWED);
    }

    @Test
    void updateStatus_nonOwnerRecruiter_throws403Idor() {
        Job job = buildJob(100L, 20L, JobStatus.PUBLISHED, null);
        Application app = Application.builder()
                .id(10L)
                .job(job)
                .candidateId(5L)
                .cvId(99L)
                .status(ApplicationStatus.PENDING)
                .build();

        when(applicationRepository.findForUpdateById(10L)).thenReturn(Optional.of(app));

        assertThatThrownBy(() -> applicationService.updateApplicationStatusByRecruiter(
                10L, 888L, UpdateApplicationStatusRequest.builder().status(ApplicationStatus.REVIEWED).build()))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.FORBIDDEN);
    }

    @Test
    void candidateMappingOmitsPrivateFieldsAndRecruiterOnlyStage() {
        Application withdrawn = Application.builder().job(buildJob(100L, 20L, JobStatus.PUBLISHED, null))
                .cvId(99L).coverLetter("private").status(ApplicationStatus.WITHDRAWN)
                .internalNotes("RECRUITER-PRIVATE")
                .rating(5)
                .aiMatchScore(92)
                .recruitmentStage(com.timviecnhanh.job.application.enums.ApplicationRecruitmentStage.HIRED)
                .build();
        ApplicationResponse recruiter = ApplicationResponse.forRecruiter(withdrawn);
        assertThat(recruiter.getCvId()).isNull();
        assertThat(recruiter.getCoverLetter()).isNull();
        ApplicationResponse candidate = ApplicationResponse.from(withdrawn);
        assertThat(candidate.getCvId()).isEqualTo(99L);
        assertThat(candidate.getRecruitmentStage()).isNull();
        assertThat(candidate.getInternalNotes()).isNull();
        assertThat(candidate.getRating()).isNull();
        assertThat(candidate.getAiMatchScore()).isNull();
        assertThat(candidate.getStatusHistory()).isNull();
        assertThat(withdrawn.getCoverLetter()).isEqualTo("private");
    }

    @Test
    void candidatePublicStatusMapsWithdrawnOfferAndPreservesLegacyStatus() {
        Instant withdrawnAt = Instant.parse("2026-12-23T10:30:00Z");
        Application application = Application.builder()
                .job(buildJob(100L, 20L, JobStatus.PUBLISHED, null))
                .status(ApplicationStatus.OFFERED)
                .recruitmentStage(ApplicationRecruitmentStage.INTERVIEWING)
                .updatedAt(withdrawnAt)
                .build();
        ApplicationOffer withdrawn = new ApplicationOffer();
        withdrawn.setStatus(OfferStatus.WITHDRAWN);
        withdrawn.setWithdrawnAt(withdrawnAt);

        ApplicationResponse candidate = ApplicationResponse.from(application, List.of(withdrawn));

        assertThat(candidate.getStatus()).isEqualTo(ApplicationStatus.OFFERED);
        assertThat(candidate.getPublicStatus()).isEqualTo("INTERVIEWING");
        assertThat(candidate.getPublicStatusLabel()).isEqualTo("Đang trong vòng phỏng vấn");
        assertThat(candidate.getPublicOfferStatus()).isEqualTo("WITHDRAWN");
        assertThat(candidate.getPublicStatusUpdatedAt()).isEqualTo(withdrawnAt);
    }

    @Test
    void candidatePublicStatusMapsHiredAndAcceptedOffer() {
        Instant hireAt = Instant.parse("2026-12-23T11:30:00Z");
        Application application = Application.builder()
                .job(buildJob(100L, 20L, JobStatus.PUBLISHED, null))
                .status(ApplicationStatus.OFFERED)
                .recruitmentStage(ApplicationRecruitmentStage.HIRED)
                .updatedAt(hireAt)
                .build();
        ApplicationOffer accepted = new ApplicationOffer();
        accepted.setStatus(OfferStatus.ACCEPTED);
        accepted.setResponseAt(hireAt.minusSeconds(60));
        accepted.setHireConfirmedAt(hireAt);

        ApplicationResponse candidate = ApplicationResponse.from(application, List.of(accepted));

        assertThat(candidate.getStatus()).isEqualTo(ApplicationStatus.OFFERED);
        assertThat(candidate.getPublicStatus()).isEqualTo("HIRED");
        assertThat(candidate.getPublicStatusLabel()).isEqualTo("Đã xác nhận tuyển dụng");
        assertThat(candidate.getPublicOfferStatus()).isEqualTo("ACCEPTED");
        assertThat(candidate.getPublicStatusUpdatedAt()).isEqualTo(hireAt);
    }

    @Test
    void recruiterDetailUsesApplicationSnapshotSummaryWithoutLiveCvQuery() {
        Application application=Application.builder()
                .id(10L).job(buildJob(100L,20L,JobStatus.PUBLISHED,null))
                .candidateId(5L).cvId(99L).status(ApplicationStatus.PENDING).build();
        ApplicationCvSnapshot snapshot=new ApplicationCvSnapshot();
        snapshot.setApplication(application);
        snapshot.setCvId(99L);
        snapshot.setCvVersion(2);
        snapshot.setCvTitle("CV Snapshot A");
        snapshot.setSourceType("BUILDER");
        snapshot.setTemplateVersion("2");
        snapshot.setStructuredContent("{\"personal\":{\"fullName\":\"Ứng viên\",\"summary\":\"SNAPSHOT-SUMMARY\"},\"certifications\":[{\"name\":\"HIDDEN-MARKER\"}],\"sections\":[{\"type\":\"summary\",\"visible\":true},{\"type\":\"certifications\",\"visible\":false}],\"design\":{\"hiddenSections\":[\"certifications\"]}}");
        snapshot.setSkillsJson("[{\"skillName\":\"Java\"},{\"skillName\":\"Spring Boot\"}]");
        snapshot.setPresentationJson("{}");
        snapshot.setCreatedAt(Instant.parse("2026-12-23T10:00:00Z"));

        when(applicationRepository.findById(10L)).thenReturn(Optional.of(application));
        when(snapshotRepository.findByApplicationId(10L)).thenReturn(Optional.of(snapshot));

        var detail=applicationService.getApplicationDetailForRecruiter(10L,20L);

        assertThat(detail.cvSummary().getCvVersion()).isEqualTo(2);
        assertThat(detail.cvSummary().getSource()).isEqualTo("APPLICATION_CV_SNAPSHOT");
        assertThat(detail.cvSummary().getSummary()).isEqualTo("SNAPSHOT-SUMMARY");
        assertThat(detail.cvSummary().getSkills()).containsExactly("Java","Spring Boot");
        verify(external,never()).getCvSummary(any());
    }

    @Test
    void candidateApplicationListUsesOnlyBatchLoadedSnapshotMetadata() {
        Job job = buildJob(100L, 20L, JobStatus.PUBLISHED, null);
        Application withSnapshot = Application.builder()
                .id(10L).job(job).candidateId(5L).cvId(99L)
                .status(ApplicationStatus.PENDING).build();
        Application withoutSnapshot = Application.builder()
                .id(11L).job(job).candidateId(5L).cvId(100L)
                .status(ApplicationStatus.PENDING).build();
        when(applicationRepository.findForCandidate(
                eq(5L), isNull(), isNull(), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(withSnapshot, withoutSnapshot),
                        PageRequest.of(0, 20), 2));
        when(offerRepository.findAllByApplicationIdInOrderByApplicationIdAscCreatedAtDesc(
                List.of(10L, 11L))).thenReturn(List.of());

        Instant snapshotAt = Instant.parse("2026-12-23T10:00:00Z");
        ApplicationCvSnapshotRepository.MetadataProjection snapshot =
                mock(ApplicationCvSnapshotRepository.MetadataProjection.class);
        when(snapshot.getApplicationId()).thenReturn(10L);
        when(snapshot.getCvTitle()).thenReturn("Submitted CV");
        when(snapshot.getCvVersion()).thenReturn(7);
        when(snapshot.getCreatedAt()).thenReturn(snapshotAt);
        when(snapshotRepository.findMetadataByApplicationIdIn(List.of(10L, 11L)))
                .thenReturn(List.of(snapshot));

        var response = applicationService.listMyApplications(5L, 0, 20);

        assertThat(response.getContent()).hasSize(2);
        assertThat(response.getContent().get(0).getCvTitle()).isEqualTo("Submitted CV");
        assertThat(response.getContent().get(0).getCvVersion()).isEqualTo(7);
        assertThat(response.getContent().get(0).getSnapshotAt()).isEqualTo(snapshotAt);
        assertThat(response.getContent().get(0).getSource()).isEqualTo("APPLICATION_CV_SNAPSHOT");
        assertThat(response.getContent().get(0).getCandidateName()).isNull();
        assertThat(response.getContent().get(1).getCvTitle()).isNull();
        assertThat(response.getContent().get(1).getCvVersion()).isNull();
        assertThat(response.getContent().get(1).getSnapshotAt()).isNull();
        assertThat(response.getContent().get(1).getSource()).isEqualTo("UNAVAILABLE");
        verify(snapshotRepository, times(1)).findMetadataByApplicationIdIn(List.of(10L, 11L));
        verify(snapshotRepository, never()).findByApplicationIdIn(any());
        verify(external, never()).getCvSummary(any());
    }

    @Test
    void recruiterApplicationListUsesOnlyVisibleSnapshotNameAndBatchesWithoutPdf() {
        Job job = buildJob(100L, 20L, JobStatus.PUBLISHED, null);
        Application visible = Application.builder()
                .id(10L).job(job).candidateId(5L).cvId(99L)
                .status(ApplicationStatus.PENDING).build();
        Application hidden = Application.builder()
                .id(11L).job(job).candidateId(6L).cvId(100L)
                .status(ApplicationStatus.PENDING).build();
        when(jobRepository.findById(100L)).thenReturn(Optional.of(job));
        when(applicationRepository.findAllByJobIdOrderByAppliedAtDesc(eq(100L), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(visible, hidden), PageRequest.of(0, 20), 2));

        ApplicationCvSnapshotRepository.MetadataProjection visibleSnapshot =
                mock(ApplicationCvSnapshotRepository.MetadataProjection.class);
        when(visibleSnapshot.getApplicationId()).thenReturn(10L);
        when(visibleSnapshot.getCvTitle()).thenReturn("Submitted CV");
        when(visibleSnapshot.getCvVersion()).thenReturn(7);
        when(visibleSnapshot.getCreatedAt()).thenReturn(Instant.parse("2026-12-23T10:00:00Z"));
        when(visibleSnapshot.getStructuredContent()).thenReturn("""
                {"personal":{"fullName":"Snapshot Candidate","email":"private@example.test","phone":"0900000000"}}
                """);

        ApplicationCvSnapshotRepository.MetadataProjection hiddenSnapshot =
                mock(ApplicationCvSnapshotRepository.MetadataProjection.class);
        when(hiddenSnapshot.getApplicationId()).thenReturn(11L);
        when(hiddenSnapshot.getCvTitle()).thenReturn("Private CV");
        when(hiddenSnapshot.getCvVersion()).thenReturn(3);
        when(hiddenSnapshot.getCreatedAt()).thenReturn(Instant.parse("2026-12-23T11:00:00Z"));
        when(hiddenSnapshot.getStructuredContent()).thenReturn("""
                {"personal":{"fullName":"Hidden Candidate","email":"hidden@example.test"},
                 "design":{"hiddenSections":["personal"]}}
                """);
        when(snapshotRepository.findMetadataByApplicationIdIn(List.of(10L, 11L)))
                .thenReturn(List.of(visibleSnapshot, hiddenSnapshot));

        var response = applicationService.listJobApplicationsForRecruiter(100L, 20L, 0, 20);

        assertThat(response.getContent()).extracting(ApplicationResponse::getCandidateName)
                .containsExactly("Snapshot Candidate", null);
        assertThat(response.getContent().get(0).getCvTitle()).isEqualTo("Submitted CV");
        assertThat(response.getContent().get(0).getCvVersion()).isEqualTo(7);
        assertThat(response.getContent().get(0).getSnapshotAt())
                .isEqualTo(Instant.parse("2026-12-23T10:00:00Z"));
        assertThat(response.getContent().get(0).toString())
                .doesNotContain("private@example.test", "0900000000");
        verify(snapshotRepository, times(1)).findMetadataByApplicationIdIn(List.of(10L, 11L));
        verify(snapshotRepository, never()).findByApplicationIdIn(any());
    }

    @Test
    void applicationSnapshotsKeepPortraitAndPdfFromEachSubmittedVersion() throws Exception {
        AtomicLong nextApplicationId = new AtomicLong(900L);
        List<Application> applications = new ArrayList<>();
        List<ApplicationCvSnapshot> snapshots = new ArrayList<>();
        when(jobRepository.findWithCompanyById(100L))
                .thenReturn(Optional.of(buildJob(100L, 20L, JobStatus.PUBLISHED, null)));
        when(jobRepository.findWithCompanyById(101L))
                .thenReturn(Optional.of(buildJob(101L, 20L, JobStatus.PUBLISHED, null)));
        when(applicationRepository.existsByJobIdAndCandidateId(anyLong(), anyLong())).thenReturn(false);
        when(external.ownsCv(anyLong(), anyLong())).thenReturn(true);

        JsonNode portraitA = objectMapper.readTree("""
                {"personal":{"avatarUrl":"/api/cvs/501/portrait/%s.png"}}
                """.formatted("a".repeat(64)));
        JsonNode portraitB = objectMapper.readTree("""
                {"personal":{"avatarUrl":"/api/cvs/502/portrait/%s.jpg"}}
                """.formatted("b".repeat(64)));
        CvSnapshotDTO submittedA = CvSnapshotDTO.builder()
                .cvId(501L).candidateId(5L).cvVersion(4).sourceType("BUILDER")
                .templateId(1L).templateVersion("1").title("Fixture CV A")
                .structuredContent(portraitA).skills(List.of()).pdf("%PDF-SNAPSHOT-A".getBytes()).build();
        CvSnapshotDTO submittedB = CvSnapshotDTO.builder()
                .cvId(502L).candidateId(6L).cvVersion(5).sourceType("BUILDER")
                .templateId(1L).templateVersion("1").title("Fixture CV B")
                .structuredContent(portraitB).skills(List.of()).pdf("%PDF-SNAPSHOT-B".getBytes()).build();
        when(external.getCvSnapshot(501L, 5L, 4)).thenReturn(submittedA);
        when(external.getCvSnapshot(502L, 6L, 5)).thenReturn(submittedB);
        when(applicationRepository.saveAndFlush(any(Application.class))).thenAnswer(invocation -> {
            Application application = invocation.getArgument(0);
            application.setId(nextApplicationId.getAndIncrement());
            application.setAppliedAt(Instant.now());
            application.setUpdatedAt(Instant.now());
            applications.add(application);
            return application;
        });
        when(snapshotRepository.findByApplicationId(anyLong())).thenReturn(Optional.empty());
        when(snapshotRepository.save(any(ApplicationCvSnapshot.class))).thenAnswer(invocation -> {
            ApplicationCvSnapshot snapshot = invocation.getArgument(0);
            snapshots.add(snapshot);
            return snapshot;
        });
        when(offerRepository.findAllByApplicationIdOrderByCreatedAtDesc(
                anyLong(), any(Pageable.class))).thenReturn(Page.empty());
        applicationService.applyToJob(100L, 5L,
                ApplyJobRequest.builder().cvId(501L).expectedVersion(4).build());
        applicationService.applyToJob(101L, 6L,
                ApplyJobRequest.builder().cvId(502L).expectedVersion(5).build());

        assertThat(snapshots).hasSize(2);
        Application firstApplication = applications.get(0);
        Application secondApplication = applications.get(1);
        when(applicationRepository.findById(firstApplication.getId())).thenReturn(Optional.of(firstApplication));
        when(applicationRepository.findById(secondApplication.getId())).thenReturn(Optional.of(secondApplication));
        when(snapshotRepository.findByApplicationId(firstApplication.getId()))
                .thenReturn(Optional.of(snapshots.get(0)));
        when(snapshotRepository.findByApplicationId(secondApplication.getId()))
                .thenReturn(Optional.of(snapshots.get(1)));

        ((com.fasterxml.jackson.databind.node.ObjectNode) portraitA.get("personal"))
                .put("avatarUrl", "/api/cvs/501/portrait/live-updated.png");
        submittedA.setTitle("Live CV A updated");
        submittedA.setCvVersion(5);
        submittedA.setPdf("%PDF-LIVE-CV-A".getBytes());

        var responseA = applicationService.getApplicationCvSnapshotForRecruiter(
                firstApplication.getId(), 20L);
        var responseB = applicationService.getApplicationCvSnapshotForRecruiter(
                secondApplication.getId(), 20L);

        assertThat(responseA.cvTitle()).isEqualTo("Fixture CV A");
        assertThat(responseA.cvVersion()).isEqualTo(4);
        assertThat(responseA.structuredContent().path("personal").path("avatarUrl").asText())
                .isEqualTo("/api/cvs/501/portrait/" + "a".repeat(64) + ".png");
        assertThat(responseB.cvTitle()).isEqualTo("Fixture CV B");
        assertThat(responseB.cvVersion()).isEqualTo(5);
        assertThat(responseB.structuredContent().path("personal").path("avatarUrl").asText())
                .isEqualTo("/api/cvs/502/portrait/" + "b".repeat(64) + ".jpg");
        assertThat(applicationService.downloadApplicationCvForRecruiter(
                firstApplication.getId(), 20L)).containsExactly("%PDF-SNAPSHOT-A".getBytes());
        assertThat(applicationService.downloadApplicationCvForRecruiter(
                secondApplication.getId(), 20L)).containsExactly("%PDF-SNAPSHOT-B".getBytes());
        assertThatThrownBy(() -> applicationService.getApplicationCvSnapshotForRecruiter(
                firstApplication.getId(), 99L))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.FORBIDDEN);
    }
}
