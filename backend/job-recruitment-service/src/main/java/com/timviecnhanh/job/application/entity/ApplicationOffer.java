package com.timviecnhanh.job.application.entity;

import com.timviecnhanh.job.application.enums.OfferResponseSource;
import com.timviecnhanh.job.application.enums.OfferStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "application_offers")
@Getter
@Setter
@NoArgsConstructor
public class ApplicationOffer {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(columnDefinition = "BIGINT UNSIGNED")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "application_id", nullable = false)
    private Application application;

    @Column(name = "created_by_user_id", nullable = false, columnDefinition = "BIGINT UNSIGNED")
    private Long createdByUserId;

    @Column(name = "salary_amount", precision = 15, scale = 2)
    private BigDecimal salaryAmount;

    @Column(name = "currency", nullable = false, length = 3, columnDefinition = "CHAR(3)")
    private String currency;

    @Column(name = "employment_type", length = 40)
    private String employmentType;

    @Column(name = "employment_start_date")
    private LocalDate employmentStartDate;

    @Column(name = "expires_at", columnDefinition = "TIMESTAMP(6)")
    private Instant expiresAt;

    @Column(name = "terms", columnDefinition = "TEXT")
    private String terms;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false,
            columnDefinition = "ENUM('DRAFT','SENDING','SENT','ACCEPTED','DECLINED','FAILED','EXPIRED','WITHDRAWN')")
    private OfferStatus status;

    @Column(name = "sent_at", columnDefinition = "TIMESTAMP(6)")
    private Instant sentAt;

    @Column(name = "response_at", columnDefinition = "TIMESTAMP(6)")
    private Instant responseAt;

    @Enumerated(EnumType.STRING)
    @Column(name = "response_source",
            columnDefinition = "ENUM('EMAIL','PHONE','IN_PERSON','OTHER')")
    private OfferResponseSource responseSource;

    @Column(name = "response_reference", length = 255)
    private String responseReference;

    @Column(name = "response_note", columnDefinition = "TEXT")
    private String responseNote;

    @Column(name = "response_recorded_by", columnDefinition = "BIGINT UNSIGNED")
    private Long responseRecordedBy;

    @Column(name = "hire_confirmation_source",
            columnDefinition = "ENUM('EMAIL','PHONE','IN_PERSON','OTHER')")
    @Enumerated(EnumType.STRING)
    private OfferResponseSource hireConfirmationSource;

    @Column(name = "hire_confirmation_reference", length = 255)
    private String hireConfirmationReference;

    @Column(name = "hire_confirmation_note", columnDefinition = "TEXT")
    private String hireConfirmationNote;

    @Column(name = "hire_confirmed_at", columnDefinition = "TIMESTAMP(6)")
    private Instant hireConfirmedAt;

    @Column(name = "hire_confirmed_by", columnDefinition = "BIGINT UNSIGNED")
    private Long hireConfirmedBy;

    @Column(name = "withdrawal_reason", length = 2000)
    private String withdrawalReason;

    @Column(name = "withdrawn_by_user_id", columnDefinition = "BIGINT UNSIGNED")
    private Long withdrawnByUserId;

    @Column(name = "withdrawn_at", columnDefinition = "TIMESTAMP(6)")
    private Instant withdrawnAt;

    @Column(name = "created_at", nullable = false, updatable = false, columnDefinition = "TIMESTAMP(6)")
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false, columnDefinition = "TIMESTAMP(6)")
    private Instant updatedAt;

    @PrePersist
    void prePersist() {
        Instant now = Instant.now();
        if (createdAt == null) createdAt = now;
        updatedAt = now;
        if (status == null) status = OfferStatus.DRAFT;
        if (currency == null) currency = "VND";
    }

    @PreUpdate
    void preUpdate() {
        updatedAt = Instant.now();
    }
}
