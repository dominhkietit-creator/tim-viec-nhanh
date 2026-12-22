package com.timviecnhanh.ai.domain;
import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;
import com.timviecnhanh.ai.api.Contracts.*;
@Entity @Table(name="interview_sessions") @Getter @Setter @NoArgsConstructor
public class InterviewSession {
@Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
@Column(nullable=false) private Long userId;
@Column(nullable=false) private Long cvId;
@Column(nullable=false) private int cvVersion;
@Column(nullable=false) private Long jobId;
@Column(nullable=false) private int jobVersion;
@Column(nullable=false,length=255) private String targetRole;
@Enumerated(EnumType.STRING) @Column(nullable=false,length=20) private InterviewType interviewType;
@Enumerated(EnumType.STRING) @Column(nullable=false,length=20) private Difficulty difficulty;
@Enumerated(EnumType.STRING) @Column(nullable=false,length=20) private SessionStatus status=SessionStatus.IN_PROGRESS;
@Column(nullable=false,length=160) private String engine;
@Column(nullable=false,columnDefinition="longtext") private String questionBankJson;
private Double overallScore;
@Column(length=1000) private String summaryFeedback;
@Column(nullable=false) private boolean deleted;
@Column(nullable=false) private Instant startedAt;
private Instant completedAt;
@PrePersist void insert() { startedAt=Instant.now(); }
}
