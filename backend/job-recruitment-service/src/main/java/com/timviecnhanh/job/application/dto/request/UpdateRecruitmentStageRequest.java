package com.timviecnhanh.job.application.dto.request;

import com.timviecnhanh.job.application.enums.ApplicationRecruitmentStage;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record UpdateRecruitmentStageRequest(
        @NotNull ApplicationRecruitmentStage stage,
        @Size(max = 2000) String reason
) {
}
