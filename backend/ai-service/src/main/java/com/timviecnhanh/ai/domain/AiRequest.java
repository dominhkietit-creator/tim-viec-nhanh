package com.timviecnhanh.ai.domain;
import jakarta.persistence.*;
import lombok.*;
@Entity @Table(name="ai_requests", uniqueConstraints=@UniqueConstraint(columnNames={"user_id","request_key"})) @Getter @Setter @NoArgsConstructor
public class AiRequest {
@Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
@Column(nullable=false) private Long userId;
@Column(nullable=false,length=80) private String requestKey;
@Column(nullable=false,length=30) private String operation;
@Column(nullable=false,length=64) private String fingerprint;
@Column(nullable=false) private Long resourceId;
}
