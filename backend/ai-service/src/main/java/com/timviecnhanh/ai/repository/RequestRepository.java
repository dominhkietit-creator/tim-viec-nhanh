package com.timviecnhanh.ai.repository;
import com.timviecnhanh.ai.domain.AiRequest;
import org.springframework.data.jpa.repository.*;
import java.util.*;
public interface RequestRepository extends JpaRepository<AiRequest,Long> {
Optional<AiRequest> findByUserIdAndRequestKey(Long userId,String requestKey);
void deleteByUserId(Long userId);
}
