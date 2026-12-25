package com.timviecnhanh.job.application.dto.response;

public record CandidateRecruitmentSummaryResponse(
        long applicationsTotal,
        long applicationsInProgress,
        long interviewsUpcoming,
        long interviewsAwaitingResponse,
        long offersAwaitingResponse,
        long invitationsAwaitingResponse,
        long savedJobs,
        long unreadNotifications
) {}
