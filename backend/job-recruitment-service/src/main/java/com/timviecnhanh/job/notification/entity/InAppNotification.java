package com.timviecnhanh.job.notification.entity;

import com.timviecnhanh.job.notification.enums.NotificationType;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name="notifications")
@Getter @Setter @Builder
@NoArgsConstructor @AllArgsConstructor
public class InAppNotification {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY)
    private Long id;

    @Column(name="recipient_user_id",nullable=false,columnDefinition="BIGINT UNSIGNED")
    private Long recipientUserId;

    @Enumerated(EnumType.STRING)
    @Column(nullable=false,length=64)
    private NotificationType type;

    @Column(nullable=false,length=200)
    private String title;

    @Column(nullable=false,length=500)
    private String message;

    @Column(name="resource_type",length=32)
    private String resourceType;

    @Column(name="resource_id",columnDefinition="BIGINT UNSIGNED")
    private Long resourceId;

    @Column(name="event_key",length=160)
    private String eventKey;

    @Column(name="created_at",nullable=false,updatable=false,columnDefinition="TIMESTAMP(6)")
    private Instant createdAt;

    @Column(name="read_at",columnDefinition="TIMESTAMP(6)")
    private Instant readAt;

    @PrePersist
    void prePersist() {
        if(createdAt==null) createdAt=Instant.now();
    }
}
