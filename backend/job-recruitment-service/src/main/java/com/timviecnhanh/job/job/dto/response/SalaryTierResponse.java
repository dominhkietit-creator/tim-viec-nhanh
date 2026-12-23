package com.timviecnhanh.job.job.dto.response;

import com.timviecnhanh.job.job.enums.EducationLevel;
import com.timviecnhanh.job.job.enums.JobLevel;

public record SalaryTierResponse(
        JobLevel level,
        EducationLevel education,
        Integer minExperienceMonths,
        Integer salaryMin,
        Integer salaryMax,
        String requirementNote
) {
}
