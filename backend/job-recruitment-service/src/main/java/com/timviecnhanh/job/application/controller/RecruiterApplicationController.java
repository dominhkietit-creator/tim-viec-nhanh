package com.timviecnhanh.job.application.controller;

import com.timviecnhanh.job.application.dto.request.UpdateApplicationStatusRequest;
import com.timviecnhanh.job.application.dto.response.ApplicationResponse;
import com.timviecnhanh.job.application.service.ApplicationService;
import com.timviecnhanh.job.common.dto.ApiResponse;
import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.common.security.CurrentUser;
import com.timviecnhanh.job.common.security.SecurityUtils;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

/**
 * Bộ điều khiển dành cho Nhà tuyển dụng xem danh sách ứng viên nộp hồ sơ và cập nhật trạng thái đơn (FR-06).
 */
@RestController
@PreAuthorize("hasRole('RECRUITER')")
@RequiredArgsConstructor
public class RecruiterApplicationController {

    private final ApplicationService applicationService;

    @GetMapping("/api/recruiter/jobs/{id}/applications")
    public ApiResponse<PageResponse<ApplicationResponse>> listJobApplications(
            @PathVariable Long id,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(applicationService.listJobApplicationsForRecruiter(id, user.userId(), page, size));
    }

    @PatchMapping("/api/applications/{id}/status")
    public ApiResponse<ApplicationResponse> updateApplicationStatus(
            @PathVariable Long id,
            @Valid @RequestBody UpdateApplicationStatusRequest request) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Cập nhật trạng thái đơn ứng tuyển thành công",
                applicationService.updateApplicationStatusByRecruiter(id, user.userId(), request));
    }
}
