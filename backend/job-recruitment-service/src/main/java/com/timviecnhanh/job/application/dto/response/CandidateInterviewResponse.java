package com.timviecnhanh.job.application.dto.response;

import com.timviecnhanh.job.application.entity.ApplicationInterview;
import com.timviecnhanh.job.application.enums.InterviewStatus;
import com.timviecnhanh.job.application.enums.ApplicationStatus;

import java.time.Instant;

public record CandidateInterviewResponse(
        Long interviewId,
        Long applicationId,
        ApplicationStatus applicationStatus,
        Long jobId,
        String jobTitle,
        Long companyId,
        String companyName,
        String roundName,
        Instant scheduledStart,
        Instant scheduledEnd,
        String timezone,
        String interviewType,
        String location,
        String meetingUrl,
        com.timviecnhanh.job.application.enums.CandidateInterviewResponse candidateResponse,
        String candidateResponseReason,
        Instant candidateResponseAt,
        InterviewStatus interviewStatus,
        String instructions,
        Instant updatedAt
) {
    public static CandidateInterviewResponse from(ApplicationInterview interview) {
        Instant end=interview.getScheduledAt()==null?null:
                interview.getScheduledAt().plusSeconds(interview.getDurationMinutes()*60L);
        String interviewType=interview.getMeetingUrl()!=null?"ONLINE":
                (interview.getLocation()!=null?"IN_PERSON":"OTHER");
        var application=interview.getApplication();
        var job=application.getJob();
        return new CandidateInterviewResponse(
                interview.getId(),application.getId(),application.getStatus(),job.getId(),job.getTitle(),
                job.getCompany()==null?null:job.getCompany().getId(),
                job.getCompany()==null?null:job.getCompany().getName(),
                interview.getRoundName(),interview.getScheduledAt(),end,
                interview.getTimeZone(),interviewType,interview.getLocation(),
                interview.getMeetingUrl(),interview.getCandidateResponse(),
                interview.getCandidateResponseReason(),interview.getCandidateResponseAt(),
                interview.getStatus(),null,interview.getUpdatedAt());
    }
}
