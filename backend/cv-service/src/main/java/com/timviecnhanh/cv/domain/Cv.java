package com.timviecnhanh.cv.domain;

import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;

@Entity @Table(name="cvs") @Getter @Setter @NoArgsConstructor
public class Cv {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @Column(nullable=false, updatable=false) private Long candidateId;
    private Long templateId;
    @Column(nullable=false, length=200) private String title;
    @Column(nullable=false, length=20) private String sourceType = "BUILDER";
    @Column(nullable=false, columnDefinition="longtext") private String structuredContent;
    @Lob @Column(columnDefinition="longblob") private byte[] pdf;
    @Column(nullable=false) private int version = 1;
    @Column(nullable=false) private int totalExperienceMonths;
    @Column(nullable=false) private int projectCount;
    @Column(nullable=false, updatable=false) private Instant createdAt;
    @Column(nullable=false) private Instant updatedAt;
    @PrePersist void insert() { createdAt = updatedAt = Instant.now(); }
    @PreUpdate void update() { updatedAt = Instant.now(); }
}
