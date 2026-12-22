package com.timviecnhanh.ai.domain;
import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;
@Entity @Table(name="cv_analyses", uniqueConstraints=@UniqueConstraint(columnNames={"user_id","cv_id","cv_version","engine"})) @Getter @Setter @NoArgsConstructor
public class CvAnalysis {
@Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
@Column(nullable=false) private Long userId;
@Column(nullable=false) private Long cvId;
@Column(nullable=false) private int cvVersion;
@Column(nullable=false,length=160) private String engine;
@Column(nullable=false,columnDefinition="longtext") private String resultJson;
@Column(nullable=false) private Instant createdAt;
@PrePersist void insert() { createdAt=Instant.now(); }
}
