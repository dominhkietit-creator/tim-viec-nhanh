package com.timviecnhanh.job.application.dto.response;

import com.timviecnhanh.job.application.entity.ApplicationEvaluation;
import com.timviecnhanh.job.application.enums.EvaluationRecommendation;

import java.time.Instant;

public record ApplicationEvaluationResponse(
        Long id,
        Long reviewerUserId,
        Integer rating,
        EvaluationRecommendation recommendation,
        String strengths,
        String concerns,
        String notes,
        Instant createdAt
) {
    public static ApplicationEvaluationResponse from(ApplicationEvaluation evaluation) {
        return new ApplicationEvaluationResponse(
                evaluation.getId(),
                evaluation.getReviewerUserId(),
                evaluation.getRating(),
                evaluation.getRecommendation(),
                evaluation.getStrengths(),
                evaluation.getConcerns(),
                evaluation.getNotes(),
                evaluation.getCreatedAt());
    }
}
