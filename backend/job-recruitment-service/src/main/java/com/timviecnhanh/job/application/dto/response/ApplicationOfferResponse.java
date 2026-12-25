package com.timviecnhanh.job.application.dto.response;

import com.timviecnhanh.job.application.entity.ApplicationOffer;
import com.timviecnhanh.job.application.enums.OfferResponseSource;
import com.timviecnhanh.job.application.enums.OfferStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record ApplicationOfferResponse(
        Long id,
        Long applicationId,
        BigDecimal salaryAmount,
        String currency,
        String employmentType,
        LocalDate employmentStartDate,
        Instant expiresAt,
        String terms,
        OfferStatus status,
        Instant sentAt,
        Instant responseAt,
        OfferResponseSource responseSource,
        String responseReference,
        String responseNote,
        Long responseRecordedBy,
        OfferResponseSource hireConfirmationSource,
        String hireConfirmationReference,
        String hireConfirmationNote,
        Instant hireConfirmedAt,
        Long hireConfirmedBy,
        Instant createdAt,
        Instant updatedAt,
        String withdrawalReason,
        Long withdrawnByUserId,
        Instant withdrawnAt
) {
    public static ApplicationOfferResponse from(ApplicationOffer offer) {
        return new ApplicationOfferResponse(
                offer.getId(),
                offer.getApplication().getId(),
                offer.getSalaryAmount(),
                offer.getCurrency(),
                offer.getEmploymentType(),
                offer.getEmploymentStartDate(),
                offer.getExpiresAt(),
                offer.getTerms(),
                offer.getStatus(),
                offer.getSentAt(),
                offer.getResponseAt(),
                offer.getResponseSource(),
                offer.getResponseReference(),
                offer.getResponseNote(),
                offer.getResponseRecordedBy(),
                offer.getHireConfirmationSource(),
                offer.getHireConfirmationReference(),
                offer.getHireConfirmationNote(),
                offer.getHireConfirmedAt(),
                offer.getHireConfirmedBy(),
                offer.getCreatedAt(),
                offer.getUpdatedAt(),
                offer.getWithdrawalReason(),
                offer.getWithdrawnByUserId(),
                offer.getWithdrawnAt());
    }
}
