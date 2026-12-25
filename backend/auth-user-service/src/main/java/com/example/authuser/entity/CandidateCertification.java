package com.example.authuser.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name="candidate_certifications")
@Getter @Setter
public class CandidateCertification {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @Column(nullable=false) private Long userId;
    @Column(nullable=false,length=200) private String certificateName;
    @Column(length=200) private String organization;
    private LocalDate issueDate;
    private LocalDate expirationDate;
    @Column(length=200) private String credentialId;
    @Column(length=500) private String credentialUrl;
    @Column(nullable=false) private int displayOrder;
    @Version @Column(nullable=false) private Long version=0L;
    @CreationTimestamp private LocalDateTime createdAt;
    @UpdateTimestamp private LocalDateTime updatedAt;
}
