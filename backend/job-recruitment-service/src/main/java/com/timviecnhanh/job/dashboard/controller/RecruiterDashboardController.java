package com.timviecnhanh.job.dashboard.controller;

import com.timviecnhanh.job.common.dto.ApiResponse;
import com.timviecnhanh.job.common.security.CurrentUser;
import com.timviecnhanh.job.common.security.SecurityUtils;
import com.timviecnhanh.job.dashboard.dto.response.RecruiterDashboardResponse;
import com.timviecnhanh.job.dashboard.service.RecruiterDashboardService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/recruiter/dashboard")
@PreAuthorize("hasRole('RECRUITER')")
@RequiredArgsConstructor
public class RecruiterDashboardController {
    private final RecruiterDashboardService dashboardService;

    @GetMapping
    public ApiResponse<RecruiterDashboardResponse> getDashboard(
            @RequestParam(required = false) Long jobId,
            @RequestParam(required = false) String from,
            @RequestParam(required = false) String to) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(dashboardService.getDashboard(user.userId(), jobId, from, to));
    }
}
