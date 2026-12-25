package com.timviecnhanh.job.application.dto.response;

import com.timviecnhanh.job.application.entity.ApplicationInterviewFeedback;
import com.timviecnhanh.job.application.enums.EvaluationRecommendation;

import java.time.Instant;

public record ApplicationInterviewFeedbackResponse(
        Long id,
        Long reviewerUserId,
        Integer rating,
        EvaluationRecommendation recommendation,
        String strengths,
        String concerns,
        String notes,
        Instant createdAt
) {
    public static ApplicationInterviewFeedbackResponse from(ApplicationInterviewFeedback feedback) {
        return new ApplicationInterviewFeedbackResponse(
                feedback.getId(),
                feedback.getReviewerUserId(),
                feedback.getRating(),
                feedback.getRecommendation(),
                feedback.getStrengths(),
                feedback.getConcerns(),
                feedback.getNotes(),
                feedback.getCreatedAt());
    }
}
