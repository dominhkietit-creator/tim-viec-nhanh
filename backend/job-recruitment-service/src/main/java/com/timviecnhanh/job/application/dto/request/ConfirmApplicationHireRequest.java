package com.timviecnhanh.job.application.dto.request;

import com.timviecnhanh.job.application.enums.OfferResponseSource;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record ConfirmApplicationHireRequest(
        @NotNull LocalDate employmentStartDate,
        @NotNull OfferResponseSource confirmationSource,
        @Size(max = 255) String evidenceReference,
        @NotBlank @Size(max = 2000) String confirmationNote
) {
}
