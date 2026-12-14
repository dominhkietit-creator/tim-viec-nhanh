package com.timviecnhanh.job.report.dto.response;

import com.timviecnhanh.job.job.enums.JobStatus;
import com.timviecnhanh.job.job.enums.RiskLevel;
import com.timviecnhanh.job.report.entity.JobReport;
import com.timviecnhanh.job.report.enums.ReportReasonCode;
import com.timviecnhanh.job.report.enums.ReportStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

/**
 * Dữ liệu phản hồi chi tiết một báo cáo tin tuyển dụng.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class JobReportResponse {

    private Long id;
    private Long jobId;
    private String jobTitle;
    private String jobSlug;
    private JobStatus jobStatus;
    private RiskLevel jobRiskLevel;
    private Long reporterUserId;
    private ReportReasonCode reasonCode;
    private String details;
    private ReportStatus status;
    private Instant createdAt;

    public static JobReportResponse from(JobReport report) {
        return JobReportResponse.builder()
                .id(report.getId())
                .jobId(report.getJob().getId())
                .jobTitle(report.getJob().getTitle())
                .jobSlug(report.getJob().getSlug())
                .jobStatus(report.getJob().getStatus())
                .jobRiskLevel(report.getJob().getRiskLevel())
                .reporterUserId(report.getReporterUserId())
                .reasonCode(report.getReasonCode())
                .details(report.getDetails())
                .status(report.getStatus())
                .createdAt(report.getCreatedAt())
                .build();
    }
}
