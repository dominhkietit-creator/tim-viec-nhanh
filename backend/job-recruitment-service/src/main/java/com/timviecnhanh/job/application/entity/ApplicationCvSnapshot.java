package com.timviecnhanh.job.application.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

@Entity
@Table(name = "application_cv_snapshots")
@Getter
@Setter
@NoArgsConstructor
public class ApplicationCvSnapshot {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(columnDefinition = "BIGINT UNSIGNED")
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "application_id", nullable = false, unique = true)
    private Application application;

    @Column(name = "cv_id", nullable = false)
    private Long cvId;

    @Column(name = "cv_version", nullable = false)
    private Integer cvVersion;

    @Column(name = "cv_title", nullable = false, length = 200)
    private String cvTitle;

    @Column(name = "source_type", nullable = false, length = 20)
    private String sourceType;

    @Column(name = "template_id")
    private Long templateId;

    @Column(name = "template_version", nullable = false, length = 40)
    private String templateVersion;

    @Column(name = "structured_content", nullable = false, columnDefinition = "LONGTEXT")
    private String structuredContent;

    @Column(name = "skills_json", nullable = false, columnDefinition = "JSON")
    private String skillsJson;

    @Column(name = "presentation_json", nullable = false, columnDefinition = "JSON")
    private String presentationJson;

    @Lob
    @Column(name = "pdf", columnDefinition = "LONGBLOB")
    private byte[] pdf;

    @Column(name = "pdf_sha256", length = 64, columnDefinition = "VARCHAR(64)")
    private String pdfSha256;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void prePersist() {
        if (createdAt == null) createdAt = Instant.now();
    }
}
