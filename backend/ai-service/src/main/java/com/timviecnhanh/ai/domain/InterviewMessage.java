package com.timviecnhanh.ai.domain;
import jakarta.persistence.*;
import lombok.*;
@Entity @Table(name="interview_messages", uniqueConstraints=@UniqueConstraint(columnNames={"session_id","turn_order"})) @Getter @Setter @NoArgsConstructor
public class InterviewMessage {
@Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
@Column(nullable=false) private Long sessionId;
@Column(nullable=false) private int turnOrder;
@Column(nullable=false,length=30) private String category;
@Column(nullable=false,length=2000) private String question;
@Column(columnDefinition="longtext") private String answer;
private Double score;
@Column(columnDefinition="longtext") private String feedbackJson;
}
