package com.timviecnhanh.job.job.dto.response;

import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.company.enums.VerificationStatus;
import com.timviecnhanh.job.job.enums.EducationLevel;
import com.timviecnhanh.job.job.enums.JobLevel;
import com.timviecnhanh.job.job.enums.JobStatus;
import com.timviecnhanh.job.job.enums.RiskLevel;
import com.timviecnhanh.job.job.enums.WorkType;

import java.time.Instant;
import java.util.List;

public record PublicJobResponse(
        Long id,
        Long companyId,
        String companyName,
        String companyLogoUrl,
        boolean companyVerified,
        VerificationStatus companyVerificationStatus,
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
        JobStatus status,
        Instant expiresAt,
        Instant publishedAt,
        List<JobSkillResponse> skills,
        Instant createdAt,
        Instant updatedAt
) {
    public static PublicJobResponse from(JobResponse job) {
        boolean verified = job.companyVerificationStatus() == VerificationStatus.VERIFIED;
        return new PublicJobResponse(
                job.id(),
                job.companyId(),
                job.companyName(),
                job.companyLogoUrl(),
                verified,
                verified ? VerificationStatus.VERIFIED : null,
                job.title(),
                job.slug(),
                job.description(),
                job.requirements(),
                job.benefits(),
                job.level(),
                job.workType(),
                job.location(),
                job.industry(),
                job.headcount(),
                job.salaryMin(),
                job.salaryMax(),
                job.salaryTiers(),
                job.salaryNegotiable(),
                job.minEducation(),
                job.minExperienceMonths(),
                job.riskLevel(),
                job.riskSignals(),
                job.status(),
                job.expiresAt(),
                job.publishedAt(),
                job.skills(),
                job.createdAt(),
                job.updatedAt());
    }

    public static PageResponse<PublicJobResponse> pageFrom(PageResponse<JobResponse> page) {
        return PageResponse.<PublicJobResponse>builder()
                .content(page.getContent().stream().map(PublicJobResponse::from).toList())
                .page(page.getPage())
                .size(page.getSize())
                .totalElements(page.getTotalElements())
                .totalPages(page.getTotalPages())
                .last(page.isLast())
                .build();
    }
}
