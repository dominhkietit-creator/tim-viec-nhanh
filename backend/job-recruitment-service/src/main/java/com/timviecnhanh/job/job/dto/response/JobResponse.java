package com.timviecnhanh.job.job.dto.response;

import com.timviecnhanh.job.company.enums.VerificationStatus;
import com.timviecnhanh.job.job.enums.EducationLevel;
import com.timviecnhanh.job.job.enums.JobLevel;
import com.timviecnhanh.job.job.enums.JobStatus;
import com.timviecnhanh.job.job.enums.RiskLevel;
import com.timviecnhanh.job.job.enums.WorkType;
import lombok.Builder;

import java.time.Instant;
import java.util.List;

/**
 * DTO đầy đủ của một tin tuyển dụng trả ra cho Frontend (kèm thông tin công ty, kỹ năng, kiểm duyệt & chỉ báo rủi ro).
 */
@Builder(toBuilder = true)
public record JobResponse(
        Long id,
        Long companyId,
        String companyName,
        String companyLogoUrl,
        VerificationStatus companyVerificationStatus,
        Long postedBy,
        String title,
        String slug,
        String description,
        String requirements,
        String benefits,
        JobLevel level,
        WorkType workType,
        String location,
        String industry,
        Integer headcount,
        Integer salaryMin,
        Integer salaryMax,
        List<SalaryTierResponse> salaryTiers,
        Boolean salaryNegotiable,
        EducationLevel minEducation,
        Integer minExperienceMonths,
        RiskLevel riskLevel,
        List<String> riskSignals,
        String sourceUrl,
        JobStatus status,
        String rejectionReason,
        String moderationAction,
        Instant moderatedAt,
        Integer version,
        Instant expiresAt,
        Instant publishedAt,
        List<JobSkillResponse> skills,
        Instant createdAt,
        Instant updatedAt
) {
}
