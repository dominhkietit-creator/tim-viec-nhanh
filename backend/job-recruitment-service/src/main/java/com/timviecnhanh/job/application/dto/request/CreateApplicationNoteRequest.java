package com.timviecnhanh.job.application.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateApplicationNoteRequest(
        @NotBlank @Size(max = 5000) String body
) {
}
