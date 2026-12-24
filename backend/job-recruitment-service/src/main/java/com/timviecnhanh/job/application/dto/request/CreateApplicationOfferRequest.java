package com.timviecnhanh.job.application.dto.request;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record CreateApplicationOfferRequest(
        @DecimalMin(value = "0.01") BigDecimal salaryAmount,
        @Pattern(regexp = "[A-Z]{3}") String currency,
        @Size(max = 40) String employmentType,
        LocalDate employmentStartDate,
        Instant expiresAt,
        @Size(max = 10000) String terms
) {
}
