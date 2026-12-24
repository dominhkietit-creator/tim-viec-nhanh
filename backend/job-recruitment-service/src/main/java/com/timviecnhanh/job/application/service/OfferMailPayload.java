package com.timviecnhanh.job.application.service;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

record OfferMailPayload(
        String recipient,
        String candidateName,
        String companyName,
        String jobTitle,
        BigDecimal salaryAmount,
        String currency,
        String employmentType,
        LocalDate employmentStartDate,
        Instant expiresAt,
        String terms
) {
}
