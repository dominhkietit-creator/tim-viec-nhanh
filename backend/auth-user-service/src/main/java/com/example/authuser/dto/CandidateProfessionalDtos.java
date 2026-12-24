package com.example.authuser.dto;

import jakarta.validation.constraints.*;
import java.time.LocalDate;
import java.util.List;

public final class CandidateProfessionalDtos {
    private CandidateProfessionalDtos() {}

    public record WorkExperienceRequest(
            @NotBlank @Size(max=200) String company,
            @NotBlank @Size(max=150) String position,
            @Size(max=30) String employmentType,
            @Size(max=150) String location,
            LocalDate startDate, LocalDate endDate, Boolean currentlyWorking,
            @Size(max=5000) String description,
            @Size(max=3000) String achievements,
            @Size(max=1000) String skills,
            @Min(0) @Max(10000) Integer displayOrder,
            @Min(0) Long expectedVersion) {}

    public record WorkExperienceResponse(Long id, String company, String position, String employmentType,
            String location, LocalDate startDate, LocalDate endDate, boolean currentlyWorking,
            String description, String achievements, String skills, int displayOrder, long version) {}

    public record EducationRequest(
            @NotBlank @Size(max=200) String institution,
            @Size(max=150) String degree, @Size(max=150) String major,
            LocalDate startDate, LocalDate endDate, @Size(max=20) String gpa,
            @Size(max=5000) String description, @Min(0) @Max(10000) Integer displayOrder,
            @Min(0) Long expectedVersion) {}
    public record EducationResponse(Long id, String institution, String degree, String major,
            LocalDate startDate, LocalDate endDate, String gpa, String description,
            int displayOrder, long version) {}

    public record ProjectRequest(
            @NotBlank @Size(max=200) String projectName, @Size(max=150) String role,
            @Size(max=5000) String description, @Size(max=1000) String technologies,
            @Size(max=500) String projectUrl, @Size(max=500) String repositoryUrl,
            LocalDate startDate, LocalDate endDate, @Size(max=3000) String achievements,
            @Min(0) @Max(10000) Integer displayOrder, @Min(0) Long expectedVersion) {}
    public record ProjectResponse(Long id, String projectName, String role, String description,
            String technologies, String projectUrl, String repositoryUrl,
            LocalDate startDate, LocalDate endDate, String achievements,
            int displayOrder, long version) {}

    public record CertificationRequest(
            @NotBlank @Size(max=200) String certificateName, @Size(max=200) String organization,
            LocalDate issueDate, LocalDate expirationDate, @Size(max=200) String credentialId,
            @Size(max=500) String credentialUrl, @Min(0) @Max(10000) Integer displayOrder,
            @Min(0) Long expectedVersion) {}
    public record CertificationResponse(Long id, String certificateName, String organization,
            LocalDate issueDate, LocalDate expirationDate, String credentialId,
            String credentialUrl, int displayOrder, long version) {}

    public record LanguageRequest(
            @NotBlank @Size(max=100) String language, @Size(max=30) String proficiency,
            @Size(max=200) String certificate, @Min(0) @Max(10000) Integer displayOrder,
            @Min(0) Long expectedVersion) {}
    public record LanguageResponse(Long id, String language, String proficiency,
            String certificate, int displayOrder, long version) {}

    public record ProfileV2Response(
            List<WorkExperienceResponse> workExperience,
            List<EducationResponse> education,
            List<ProjectResponse> projects,
            List<CertificationResponse> certifications,
            List<LanguageResponse> languages) {}

    public record CompletionResponse(int percentage, List<String> completedSections,
                                     List<String> missingSections, List<String> suggestedActions) {}
}
