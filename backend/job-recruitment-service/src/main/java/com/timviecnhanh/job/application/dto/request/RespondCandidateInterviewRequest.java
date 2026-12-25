package com.timviecnhanh.job.application.dto.request;

import jakarta.validation.constraints.Size;

public record RespondCandidateInterviewRequest(
        @Size(max=2000) String reason
) {}
