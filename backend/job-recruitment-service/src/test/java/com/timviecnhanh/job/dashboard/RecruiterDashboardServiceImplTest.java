package com.timviecnhanh.job.dashboard;

import com.timviecnhanh.job.application.entity.Application;
import com.timviecnhanh.job.application.enums.ApplicationRecruitmentStage;
import com.timviecnhanh.job.application.enums.ApplicationStatus;
import com.timviecnhanh.job.application.repository.ApplicationHistoryRepository;
import com.timviecnhanh.job.application.repository.ApplicationInterviewRepository;
import com.timviecnhanh.job.application.repository.ApplicationRepository;
import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.common.exception.ErrorCode;
import com.timviecnhanh.job.company.entity.Company;
import com.timviecnhanh.job.company.repository.CompanyRepository;
import com.timviecnhanh.job.dashboard.dto.response.RecruiterDashboardResponse;
import com.timviecnhanh.job.dashboard.service.impl.RecruiterDashboardServiceImpl;
import com.timviecnhanh.job.job.entity.Job;
import com.timviecnhanh.job.job.enums.JobStatus;
import com.timviecnhanh.job.job.repository.JobRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.data.domain.Page;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.lenient;

@ExtendWith(MockitoExtension.class)
class RecruiterDashboardServiceImplTest {
    @Mock
    private CompanyRepository companyRepository;
    @Mock
    private JobRepository jobRepository;
    @Mock
    private ApplicationRepository applicationRepository;
    @Mock
    private ApplicationHistoryRepository historyRepository;
    @Mock
    private ApplicationInterviewRepository interviewRepository;

    private RecruiterDashboardServiceImpl service;
    private Company company;

    @BeforeEach
    void setUp() {
        service = new RecruiterDashboardServiceImpl(companyRepository, jobRepository, applicationRepository,
                historyRepository, interviewRepository);
        company = Company.builder().id(1L).ownerUserId(10L).name("Example").build();
        lenient().when(applicationRepository.findAllForRecruiterDashboardPeriod(
                anyLong(), any(), any(), any())).thenAnswer(invocation ->
                applicationRepository.findAllForRecruiterDashboard(invocation.getArgument(0)));
        lenient().when(historyRepository.findRecentForJobs(any(), any())).thenReturn(Page.empty());
    }

    @Test
    void emptyDashboardUsesZeroValues() {
        when(companyRepository.findByOwnerUserId(10L)).thenReturn(Optional.of(company));
        when(jobRepository.findAllByCompanyIdOrderByUpdatedAtDesc(1L)).thenReturn(List.of());
        when(applicationRepository.findAllForRecruiterDashboard(10L)).thenReturn(List.of());

        RecruiterDashboardResponse result = service.getDashboard(10L, null, "2026-12-01", "2026-12-23");

        assertThat(result.jobs().total()).isZero();
        assertThat(result.applications().total()).isZero();
        assertThat(result.funnel()).isNotEmpty();
        assertThat(result.pipelineMode()).isEqualTo("CURRENT_PIPELINE");
    }

    @Test
    void offeredIsNotReportedAsHired() {
        Job job = Job.builder().id(20L).company(company).postedBy(10L).title("Java")
                .status(JobStatus.PUBLISHED).createdAt(Instant.now().minus(2, ChronoUnit.DAYS)).build();
        Application application = Application.builder().id(30L).job(job).candidateId(99L)
                .status(ApplicationStatus.OFFERED).appliedAt(Instant.now().minus(1, ChronoUnit.HOURS)).build();
        when(companyRepository.findByOwnerUserId(10L)).thenReturn(Optional.of(company));
        when(jobRepository.findAllByCompanyIdOrderByUpdatedAtDesc(1L)).thenReturn(List.of(job));
        when(applicationRepository.findAllForRecruiterDashboard(10L)).thenReturn(List.of(application));

        RecruiterDashboardResponse result = service.getDashboard(10L, null, "2026-12-22", "2026-12-23");

        assertThat(result.applications().offered()).isEqualTo(1);
        assertThat(result.applications().hired()).isZero();
        assertThat(result.jobEffectiveness().get(0).offered()).isEqualTo(1);
        assertThat(result.jobEffectiveness().get(0).hired()).isZero();
    }

    @Test
    void hiredStageIsCountedOnlyAfterExplicitHireConfirmation() {
        Job job = Job.builder().id(20L).company(company).postedBy(10L).title("Java")
                .status(JobStatus.PUBLISHED).createdAt(Instant.now().minus(2, ChronoUnit.DAYS)).build();
        Application application = Application.builder().id(31L).job(job).candidateId(100L)
                .status(ApplicationStatus.OFFERED)
                .recruitmentStage(ApplicationRecruitmentStage.HIRED)
                .appliedAt(Instant.now().minus(1, ChronoUnit.HOURS)).build();
        when(companyRepository.findByOwnerUserId(10L)).thenReturn(Optional.of(company));
        when(jobRepository.findAllByCompanyIdOrderByUpdatedAtDesc(1L)).thenReturn(List.of(job));
        when(applicationRepository.findAllForRecruiterDashboard(10L)).thenReturn(List.of(application));

        RecruiterDashboardResponse result = service.getDashboard(10L, null, "2026-12-22", "2026-12-23");

        assertThat(result.applications().hired()).isEqualTo(1);
        assertThat(result.applications().offered()).isEqualTo(1);
        assertThat(result.jobEffectiveness().get(0).hired()).isEqualTo(1);
    }

    @Test
    void foreignJobIdIsForbidden() {
        Job job = Job.builder().id(20L).company(company).postedBy(10L).title("Java").status(JobStatus.PUBLISHED).build();
        when(companyRepository.findByOwnerUserId(10L)).thenReturn(Optional.of(company));
        when(jobRepository.findAllByCompanyIdOrderByUpdatedAtDesc(1L)).thenReturn(List.of(job));

        assertThatThrownBy(() -> service.getDashboard(10L, 99L, "2026-12-01", "2026-12-23"))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.FORBIDDEN);
    }

    @Test
    void rejectsReversedRange() {
        when(companyRepository.findByOwnerUserId(10L)).thenReturn(Optional.of(company));

        assertThatThrownBy(() -> service.getDashboard(10L, null, "2026-12-23", "2026-12-01"))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.VALIDATION_ERROR);
    }

    @Test
    void sameDayRangeIncludesEndOfDay() {
        Instant end = Instant.parse("2026-12-23T23:59:59Z");
        Job job = Job.builder().id(20L).company(company).postedBy(10L).title("Java").status(JobStatus.PUBLISHED).build();
        Application application = Application.builder().id(30L).job(job).candidateId(99L)
                .status(ApplicationStatus.PENDING).appliedAt(end).build();
        when(companyRepository.findByOwnerUserId(10L)).thenReturn(Optional.of(company));
        when(jobRepository.findAllByCompanyIdOrderByUpdatedAtDesc(1L)).thenReturn(List.of(job));
        when(applicationRepository.findAllForRecruiterDashboard(10L)).thenReturn(List.of(application));

        RecruiterDashboardResponse result = service.getDashboard(10L, null, "2026-12-23", "2026-12-23");

        assertThat(result.applications().total()).isEqualTo(1);
    }
}
