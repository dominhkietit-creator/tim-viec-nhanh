package com.timviecnhanh.job.notification.repository;

import com.timviecnhanh.job.notification.entity.InAppNotification;
import com.timviecnhanh.job.notification.enums.NotificationType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Optional;

public interface InAppNotificationRepository extends JpaRepository<InAppNotification,Long> {
    boolean existsByRecipientUserIdAndEventKey(Long recipientUserId,String eventKey);
    Optional<InAppNotification> findByIdAndRecipientUserId(Long id,Long recipientUserId);

    @Query("""
            select n from InAppNotification n
            where n.recipientUserId=:recipientUserId
              and (:read is null or (:read=true and n.readAt is not null)
                   or (:read=false and n.readAt is null))
              and (:type is null or n.type=:type)
            """)
    Page<InAppNotification> findForRecipient(
            @Param("recipientUserId") Long recipientUserId,
            @Param("read") Boolean read,
            @Param("type") NotificationType type,
            Pageable pageable);

    long countByRecipientUserIdAndReadAtIsNull(Long recipientUserId);

    @Modifying
    @Query("update InAppNotification n set n.readAt=:now where n.recipientUserId=:recipientUserId and n.readAt is null")
    int markAllRead(@Param("recipientUserId") Long recipientUserId,@Param("now") Instant now);
}
