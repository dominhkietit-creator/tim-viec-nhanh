package com.timviecnhanh.job.report.controller;

import com.timviecnhanh.job.common.dto.ApiResponse;
import com.timviecnhanh.job.common.security.CurrentUser;
import com.timviecnhanh.job.common.security.SecurityUtils;
import com.timviecnhanh.job.report.dto.request.CreateJobReportRequest;
import com.timviecnhanh.job.report.dto.response.JobReportResponse;
import com.timviecnhanh.job.report.service.JobReportService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

/**
 * Bộ điều khiển cho Ứng viên báo cáo tin tuyển dụng đáng ngờ (FR-05).
 */
@RestController
@PreAuthorize("hasRole('CANDIDATE')")
@RequiredArgsConstructor
public class JobReportController {

    private final JobReportService jobReportService;

    @PostMapping("/api/jobs/{id}/reports")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<JobReportResponse> reportJob(
            @PathVariable Long id,
            @Valid @RequestBody CreateJobReportRequest request) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Đã ghi nhận báo cáo tin tuyển dụng",
                jobReportService.createReport(id, user.userId(), request));
    }
}
