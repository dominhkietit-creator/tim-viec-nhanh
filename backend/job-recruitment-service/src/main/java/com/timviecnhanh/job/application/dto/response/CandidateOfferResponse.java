package com.timviecnhanh.job.application.dto.response;

import com.timviecnhanh.job.application.entity.ApplicationOffer;
import com.timviecnhanh.job.application.enums.OfferStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record CandidateOfferResponse(
        Long offerId,
        Long applicationId,
        Long jobId,
        String jobTitle,
        Long companyId,
        String companyName,
        String positionTitle,
        BigDecimal salary,
        String currency,
        String employmentType,
        LocalDate employmentStartDate,
        String terms,
        Instant responseDeadline,
        Instant sentAt,
        Instant respondedAt,
        OfferStatus publicOfferStatus,
        Instant updatedAt
) {
    public static CandidateOfferResponse from(ApplicationOffer offer) {
        var application=offer.getApplication();
        var job=application.getJob();
        OfferStatus publicStatus=offer.getStatus();
        if(publicStatus==OfferStatus.SENT && offer.getExpiresAt()!=null
                && !offer.getExpiresAt().isAfter(java.time.Instant.now()))
            publicStatus=OfferStatus.EXPIRED;
        return new CandidateOfferResponse(
                offer.getId(),application.getId(),job.getId(),job.getTitle(),
                job.getCompany()==null?null:job.getCompany().getId(),
                job.getCompany()==null?null:job.getCompany().getName(),
                job.getTitle(),offer.getSalaryAmount(),offer.getCurrency(),
                offer.getEmploymentType(),offer.getEmploymentStartDate(),offer.getTerms(),
                offer.getExpiresAt(),offer.getSentAt(),offer.getResponseAt(),
                publicStatus,offer.getUpdatedAt());
    }
}
