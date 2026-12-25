package com.example.authuser.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name="candidate_languages")
@Getter @Setter
public class CandidateLanguage {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @Column(nullable=false) private Long userId;
    @Column(nullable=false,length=100) private String language;
    @Column(length=30) private String proficiency;
    @Column(length=200) private String certificate;
    @Column(nullable=false) private int displayOrder;
    @Version @Column(nullable=false) private Long version=0L;
    @CreationTimestamp private LocalDateTime createdAt;
    @UpdateTimestamp private LocalDateTime updatedAt;
}
