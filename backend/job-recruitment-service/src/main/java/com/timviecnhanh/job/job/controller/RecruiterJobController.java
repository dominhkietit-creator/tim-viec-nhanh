package com.timviecnhanh.job.job.controller;

import com.timviecnhanh.job.common.dto.ApiResponse;
import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.common.security.CurrentUser;
import com.timviecnhanh.job.common.security.SecurityUtils;
import com.timviecnhanh.job.job.dto.request.UpsertJobRequest;
import com.timviecnhanh.job.job.dto.response.JobResponse;
import com.timviecnhanh.job.job.service.JobService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

/**
 * Bộ điều khiển dành cho Nhà tuyển dụng tạo, chỉnh sửa, gửi duyệt và đóng tin tuyển dụng (Tài liệu 6.1 — STT 9).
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

    @PatchMapping("/api/jobs/{id}/submit")
    public ApiResponse<JobResponse> submitForReview(@PathVariable Long id) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Đã gửi tin tuyển dụng chờ kiểm duyệt", jobService.submitJobForReview(user.userId(), id));
    }

    @PatchMapping("/api/jobs/{id}/close")
    public ApiResponse<JobResponse> closeJob(@PathVariable Long id) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Đã đóng tin tuyển dụng", jobService.closeJob(user.userId(), id));
    }

    @GetMapping("/api/recruiter/jobs")
    public ApiResponse<PageResponse<JobResponse>> listMyJobs(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(jobService.listMyJobs(user.userId(), page, size));
    }
}
