package com.timviecnhanh.ai.repository;
import com.timviecnhanh.ai.domain.InterviewMessage;
import org.springframework.data.jpa.repository.*;
import java.util.*;
public interface MessageRepository extends JpaRepository<InterviewMessage,Long> {
List<InterviewMessage> findBySessionIdOrderByTurnOrder(Long sessionId);
Optional<InterviewMessage> findBySessionIdAndTurnOrder(Long sessionId,int turnOrder);
void deleteBySessionId(Long sessionId);
}
