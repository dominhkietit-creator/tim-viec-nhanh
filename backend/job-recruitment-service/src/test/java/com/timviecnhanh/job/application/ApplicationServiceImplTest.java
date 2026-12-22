package com.timviecnhanh.job.application;

import com.timviecnhanh.job.application.dto.request.ApplyJobRequest;
import com.timviecnhanh.job.application.dto.request.UpdateApplicationStatusRequest;
import com.timviecnhanh.job.application.dto.response.ApplicationResponse;
import com.timviecnhanh.job.application.entity.Application;
import com.timviecnhanh.job.application.enums.ApplicationStatus;
import com.timviecnhanh.job.application.repository.ApplicationRepository;
import com.timviecnhanh.job.application.service.impl.ApplicationServiceImpl;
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
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Optional;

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
    void applyToJob_duplicateOrRaceCondition_throws409() {
        Job job = buildJob(100L, 20L, JobStatus.PUBLISHED, null);
        when(jobRepository.findWithCompanyById(100L)).thenReturn(Optional.of(job));
        when(applicationRepository.existsByJobIdAndCandidateId(100L, 5L)).thenReturn(false);
        when(external.ownsCv(5L, 99L)).thenReturn(true);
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
    void withdrawalHidesPrivateFieldsOnlyFromRecruiter() {
        Application withdrawn = Application.builder().job(buildJob(100L, 20L, JobStatus.PUBLISHED, null))
                .cvId(99L).coverLetter("private").status(ApplicationStatus.WITHDRAWN).build();
        ApplicationResponse recruiter = ApplicationResponse.forRecruiter(withdrawn);
        assertThat(recruiter.getCvId()).isNull();
        assertThat(recruiter.getCoverLetter()).isNull();
        assertThat(ApplicationResponse.from(withdrawn).getCvId()).isEqualTo(99L);
        assertThat(withdrawn.getCoverLetter()).isEqualTo("private");
    }
}
