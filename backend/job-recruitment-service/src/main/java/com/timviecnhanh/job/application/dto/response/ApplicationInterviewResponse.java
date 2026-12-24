package com.timviecnhanh.job.application.dto.response;

import com.timviecnhanh.job.application.entity.ApplicationInterview;
import com.timviecnhanh.job.application.enums.InterviewStatus;

import java.time.Instant;

public record ApplicationInterviewResponse(
        Long id,
        Long applicationId,
        Long candidateId,
        String candidateName,
        Long jobId,
        String jobTitle,
        String positionTitle,
        String roundName,
        Instant scheduledAt,
        String timeZone,
        Integer durationMinutes,
        String meetingUrl,
        String location,
        InterviewStatus status,
        String internalNotes,
        Long createdByUserId,
        Instant createdAt,
        Instant updatedAt
) {
    public static ApplicationInterviewResponse from(ApplicationInterview interview) {
        return from(interview,null);
    }
    public static ApplicationInterviewResponse from(ApplicationInterview interview,String candidateName) {
        return new ApplicationInterviewResponse(
                interview.getId(),
                interview.getApplication().getId(),
                interview.getApplication().getCandidateId(),
                candidateName,
                interview.getApplication().getJob().getId(),
                interview.getApplication().getJob().getTitle(),
                interview.getApplication().getJob().getTitle(),
                interview.getRoundName(),
                interview.getScheduledAt(),
                interview.getTimeZone(),
                interview.getDurationMinutes(),
                interview.getMeetingUrl(),
                interview.getLocation(),
                interview.getStatus(),
                interview.getInternalNotes(),
                interview.getCreatedByUserId(),
                interview.getCreatedAt(),
                interview.getUpdatedAt());
    }
}
