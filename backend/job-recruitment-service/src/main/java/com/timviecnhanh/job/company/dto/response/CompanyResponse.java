package com.timviecnhanh.job.company.dto.response;

import com.timviecnhanh.job.company.enums.VerificationStatus;
import lombok.Builder;

import java.time.Instant;

/**
 * DTO trả về thông tin doanh nghiệp và trạng thái xác minh pháp nhân (Bảng {@code companies}).
 */
@Builder
public record CompanyResponse(
        Long id,
        Long ownerUserId,
        String name,
        String taxCode,
        String website,
        String logoUrl,
        String industry,
        String companySize,
        String address,
        String description,
        VerificationStatus verificationStatus,
        Instant verifiedAt,
        Instant createdAt,
        Instant updatedAt,
        String coverImageUrl,
        String cultureDescription,
        String benefitsDescription,
        String representativeName,
        String representativeTitle,
        String recruitmentContactName,
        String recruitmentContactEmail,
        String recruitmentContactPhone,
        String verificationRejectionReason
) {
}
