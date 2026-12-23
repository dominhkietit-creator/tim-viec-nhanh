package com.timviecnhanh.job.application.controller;

import com.timviecnhanh.job.application.dto.request.BulkUpdateApplicationsRequest;
import com.timviecnhanh.job.application.dto.request.UpdateApplicationAtsRequest;
import com.timviecnhanh.job.application.dto.request.UpdateApplicationStatusRequest;
import com.timviecnhanh.job.application.dto.response.ApplicationDetailResponse;
import com.timviecnhanh.job.application.dto.response.ApplicationResponse;
import com.timviecnhanh.job.application.dto.response.BulkUpdateApplicationsResponse;
import com.timviecnhanh.job.application.service.ApplicationService;
import com.timviecnhanh.job.common.dto.ApiResponse;
import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.common.security.CurrentUser;
import com.timviecnhanh.job.common.security.SecurityUtils;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

/**
 * Bộ điều khiển ATS dành cho Nhà tuyển dụng xem, đánh giá, ghi chú, tải CV và cập nhật trạng thái hồ sơ ứng tuyển (FR-06).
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

    @GetMapping("/api/recruiter/applications/{id}/detail")
    public ApiResponse<ApplicationDetailResponse> getApplicationDetail(@PathVariable Long id) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(applicationService.getApplicationDetailForRecruiter(id, user.userId()));
    }

    @GetMapping("/api/recruiter/applications/{id}/cv/download")
    public ResponseEntity<byte[]> downloadApplicationCv(@PathVariable Long id) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        byte[] pdf = applicationService.downloadApplicationCvForRecruiter(id, user.userId());
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename("cv-application-" + id + ".pdf").build().toString())
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(pdf);
    }

    @PatchMapping("/api/applications/{id}/status")
    public ApiResponse<ApplicationResponse> updateApplicationStatus(
            @PathVariable Long id,
            @Valid @RequestBody UpdateApplicationStatusRequest request) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Cập nhật trạng thái đơn ứng tuyển thành công",
                applicationService.updateApplicationStatusByRecruiter(id, user.userId(), request));
    }

    @PatchMapping("/api/applications/{id}/ats")
    public ApiResponse<ApplicationResponse> updateApplicationAts(
            @PathVariable Long id,
            @Valid @RequestBody UpdateApplicationAtsRequest request) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Cập nhật thông tin đánh giá hồ sơ thành công",
                applicationService.updateApplicationAtsByRecruiter(id, user.userId(), request));
    }

    @PatchMapping("/api/recruiter/applications/bulk-status")
    public ApiResponse<BulkUpdateApplicationsResponse> bulkUpdateApplications(
            @Valid @RequestBody BulkUpdateApplicationsRequest request) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Đã xử lý cập nhật hàng loạt hồ sơ",
                applicationService.bulkUpdateApplicationsByRecruiter(user.userId(), request));
    }
}
