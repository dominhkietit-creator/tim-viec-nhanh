package com.timviecnhanh.job.company.dto.response;

import java.util.List;

public record CompanyCompletenessResponse(
        int completionPercent,
        List<String> completedFields,
        List<String> missingFields,
        List<String> requiredMissingFields,
        List<String> suggestedActions
) {
}
