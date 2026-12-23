package com.timviecnhanh.job.job.mapper;

import com.timviecnhanh.job.job.dto.response.JobResponse;
import com.timviecnhanh.job.job.dto.response.JobSkillResponse;
import com.timviecnhanh.job.job.dto.response.SalaryTierResponse;
import com.timviecnhanh.job.job.entity.Job;
import com.timviecnhanh.job.job.entity.JobSkill;
import org.springframework.stereotype.Component;

import java.util.Collections;
import java.util.List;

/**
 * Bộ chuyển đổi Entity {@link Job} và danh sách {@link JobSkill} sang {@link JobResponse}.
 */
@Component
public class JobMapper {

    public JobResponse toResponse(Job job, List<JobSkill> jobSkills) {
        List<JobSkillResponse> skillResponses = (jobSkills == null)
                ? Collections.emptyList()
                : jobSkills.stream()
                .map(js -> JobSkillResponse.builder()
                        .skillId(js.getSkill().getId())
                        .skillName(js.getSkill().getName())
                        .normalizedName(js.getSkill().getNormalizedName())
                        .isRequired(js.getIsRequired())
                        .weight(js.getWeight())
                        .build())
                .toList();

        List<String> safeSignals = job.getRiskSignals() == null
                ? Collections.emptyList()
                : List.copyOf(job.getRiskSignals());

        return JobResponse.builder()
                .id(job.getId())
                .companyId(job.getCompany().getId())
                .companyName(job.getCompany().getName())
                .companyLogoUrl(job.getCompany().getLogoUrl())
                .companyVerificationStatus(job.getCompany().getVerificationStatus())
                .postedBy(job.getPostedBy())
                .title(job.getTitle())
                .slug(job.getSlug())
                .description(job.getDescription())
                .requirements(job.getRequirements())
                .benefits(job.getBenefits())
                .level(job.getLevel())
                .workType(job.getWorkType())
                .location(job.getLocation())
                .industry(job.getIndustry())
                .headcount(job.getHeadcount() != null ? job.getHeadcount() : 1)
                .salaryMin(job.getSalaryMin())
                .salaryMax(job.getSalaryMax())
                .salaryTiers(job.getSalaryTiers() == null ? Collections.emptyList() : job.getSalaryTiers().stream()
                        .map(tier -> new SalaryTierResponse(tier.level(), tier.education(), tier.minExperienceMonths(),
                                tier.salaryMin(), tier.salaryMax(), tier.requirementNote()))
                        .toList())
                .salaryNegotiable(job.getSalaryNegotiable())
                .minEducation(job.getMinEducation())
                .minExperienceMonths(job.getMinExperienceMonths())
                .riskLevel(job.getRiskLevel())
                .riskSignals(safeSignals)
                .sourceUrl(job.getSourceUrl())
                .status(job.getStatus())
                .rejectionReason(job.getRejectionReason())
                .moderationAction(job.getModerationAction())
                .moderatedAt(job.getModeratedAt())
                .version(job.getVersion())
                .expiresAt(job.getExpiresAt())
                .publishedAt(job.getPublishedAt())
                .skills(skillResponses)
                .createdAt(job.getCreatedAt())
                .updatedAt(job.getUpdatedAt())
                .build();
    }
}
