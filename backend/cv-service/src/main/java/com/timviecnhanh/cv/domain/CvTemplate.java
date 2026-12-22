package com.timviecnhanh.cv.domain;
import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;

@Entity @Table(name="cv_templates") @Getter @Setter @NoArgsConstructor
public class CvTemplate {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @Column(nullable=false, length=100) private String name;
    @Column(nullable=false, unique=true, length=100) private String slug;
    @Column(nullable=false) private boolean premium;
    @Column(nullable=false) private boolean active;
    @Column(nullable=false, columnDefinition="longtext") private String layoutConfig;
    @Column(nullable=false, updatable=false) private Instant createdAt;
    @PrePersist void insert() { createdAt = Instant.now(); }
}
