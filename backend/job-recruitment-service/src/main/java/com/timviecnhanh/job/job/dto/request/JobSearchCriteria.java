package com.timviecnhanh.job.job.dto.request;

import com.timviecnhanh.job.job.enums.JobLevel;
import com.timviecnhanh.job.job.enums.RiskLevel;
import com.timviecnhanh.job.job.enums.WorkType;
import lombok.Builder;

/**
 * Tiêu chí tìm kiếm và lọc tin tuyển dụng công khai ({@code GET /api/jobs} — Tài liệu 6.1 STT 8).
 */
@Builder
public record JobSearchCriteria(
        String keyword,
        JobLevel level,
        WorkType workType,
        String location,
        RiskLevel riskLevel,
        Integer salaryMin,
        Integer salaryMax,
        Integer experienceMinMonths,
        Integer experienceMaxMonths,
        Integer postedWithinDays,
        String industry,
        Long skillId,
        String sortBy,
        int page,
        int size
) {
}
