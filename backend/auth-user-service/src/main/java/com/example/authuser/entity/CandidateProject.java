package com.example.authuser.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name="candidate_projects")
@Getter @Setter
public class CandidateProject {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @Column(nullable=false) private Long userId;
    @Column(nullable=false,length=200) private String projectName;
    @Column(length=150) private String role;
    @Column(columnDefinition="TEXT") private String description;
    @Column(columnDefinition="TEXT") private String technologies;
    @Column(length=500) private String projectUrl;
    @Column(length=500) private String repositoryUrl;
    private LocalDate startDate;
    private LocalDate endDate;
    @Column(columnDefinition="TEXT") private String achievements;
    @Column(nullable=false) private int displayOrder;
    @Version @Column(nullable=false) private Long version=0L;
    @CreationTimestamp private LocalDateTime createdAt;
    @UpdateTimestamp private LocalDateTime updatedAt;
}
