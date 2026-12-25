package com.example.authuser.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name="candidate_work_experience")
@Getter @Setter
public class CandidateWorkExperience {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @Column(nullable=false) private Long userId;
    @Column(nullable=false,length=200) private String company;
    @Column(nullable=false,length=150) private String position;
    @Column(length=30) private String employmentType;
    @Column(length=150) private String location;
    private LocalDate startDate;
    private LocalDate endDate;
    @Column(nullable=false) private boolean currentlyWorking;
    @Column(columnDefinition="TEXT") private String description;
    @Column(columnDefinition="TEXT") private String achievements;
    @Column(columnDefinition="TEXT") private String skills;
    @Column(nullable=false) private int displayOrder;
    @Version @Column(nullable=false) private Long version=0L;
    @CreationTimestamp private LocalDateTime createdAt;
    @UpdateTimestamp private LocalDateTime updatedAt;
}
