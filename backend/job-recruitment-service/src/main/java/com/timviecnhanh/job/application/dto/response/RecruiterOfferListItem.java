package com.timviecnhanh.job.application.dto.response;

import com.timviecnhanh.job.application.entity.ApplicationOffer;
import com.timviecnhanh.job.application.enums.OfferStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record RecruiterOfferListItem(
        Long id,
        Long applicationId,
        Long candidateId,
        String candidateName,
        Long jobId,
        String jobTitle,
        String positionTitle,
        BigDecimal salaryAmount,
        String currency,
        String employmentType,
        LocalDate employmentStartDate,
        LocalDate proposedStartDate,
        String letterContent,
        String offerLetter,
        Instant expiresAt,
        OfferStatus status,
        Instant sentAt,
        Instant responseAt,
        Instant hireConfirmedAt,
        Instant createdAt,
        Instant updatedAt
) {
    public static RecruiterOfferListItem from(ApplicationOffer offer) {
    return from(offer,null);
}
public static RecruiterOfferListItem from(ApplicationOffer offer,String candidateName) {
        return new RecruiterOfferListItem(
                offer.getId(),
                offer.getApplication().getId(),
                offer.getApplication().getCandidateId(),
            candidateName,
                offer.getApplication().getJob().getId(),
                offer.getApplication().getJob().getTitle(),
            offer.getApplication().getJob().getTitle(),
                offer.getSalaryAmount(),
                offer.getCurrency(),
                offer.getEmploymentType(),
                offer.getEmploymentStartDate(),
            offer.getEmploymentStartDate(),
            offer.getTerms(),
            offer.getTerms(),
                offer.getExpiresAt(),
                offer.getStatus(),
                offer.getSentAt(),
                offer.getResponseAt(),
                offer.getHireConfirmedAt(),
                offer.getCreatedAt(),
                offer.getUpdatedAt());
    }
}
