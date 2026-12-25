package com.timviecnhanh.job.company.entity;

import com.timviecnhanh.job.company.enums.VerificationStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

/**
 * Entity ánh xạ bảng {@code companies} — thông tin doanh nghiệp và trạng thái xác minh pháp nhân.
 */
@Entity
@Table(name = "companies")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Company {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", columnDefinition = "BIGINT UNSIGNED")
    private Long id;

    @Column(name = "owner_user_id", nullable = false, columnDefinition = "BIGINT UNSIGNED")
    private Long ownerUserId;

    @Column(name = "name", nullable = false, length = 200)
    private String name;

    @Column(name = "tax_code", unique = true, length = 30)
    private String taxCode;

    @Column(name = "website", length = 255)
    private String website;

    @Column(name = "logo_url", length = 500)
    private String logoUrl;

    @Column(name = "cover_image_url", length = 500)
    private String coverImageUrl;

    @Column(name = "industry", length = 100)
    private String industry;

    @Column(name = "company_size", length = 50)
    private String companySize;

    @Column(name = "address", length = 255)
    private String address;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Column(name = "culture_description", columnDefinition = "TEXT")
    private String cultureDescription;

    @Column(name = "benefits_description", columnDefinition = "TEXT")
    private String benefitsDescription;

    @Column(name = "representative_name", length = 200)
    private String representativeName;

    @Column(name = "representative_title", length = 150)
    private String representativeTitle;

    @Column(name = "recruitment_contact_name", length = 200)
    private String recruitmentContactName;

    @Column(name = "recruitment_contact_email", length = 254)
    private String recruitmentContactEmail;

    @Column(name = "recruitment_contact_phone", length = 30)
    private String recruitmentContactPhone;

    @Column(name = "verification_rejection_reason", length = 1000)
    private String verificationRejectionReason;

    @Enumerated(EnumType.STRING)
    @Column(name = "verification_status", nullable = false,
            columnDefinition = "ENUM('UNVERIFIED', 'PENDING', 'VERIFIED', 'REJECTED')")
    private VerificationStatus verificationStatus;

    @Column(name = "verified_at")
    private Instant verifiedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    void prePersist() {
        Instant now = Instant.now();
        if (this.createdAt == null) {
            this.createdAt = now;
        }
        this.updatedAt = now;
        if (this.verificationStatus == null) {
            this.verificationStatus = VerificationStatus.UNVERIFIED;
        }
    }

    @PreUpdate
    void preUpdate() {
        this.updatedAt = Instant.now();
    }

    public boolean isVerified() {
        return this.verificationStatus == VerificationStatus.VERIFIED;
    }
}
