package com.timviecnhanh.job.job.controller;

import com.timviecnhanh.job.common.dto.ApiResponse;
import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.common.security.CurrentUser;
import com.timviecnhanh.job.common.security.SecurityUtils;
import com.timviecnhanh.job.job.dto.request.BulkCloseJobsRequest;
import com.timviecnhanh.job.job.dto.request.ExtendJobRequest;
import com.timviecnhanh.job.job.dto.request.UpsertJobRequest;
import com.timviecnhanh.job.job.dto.response.BulkCloseJobsResponse;
import com.timviecnhanh.job.job.dto.response.JobDetailWorkspaceResponse;
import com.timviecnhanh.job.job.dto.response.JobResponse;
import com.timviecnhanh.job.job.enums.JobStatus;
import com.timviecnhanh.job.job.service.JobService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

/**
 * Bộ điều khiển V2 dành cho Nhà tuyển dụng quản lý toàn bộ vòng đời tin tuyển dụng.
 */
@RestController
@PreAuthorize("hasRole('RECRUITER')")
@RequiredArgsConstructor
public class RecruiterJobController {

    private final JobService jobService;

    @PostMapping("/api/jobs")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<JobResponse> createJob(@Valid @RequestBody UpsertJobRequest request) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Tạo tin tuyển dụng thành công", jobService.createJob(user.userId(), request));
    }

    @PutMapping("/api/jobs/{id}")
    public ApiResponse<JobResponse> updateJob(
            @PathVariable Long id,
            @Valid @RequestBody UpsertJobRequest request) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Cập nhật tin tuyển dụng thành công", jobService.updateJob(user.userId(), id, request));
    }

    @PostMapping("/api/jobs/{id}/duplicate")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<JobResponse> duplicateJob(@PathVariable Long id) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Đã sao chép tin tuyển dụng thành bản nháp mới", jobService.duplicateJob(user.userId(), id));
    }

    @PatchMapping("/api/jobs/{id}/submit")
    public ApiResponse<JobResponse> submitForReview(@PathVariable Long id) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Đã gửi tin tuyển dụng chờ kiểm duyệt", jobService.submitJobForReview(user.userId(), id));
    }

    @PatchMapping("/api/jobs/{id}/reopen")
    public ApiResponse<JobResponse> reopenJob(
            @PathVariable Long id,
            @RequestBody(required = false) @Valid ExtendJobRequest request) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Đã gửi lại tin tuyển dụng chờ kiểm duyệt", jobService.reopenJob(user.userId(), id, request));
    }

    @PatchMapping("/api/jobs/{id}/extend")
    public ApiResponse<JobResponse> extendJob(
            @PathVariable Long id,
            @Valid @RequestBody ExtendJobRequest request) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Đã gia hạn ngày hết hạn tin tuyển dụng", jobService.extendJob(user.userId(), id, request));
    }

    @PatchMapping("/api/jobs/{id}/close")
    public ApiResponse<JobResponse> closeJob(@PathVariable Long id) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Đã đóng tin tuyển dụng", jobService.closeJob(user.userId(), id));
    }

    @PatchMapping("/api/recruiter/jobs/bulk-close")
    public ApiResponse<BulkCloseJobsResponse> bulkCloseJobs(@Valid @RequestBody BulkCloseJobsRequest request) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Đã xử lý đóng tin hàng loạt", jobService.bulkCloseJobs(user.userId(), request));
    }

    @GetMapping("/api/recruiter/jobs/{id}/detail")
    public ApiResponse<JobDetailWorkspaceResponse> getJobDetail(@PathVariable Long id) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(jobService.getJobDetailForRecruiter(user.userId(), id));
    }

    @GetMapping("/api/recruiter/jobs")
    public ApiResponse<PageResponse<JobResponse>> listMyJobs(
            @RequestParam(required = false) JobStatus status,
            @RequestParam(required = false) Boolean expired,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false, defaultValue = "newest") String sort,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(jobService.listMyJobs(user.userId(), status, expired, keyword, sort, page, size));
    }
}
