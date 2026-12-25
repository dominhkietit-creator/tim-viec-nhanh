package com.example.authuser.dto;

import com.example.authuser.entity.CandidateProfile;
import com.example.authuser.enums.EducationLevel;
import com.example.authuser.enums.WorkType;

import java.time.LocalDateTime;

public record CandidateProfileResponse(
        Long candidateId, Long userId,
        String university, String major, EducationLevel educationLevel, Integer graduationYear,
        String desiredPosition, String desiredLocation, WorkType desiredWorkType,
        Integer expectedSalaryMin, Integer expectedSalaryMax, String bio,
        String skills,
        boolean consentCvAnalysis, boolean consentRecruiterDiscovery, LocalDateTime consentUpdatedAt,
        String githubUrl, String linkedinUrl, String portfolioUrl, String personalWebsite,
        String careerIndustry, String careerAvailability, boolean openToWork,
        long version) {

    public static CandidateProfileResponse from(CandidateProfile p, Long userId) {
        return new CandidateProfileResponse(p.getId(), userId,
                p.getUniversity(), p.getMajor(), p.getEducationLevel(), p.getGraduationYear(),
                p.getDesiredPosition(), p.getDesiredLocation(), p.getDesiredWorkType(),
                p.getExpectedSalaryMin(), p.getExpectedSalaryMax(), p.getBio(),
                p.getSkills(),
                p.isConsentCvAnalysis(), p.isConsentRecruiterDiscovery(), p.getConsentUpdatedAt(),
                p.getGithubUrl(), p.getLinkedinUrl(), p.getPortfolioUrl(), p.getPersonalWebsite(),
                p.getCareerIndustry(), p.getCareerAvailability(), p.isOpenToWork(),
                p.getVersion());
    }
}
