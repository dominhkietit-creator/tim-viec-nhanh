package com.timviecnhanh.job.application.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record WithdrawApplicationOfferRequest(
        @NotBlank @Size(max = 2000) String reason
) {
}
