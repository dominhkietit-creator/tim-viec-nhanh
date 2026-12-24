package com.timviecnhanh.job.company.dto.response;

import com.timviecnhanh.job.company.entity.Company;
import com.timviecnhanh.job.company.enums.VerificationStatus;

public record PublicCompanyResponse(
        Long id,
        String name,
        String website,
        String logoUrl,
        String coverImageUrl,
        String industry,
        String companySize,
        String location,
        String description,
        String cultureDescription,
        String benefitsDescription,
        boolean verified
) {
    public static PublicCompanyResponse from(Company company) {
        return new PublicCompanyResponse(
                company.getId(),
                company.getName(),
                company.getWebsite(),
                company.getLogoUrl(),
                company.getCoverImageUrl(),
                company.getIndustry(),
                company.getCompanySize(),
                company.getAddress(),
                company.getDescription(),
                company.getCultureDescription(),
                company.getBenefitsDescription(),
                company.getVerificationStatus() == VerificationStatus.VERIFIED);
    }
}
