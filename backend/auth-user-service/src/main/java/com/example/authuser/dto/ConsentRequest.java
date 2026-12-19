package com.example.authuser.dto;

/** PATCH: null = khong thay doi */
public record ConsentRequest(Boolean consentCvAnalysis, Boolean consentRecruiterDiscovery) {
}
