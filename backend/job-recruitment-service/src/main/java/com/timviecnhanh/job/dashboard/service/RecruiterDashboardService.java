package com.timviecnhanh.job.dashboard.service;

import com.timviecnhanh.job.dashboard.dto.response.RecruiterDashboardResponse;

public interface RecruiterDashboardService {
    RecruiterDashboardResponse getDashboard(Long recruiterUserId, Long jobId, String from, String to);
}
