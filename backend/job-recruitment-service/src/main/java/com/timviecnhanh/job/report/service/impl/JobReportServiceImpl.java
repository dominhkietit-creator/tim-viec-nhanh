package com.timviecnhanh.job.report.service.impl;

import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.common.exception.ErrorCode;
import com.timviecnhanh.job.job.entity.Job;
import com.timviecnhanh.job.job.enums.JobStatus;
import com.timviecnhanh.job.job.repository.JobRepository;
import com.timviecnhanh.job.job.risk.JobRiskEvaluator;
import com.timviecnhanh.job.report.dto.request.CreateJobReportRequest;
import com.timviecnhanh.job.report.dto.request.ResolveJobReportRequest;
import com.timviecnhanh.job.report.dto.response.JobReportResponse;
import com.timviecnhanh.job.report.entity.JobReport;
import com.timviecnhanh.job.report.enums.ReportStatus;
import com.timviecnhanh.job.report.repository.JobReportRepository;
import com.timviecnhanh.job.report.service.JobReportService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Cài đặt nghiệp vụ báo cáo tin tuyển dụng đáng ngờ và xử lý hậu kiểm của Admin (FR-05).
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class JobReportServiceImpl implements JobReportService {

    private static final int MAX_PAGE_SIZE = 50;

    private final JobReportRepository jobReportRepository;
    private final JobRepository jobRepository;
    private final JobRiskEvaluator jobRiskEvaluator;

    @Override
    @Transactional
    public JobReportResponse createReport(Long jobId, Long reporterUserId, CreateJobReportRequest request) {
        Job job = jobRepository.findWithCompanyById(jobId)
                .orElseThrow(() -> new BusinessException(ErrorCode.JOB_NOT_FOUND));

        // Chỉ cho phép báo cáo tin đang công khai (tránh lộ tồn tại của tin DRAFT / HIDDEN)
        if (job.getStatus() != JobStatus.PUBLISHED) {
            throw new BusinessException(ErrorCode.JOB_NOT_FOUND);
        }

        // Chống spam: mỗi người dùng chỉ được có 1 báo cáo đang OPEN cho cùng 1 tin tuyển dụng
        if (jobReportRepository.existsByJobIdAndReporterUserIdAndStatus(jobId, reporterUserId, ReportStatus.OPEN)) {
            throw new BusinessException(ErrorCode.DUPLICATE_OPEN_REPORT);
        }

        String normalizedDetails = (request.getDetails() == null || request.getDetails().isBlank())
                ? null
                : request.getDetails().trim();

        JobReport report = JobReport.builder()
                .job(job)
                .reporterUserId(reporterUserId)
                .reasonCode(request.getReasonCode())
                .details(normalizedDetails)
                .status(ReportStatus.OPEN)
                .build();

        // saveAndFlush để JobRiskEvaluator đếm chính xác cả báo cáo OPEN vừa phát sinh
        JobReport saved = jobReportRepository.saveAndFlush(report);

        // Kích hoạt bộ máy chỉ báo rủi ro (có thể đẩy job lên NEEDS_VERIFICATION / HIGH_CAUTION khi >= 2 báo cáo)
        jobRiskEvaluator.applyRiskAssessment(job);
        jobRepository.save(job);

        log.info("Ứng viên userId={} đã báo cáo tin jobId={} (lý do={}, riskLevel mới={})",
                reporterUserId, jobId, request.getReasonCode(), job.getRiskLevel());
        return JobReportResponse.from(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<JobReportResponse> listReportsForAdmin(ReportStatus status, int page, int size) {
        Pageable pageable = PageRequest.of(Math.max(0, page), Math.min(Math.max(1, size), MAX_PAGE_SIZE),
                Sort.by(Sort.Direction.DESC, "createdAt", "id"));
        Page<JobReport> result = (status != null)
                ? jobReportRepository.findForAdminByStatus(status, pageable)
                : jobReportRepository.findForAdmin(pageable);
        return PageResponse.from(result.map(JobReportResponse::from));
    }

    @Override
    @Transactional
    public JobReportResponse resolveReport(Long reportId, ResolveJobReportRequest request) {
        JobReport report = jobReportRepository.findWithJobAndCompanyById(reportId)
                .orElseThrow(() -> new BusinessException(ErrorCode.REPORT_NOT_FOUND));

        ReportStatus targetStatus = request.getStatus();
        if (!report.getStatus().canTransitionTo(targetStatus)) {
            throw new BusinessException(ErrorCode.INVALID_STATE_TRANSITION,
                    String.format("Không thể chuyển trạng thái báo cáo từ %s sang %s",
                            report.getStatus(), targetStatus));
        }

        report.setStatus(targetStatus);
        // saveAndFlush để số lượng báo cáo OPEN mới được phản ánh ngay khi tính lại rủi ro
        JobReport saved = jobReportRepository.saveAndFlush(report);

        Job job = report.getJob();
        if (request.isHideJob() && job.getStatus() != JobStatus.HIDDEN) {
            if (!job.getStatus().canTransitionTo(JobStatus.HIDDEN)) {
                throw new BusinessException(ErrorCode.INVALID_STATE_TRANSITION,
                        String.format("Không thể ẩn tin tuyển dụng đang ở trạng thái %s", job.getStatus()));
            }
            job.transitionTo(JobStatus.HIDDEN);
        }

        // Tính lại chỉ báo rủi ro cho tin (khi báo cáo OPEN được xử lý/bác bỏ, tín hiệu nhiều báo cáo sẽ tự gỡ)
        jobRiskEvaluator.applyRiskAssessment(job);
        jobRepository.save(job);

        log.info("Admin xử lý báo cáo reportId={} -> {}, hideJob={}, jobId={} status={}, riskLevel={}",
                reportId, targetStatus, request.isHideJob(), job.getId(), job.getStatus(), job.getRiskLevel());
        return JobReportResponse.from(saved);
    }
}
