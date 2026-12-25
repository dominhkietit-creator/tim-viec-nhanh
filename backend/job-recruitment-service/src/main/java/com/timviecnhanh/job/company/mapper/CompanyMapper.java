package com.timviecnhanh.job.company.mapper;

import com.timviecnhanh.job.company.dto.response.CompanyResponse;
import com.timviecnhanh.job.company.entity.Company;
import org.springframework.stereotype.Component;

/**
 * Bộ chuyển đổi giữa Entity {@link Company} và DTO {@link CompanyResponse}.
 */
@Component
public class CompanyMapper {

    public CompanyResponse toResponse(Company company) {
        return CompanyResponse.builder()
                .id(company.getId())
                .ownerUserId(company.getOwnerUserId())
                .name(company.getName())
                .taxCode(company.getTaxCode())
                .website(company.getWebsite())
                .logoUrl(company.getLogoUrl())
                .industry(company.getIndustry())
                .companySize(company.getCompanySize())
                .address(company.getAddress())
                .description(company.getDescription())
                .verificationStatus(company.getVerificationStatus())
                .verifiedAt(company.getVerifiedAt())
                .createdAt(company.getCreatedAt())
                .updatedAt(company.getUpdatedAt())
                .coverImageUrl(company.getCoverImageUrl())
                .cultureDescription(company.getCultureDescription())
                .benefitsDescription(company.getBenefitsDescription())
                .representativeName(company.getRepresentativeName())
                .representativeTitle(company.getRepresentativeTitle())
                .recruitmentContactName(company.getRecruitmentContactName())
                .recruitmentContactEmail(company.getRecruitmentContactEmail())
                .recruitmentContactPhone(company.getRecruitmentContactPhone())
                .verificationRejectionReason(company.getVerificationRejectionReason())
                .build();
    }
}
