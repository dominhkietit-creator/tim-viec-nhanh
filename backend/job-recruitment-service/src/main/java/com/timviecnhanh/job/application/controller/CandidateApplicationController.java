package com.timviecnhanh.job.application.controller;

import com.timviecnhanh.job.application.dto.request.ApplyJobRequest;
import com.timviecnhanh.job.application.dto.response.ApplicationResponse;
import com.timviecnhanh.job.application.service.ApplicationService;
import com.timviecnhanh.job.common.dto.ApiResponse;
import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.common.security.CurrentUser;
import com.timviecnhanh.job.common.security.SecurityUtils;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

/**
 * Bộ điều khiển dành cho Ứng viên nộp hồ sơ, xem lịch sử ứng tuyển và rút đơn (FR-06).
 */
@RestController
@PreAuthorize("hasRole('CANDIDATE')")
@RequiredArgsConstructor
public class CandidateApplicationController {

    private final ApplicationService applicationService;

    @PostMapping("/api/jobs/{id}/apply")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<ApplicationResponse> applyToJob(
            @PathVariable Long id,
            @Valid @RequestBody ApplyJobRequest request) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Nộp hồ sơ ứng tuyển thành công",
                applicationService.applyToJob(id, user.userId(), request));
    }

    @GetMapping("/api/candidates/me/applications")
    public ApiResponse<PageResponse<ApplicationResponse>> listMyApplications(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(applicationService.listMyApplications(user.userId(), page, size));
    }

    @PatchMapping("/api/applications/{id}/withdraw")
    public ApiResponse<ApplicationResponse> withdrawApplication(@PathVariable Long id) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Rút đơn ứng tuyển thành công",
                applicationService.withdrawApplication(id, user.userId()));
    }
}
