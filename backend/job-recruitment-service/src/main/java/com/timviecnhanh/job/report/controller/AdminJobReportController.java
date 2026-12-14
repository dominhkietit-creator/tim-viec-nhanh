package com.timviecnhanh.job.report.controller;

import com.timviecnhanh.job.common.dto.ApiResponse;
import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.report.dto.request.ResolveJobReportRequest;
import com.timviecnhanh.job.report.dto.response.JobReportResponse;
import com.timviecnhanh.job.report.enums.ReportStatus;
import com.timviecnhanh.job.report.service.JobReportService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

/**
 * Bộ điều khiển dành cho Quản trị viên xem và xử lý báo cáo tin tuyển dụng đáng ngờ (FR-05).
 */
@RestController
@RequestMapping("/api/admin/reports")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class AdminJobReportController {

    private final JobReportService jobReportService;

    @GetMapping
    public ApiResponse<PageResponse<JobReportResponse>> listReports(
            @RequestParam(required = false) ReportStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.ok(jobReportService.listReportsForAdmin(status, page, size));
    }

    @PatchMapping("/{id}")
    public ApiResponse<JobReportResponse> resolveReport(
            @PathVariable Long id,
            @Valid @RequestBody ResolveJobReportRequest request) {
        return ApiResponse.ok("Cập nhật trạng thái xử lý báo cáo thành công",
                jobReportService.resolveReport(id, request));
    }
}
