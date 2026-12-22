package com.timviecnhanh.ai.repository;
import com.timviecnhanh.ai.domain.InterviewSession;
import org.springframework.data.jpa.repository.*;
import java.util.*;
import org.springframework.data.domain.*;
import java.time.Instant;
import com.timviecnhanh.ai.api.Contracts.SessionStatus;
public interface SessionRepository extends JpaRepository<InterviewSession,Long> {
Optional<InterviewSession> findByIdAndUserIdAndDeletedFalse(Long id,Long userId);
Page<InterviewSession> findByUserIdAndDeletedFalseOrderByStartedAtDesc(Long userId,Pageable pageable);
List<InterviewSession> findByUserId(Long userId);
long countByUserIdAndStartedAtGreaterThanEqualAndStartedAtLessThan(Long userId,Instant start,Instant end);
long countByUserIdAndStatusAndDeletedFalse(Long userId,SessionStatus status);
}
