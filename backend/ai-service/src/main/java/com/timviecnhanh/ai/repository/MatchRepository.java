package com.timviecnhanh.ai.repository;
import com.timviecnhanh.ai.domain.JobMatch;
import org.springframework.data.jpa.repository.*;
import java.util.*;
public interface MatchRepository extends JpaRepository<JobMatch,Long> {
List<JobMatch> findByUserIdAndCvIdAndCvVersionAndAlgorithmAndJobIdIn(
        Long userId, Long cvId, int cvVersion, String algorithm, Collection<Long> jobIds);
Optional<JobMatch> findByUserIdAndCvIdAndCvVersionAndJobIdAndJobVersionAndAlgorithm(Long userId,Long cvId,int cvVersion,Long jobId,int jobVersion,String algorithm);
Optional<JobMatch> findByIdAndUserId(Long id,Long userId);
void deleteByUserId(Long userId);
}
