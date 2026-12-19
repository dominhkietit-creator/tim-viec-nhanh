package com.example.authuser.dto;

import com.example.authuser.enums.EducationLevel;
import com.example.authuser.enums.WorkType;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

/** PUT: thay thế toàn bộ thông tin hồ sơ (không gồm 2 cờ consent – dùng PATCH /consents). */
public record UpdateCandidateProfileRequest(
        @Size(max = 150) String university,
        @Size(max = 120) String major,
        EducationLevel educationLevel,
        @Min(1990) @Max(2100) Integer graduationYear,
        @Size(max = 150) String desiredPosition,
        @Size(max = 100) String desiredLocation,
        WorkType desiredWorkType,
        @PositiveOrZero Integer expectedSalaryMin,
        @PositiveOrZero Integer expectedSalaryMax,
        @Size(max = 5000, message = "Giới thiệu bản thân tối đa 5000 ký tự") String bio) {
}
