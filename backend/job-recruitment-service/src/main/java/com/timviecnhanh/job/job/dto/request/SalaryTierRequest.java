package com.timviecnhanh.job.job.dto.request;

import com.timviecnhanh.job.job.enums.EducationLevel;
import com.timviecnhanh.job.job.enums.JobLevel;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record SalaryTierRequest(
        @NotNull JobLevel level,
        @NotNull EducationLevel education,
        @Min(0) @Max(600) Integer minExperienceMonths,
        @Min(0) Integer salaryMin,
        @Min(0) Integer salaryMax,
        @Size(max = 1000) String requirementNote
) {
}
