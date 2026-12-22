package com.timviecnhanh.ai.domain;
import jakarta.persistence.*;
import lombok.*;
@Entity @Table(name="ai_accounts") @Getter @Setter @NoArgsConstructor
public class AiAccount {
@Id private Long userId;
}
