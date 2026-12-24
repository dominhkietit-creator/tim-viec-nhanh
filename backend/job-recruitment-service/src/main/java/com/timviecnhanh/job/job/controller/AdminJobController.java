package com.timviecnhanh.job.job.controller;

import com.timviecnhanh.job.common.dto.ApiResponse;
import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.common.security.CurrentUser;
import com.timviecnhanh.job.common.security.SecurityUtils;
import com.timviecnhanh.job.job.dto.request.AdminModerateJobRequest;
import com.timviecnhanh.job.job.dto.response.JobResponse;
import com.timviecnhanh.job.job.dto.response.AdminJobSummaryResponse;
import com.timviecnhanh.job.job.enums.RiskLevel;
import com.timviecnhanh.job.job.enums.JobStatus;
import com.timviecnhanh.job.job.service.JobService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

/**
 * Bộ điều khiển dành cho Quản trị viên (ADMIN) kiểm duyệt đăng, từ chối hoặc ẩn tin tuyển dụng (RBAC A4).
 */
@RestController
@RequestMapping("/api/admin/jobs")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class AdminJobController {

    private final JobService jobService;

    @GetMapping
    public ApiResponse<PageResponse<JobResponse>> listJobs(
            @RequestParam(required = false) JobStatus status,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) RiskLevel riskLevel,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.ok(jobService.listJobsForAdmin(status, keyword, riskLevel, page, size));
    }

    @GetMapping("/summary")
    public ApiResponse<AdminJobSummaryResponse> summary() {
        return ApiResponse.ok(jobService.getAdminJobSummary());
    }

    @PatchMapping("/{id}/moderation")
    public ApiResponse<JobResponse> moderateJob(
            @PathVariable Long id,
            @Valid @RequestBody AdminModerateJobRequest request) {
        return ApiResponse.ok("Kiểm duyệt tin tuyển dụng thành công",
                jobService.moderateJob(id, request));
    }
}
