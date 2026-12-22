package com.timviecnhanh.ai.domain;
import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;
@Entity @Table(name="cv_job_matches", uniqueConstraints=@UniqueConstraint(columnNames={"user_id","cv_id","cv_version","job_id","job_version","algorithm"})) @Getter @Setter @NoArgsConstructor
public class JobMatch {
@Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
@Column(nullable=false) private Long userId;
@Column(nullable=false) private Long cvId;
@Column(nullable=false) private int cvVersion;
@Column(nullable=false) private Long jobId;
@Column(nullable=false) private int jobVersion;
@Column(nullable=false,length=40) private String algorithm;
@Column(nullable=false,columnDefinition="longtext") private String resultJson;
private Boolean helpful;
@Column(length=500) private String feedbackNote;
@Column(nullable=false) private Instant createdAt;
@PrePersist void insert() { createdAt=Instant.now(); }
}
