package com.timviecnhanh.job.application.dto.request;

import com.timviecnhanh.job.application.enums.EvaluationRecommendation;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CreateApplicationEvaluationRequest(
        @NotNull @Min(1) @Max(5) Integer rating,
        @NotNull EvaluationRecommendation recommendation,
        @Size(max = 5000) String strengths,
        @Size(max = 5000) String concerns,
        @Size(max = 5000) String notes
) {
}
