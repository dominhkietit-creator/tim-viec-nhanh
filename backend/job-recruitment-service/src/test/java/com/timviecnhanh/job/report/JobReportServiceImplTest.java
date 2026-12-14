package com.timviecnhanh.job.report;

import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.common.exception.ErrorCode;
import com.timviecnhanh.job.company.entity.Company;
import com.timviecnhanh.job.job.entity.Job;
import com.timviecnhanh.job.job.enums.JobStatus;
import com.timviecnhanh.job.job.enums.RiskLevel;
import com.timviecnhanh.job.job.repository.JobRepository;
import com.timviecnhanh.job.job.risk.JobRiskEvaluator;
import com.timviecnhanh.job.report.dto.request.CreateJobReportRequest;
import com.timviecnhanh.job.report.dto.request.ResolveJobReportRequest;
import com.timviecnhanh.job.report.dto.response.JobReportResponse;
import com.timviecnhanh.job.report.entity.JobReport;
import com.timviecnhanh.job.report.enums.ReportReasonCode;
import com.timviecnhanh.job.report.enums.ReportStatus;
import com.timviecnhanh.job.report.repository.JobReportRepository;
import com.timviecnhanh.job.report.service.impl.JobReportServiceImpl;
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
import static org.mockito.Mockito.*;

/**
 * Kiểm thử đơn vị cho nghiệp vụ báo cáo tin tuyển dụng & xử lý của Admin (Bước B8).
 */
@ExtendWith(MockitoExtension.class)
class JobReportServiceImplTest {

    @Mock
    private JobReportRepository jobReportRepository;

    @Mock
    private JobRepository jobRepository;

    @Mock
    private JobRiskEvaluator jobRiskEvaluator;

    @InjectMocks
    private JobReportServiceImpl jobReportService;

    private Job buildPublishedJob(Long id) {
        return Job.builder()
                .id(id)
                .company(Company.builder().id(10L).name("ABC Tech").build())
                .title("Thực tập sinh Java")
                .slug("thuc-tap-sinh-java-" + id)
                .status(JobStatus.PUBLISHED)
                .riskLevel(RiskLevel.LOW)
                .build();
    }

    @Test
    void createReport_publishedJob_savesAndRecalculatesRisk() {
        Job job = buildPublishedJob(100L);
        when(jobRepository.findWithCompanyById(100L)).thenReturn(Optional.of(job));
        when(jobReportRepository.existsByJobIdAndReporterUserIdAndStatus(100L, 5L, ReportStatus.OPEN))
                .thenReturn(false);
        when(jobReportRepository.saveAndFlush(any(JobReport.class))).thenAnswer(inv -> {
            JobReport r = inv.getArgument(0);
            r.setId(1L);
            r.setCreatedAt(Instant.now());
            return r;
        });

        CreateJobReportRequest req = CreateJobReportRequest.builder()
                .reasonCode(ReportReasonCode.ASKING_FOR_MONEY)
                .details("  Yêu cầu đóng phí đồng phục 500k  ")
                .build();

        JobReportResponse res = jobReportService.createReport(100L, 5L, req);

        assertThat(res.getId()).isEqualTo(1L);
        assertThat(res.getStatus()).isEqualTo(ReportStatus.OPEN);
        assertThat(res.getDetails()).isEqualTo("Yêu cầu đóng phí đồng phục 500k");
        verify(jobRiskEvaluator).applyRiskAssessment(job);
        verify(jobRepository).save(job);
    }

    @Test
    void createReport_duplicateOpenReport_throws409() {
        Job job = buildPublishedJob(100L);
        when(jobRepository.findWithCompanyById(100L)).thenReturn(Optional.of(job));
        when(jobReportRepository.existsByJobIdAndReporterUserIdAndStatus(100L, 5L, ReportStatus.OPEN))
                .thenReturn(true);

        CreateJobReportRequest req = CreateJobReportRequest.builder()
                .reasonCode(ReportReasonCode.FAKE_COMPANY)
                .build();

        assertThatThrownBy(() -> jobReportService.createReport(100L, 5L, req))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.DUPLICATE_OPEN_REPORT);

        verify(jobReportRepository, never()).saveAndFlush(any());
        verify(jobRiskEvaluator, never()).applyRiskAssessment(any());
    }

    @Test
    void createReport_nonPublishedJob_throws404() {
        Job draftJob = buildPublishedJob(101L);
        draftJob.setStatus(JobStatus.DRAFT);
        when(jobRepository.findWithCompanyById(101L)).thenReturn(Optional.of(draftJob));

        CreateJobReportRequest req = CreateJobReportRequest.builder()
                .reasonCode(ReportReasonCode.OTHER)
                .build();

        assertThatThrownBy(() -> jobReportService.createReport(101L, 5L, req))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.JOB_NOT_FOUND);
    }

    @Test
    void resolveReport_validTransitionWithHideJob_hidesJobAndRecalculatesRisk() {
        Job job = buildPublishedJob(100L);
        JobReport report = JobReport.builder()
                .id(7L)
                .job(job)
                .reporterUserId(5L)
                .reasonCode(ReportReasonCode.ASKING_FOR_MONEY)
                .status(ReportStatus.OPEN)
                .createdAt(Instant.now())
                .build();

        when(jobReportRepository.findWithJobAndCompanyById(7L)).thenReturn(Optional.of(report));
        when(jobReportRepository.saveAndFlush(any(JobReport.class))).thenAnswer(inv -> inv.getArgument(0));

        ResolveJobReportRequest req = ResolveJobReportRequest.builder()
                .status(ReportStatus.RESOLVED)
                .hideJob(true)
                .build();

        JobReportResponse res = jobReportService.resolveReport(7L, req);

        assertThat(res.getStatus()).isEqualTo(ReportStatus.RESOLVED);
        assertThat(job.getStatus()).isEqualTo(JobStatus.HIDDEN);
        verify(jobRiskEvaluator).applyRiskAssessment(job);
        verify(jobRepository).save(job);
    }

    @Test
    void resolveReport_alreadyResolved_throws409InvalidTransition() {
        Job job = buildPublishedJob(100L);
        JobReport report = JobReport.builder()
                .id(8L)
                .job(job)
                .reporterUserId(5L)
                .reasonCode(ReportReasonCode.OTHER)
                .status(ReportStatus.RESOLVED)
                .build();

        when(jobReportRepository.findWithJobAndCompanyById(8L)).thenReturn(Optional.of(report));

        ResolveJobReportRequest req = ResolveJobReportRequest.builder()
                .status(ReportStatus.DISMISSED)
                .hideJob(false)
                .build();

        assertThatThrownBy(() -> jobReportService.resolveReport(8L, req))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.INVALID_STATE_TRANSITION);
    }
}
