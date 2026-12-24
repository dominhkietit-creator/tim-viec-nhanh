package com.example.authuser.dto;

import jakarta.validation.constraints.Min;

/** PATCH: null = khong thay doi */
public record ConsentRequest(Boolean consentCvAnalysis, Boolean consentRecruiterDiscovery,
                             @Min(0) Long expectedVersion) {
}
