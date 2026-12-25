package com.timviecnhanh.job.application.dto.request;

import com.timviecnhanh.job.application.enums.OfferResponseSource;
import com.timviecnhanh.job.application.enums.OfferStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record RecordOfferResponseRequest(
        @NotNull OfferStatus response,
        @NotNull OfferResponseSource source,
        @Size(max = 255) String evidenceReference,
        @NotBlank @Size(max = 2000) String confirmationNote
) {
}
