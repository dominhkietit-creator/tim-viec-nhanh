package com.timviecnhanh.job.dashboard.controller;

import com.timviecnhanh.job.common.dto.ApiResponse;
import com.timviecnhanh.job.dashboard.dto.response.AdminDashboardSummaryResponse;
import com.timviecnhanh.job.dashboard.service.AdminDashboardSummaryService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/dashboard")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class AdminDashboardController {
    private final AdminDashboardSummaryService summaryService;

    @GetMapping("/summary")
    public ApiResponse<AdminDashboardSummaryResponse> summary() {
        return ApiResponse.ok(summaryService.getSummary());
    }
}
