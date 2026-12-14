package com.timviecnhanh.job.discovery.controller;

import com.timviecnhanh.job.common.dto.ApiResponse;
import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.discovery.dto.response.CandidateAccessLogResponse;
import com.timviecnhanh.job.discovery.service.CandidateDiscoveryService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Bộ điều khiển dành cho Quản trị viên tra cứu nhật ký truy cập hồ sơ ứng viên ({@code candidate_access_logs}).
 */
@RestController
@RequestMapping("/api/admin/access-logs")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class AdminAccessLogController {

    private final CandidateDiscoveryService discoveryService;

    @GetMapping
    public ApiResponse<PageResponse<CandidateAccessLogResponse>> listAccessLogs(
            @RequestParam(required = false) Long recruiterId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.ok(discoveryService.listAccessLogsForAdmin(recruiterId, page, size));
    }
}
