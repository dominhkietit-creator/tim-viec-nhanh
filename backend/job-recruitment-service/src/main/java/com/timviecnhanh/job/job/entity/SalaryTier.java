package com.timviecnhanh.job.job.entity;

import com.timviecnhanh.job.job.enums.EducationLevel;
import com.timviecnhanh.job.job.enums.JobLevel;

public record SalaryTier(
        JobLevel level,
        EducationLevel education,
        Integer minExperienceMonths,
        Integer salaryMin,
        Integer salaryMax,
        String requirementNote
) {
}
