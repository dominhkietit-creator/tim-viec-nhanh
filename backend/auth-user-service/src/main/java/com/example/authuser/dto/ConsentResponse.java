package com.example.authuser.dto;

import java.time.LocalDateTime;

public record ConsentResponse(boolean consentCvAnalysis,
                              boolean consentRecruiterDiscovery,
                              LocalDateTime consentUpdatedAt,
                              long version) {
}
