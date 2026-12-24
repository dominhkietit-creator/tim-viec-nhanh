package com.timviecnhanh.job.application.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;

public record RescheduleApplicationInterviewRequest(
        @NotNull Instant scheduledAt,
        @NotBlank @Size(max = 64) String timeZone,
        @NotNull @Min(15) @Max(480) Integer durationMinutes,
        @Size(max = 1000) String meetingUrl,
        @Size(max = 255) String location,
        @NotNull Instant expectedUpdatedAt,
        @NotBlank @Size(max = 1000) String reason
) {
}
