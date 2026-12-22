package com.timviecnhanh.ai.repository;
import com.timviecnhanh.ai.domain.AiUsageLog;
import org.springframework.data.jpa.repository.*;
import java.util.*;
import org.springframework.data.repository.query.Param;
import org.springframework.data.domain.*;
import java.time.Instant;
public interface UsageRepository extends JpaRepository<AiUsageLog,Long> {
long countByUserIdAndFeatureTypeNotAndCreatedAtGreaterThanEqual(Long userId,String featureType,Instant start);
long countByUserIdAndFeatureTypeAndStatusAndCreatedAtGreaterThanEqualAndCreatedAtLessThan(
    Long userId,String featureType,String status,Instant start,Instant end);
Page<AiUsageLog> findByUserIdOrderByCreatedAtDesc(Long userId,Pageable pageable);
Page<AiUsageLog> findByCreatedAtGreaterThanEqualOrderByCreatedAtDesc(Instant start,Pageable pageable);
@Query("select count(l),coalesce(sum(l.promptTokens),0),coalesce(sum(l.completionTokens),0),coalesce(sum(l.estimatedCostUsd),0) from AiUsageLog l where l.createdAt>=:start")
List<Object[]> totals(@Param("start") Instant start);
}
