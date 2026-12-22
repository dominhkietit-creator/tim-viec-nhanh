package com.timviecnhanh.ai.domain;
import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;
import java.math.BigDecimal;
@Entity @Table(name="ai_usage_logs") @Getter @Setter @NoArgsConstructor
public class AiUsageLog {
@Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
@Column(nullable=false) private Long userId;
@Column(nullable=false,length=40) private String featureType;
@Column(nullable=false,length=160) private String modelName;
@Column(nullable=false) private int promptTokens;
@Column(nullable=false) private int completionTokens;
@Column(nullable=false,precision=20,scale=8) private BigDecimal estimatedCostUsd=BigDecimal.ZERO;
@Column(nullable=false,length=20) private String status;
@Column(length=60) private String errorCode;
@Column(nullable=false) private Instant createdAt;
@PrePersist void insert() { createdAt=Instant.now(); }
}
