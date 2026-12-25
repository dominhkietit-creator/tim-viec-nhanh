package com.example.authuser.entity;

import com.example.authuser.enums.EducationLevel;
import com.example.authuser.enums.WorkType;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "candidate_profiles")
@Getter
@Setter
@NoArgsConstructor
public class CandidateProfile {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false, unique = true)
    private User user;

    @Column(length = 150)
    private String university;

    @Column(length = 120)
    private String major;

    @Enumerated(EnumType.STRING)
    private EducationLevel educationLevel = EducationLevel.COLLEGE;

    private Integer graduationYear;

    @Column(length = 150)
    private String desiredPosition;

    @Column(length = 100)
    private String desiredLocation;

    @Enumerated(EnumType.STRING)
    private WorkType desiredWorkType = WorkType.INTERNSHIP;

    private Integer expectedSalaryMin;
    private Integer expectedSalaryMax;

    @Column(columnDefinition = "TEXT")
    private String bio;

    @Column(columnDefinition = "TEXT")
    private String skills;

    // 2 co quyen rieng tu TACH BIET, mac dinh FALSE
    @Column(nullable = false)
    private boolean consentCvAnalysis = false;

    @Column(nullable = false)
    private boolean consentRecruiterDiscovery = false;

    private LocalDateTime consentUpdatedAt;

    @Column(length=500) private String githubUrl;
    @Column(length=500) private String linkedinUrl;
    @Column(length=500) private String portfolioUrl;
    @Column(length=500) private String personalWebsite;
    @Column(length=150) private String careerIndustry;
    @Column(length=30) private String careerAvailability;
    @Column(nullable=false) private boolean openToWork = false;

    @Version
    @Column(nullable=false)
    private Long version = 0L;

    @CreationTimestamp
    private LocalDateTime createdAt;

    @UpdateTimestamp
    private LocalDateTime updatedAt;
}
