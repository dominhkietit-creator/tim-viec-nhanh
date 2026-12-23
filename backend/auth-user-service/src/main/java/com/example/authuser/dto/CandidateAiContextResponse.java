package com.example.authuser.dto;

import com.example.authuser.enums.EducationLevel;
import com.example.authuser.enums.WorkType;

public record CandidateAiContextResponse(
        EducationLevel educationLevel,
        String desiredPosition,
        String desiredLocation,
        WorkType desiredWorkType) {
}
