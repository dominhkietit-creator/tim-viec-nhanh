package com.example.authuser.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name="candidate_education")
@Getter @Setter
public class CandidateEducation {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @Column(nullable=false) private Long userId;
    @Column(nullable=false,length=200) private String institution;
    @Column(length=150) private String degree;
    @Column(length=150) private String major;
    private LocalDate startDate;
    private LocalDate endDate;
    @Column(length=20) private String gpa;
    @Column(columnDefinition="TEXT") private String description;
    @Column(nullable=false) private int displayOrder;
    @Version @Column(nullable=false) private Long version=0L;
    @CreationTimestamp private LocalDateTime createdAt;
    @UpdateTimestamp private LocalDateTime updatedAt;
}
