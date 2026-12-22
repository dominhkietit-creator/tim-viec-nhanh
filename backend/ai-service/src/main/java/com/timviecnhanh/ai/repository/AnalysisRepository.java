package com.timviecnhanh.ai.repository;
import com.timviecnhanh.ai.domain.CvAnalysis;
import org.springframework.data.jpa.repository.*;
import java.util.*;
import org.springframework.data.domain.*;
public interface AnalysisRepository extends JpaRepository<CvAnalysis,Long> {
Optional<CvAnalysis> findByUserIdAndCvIdAndCvVersionAndEngine(Long userId,Long cvId,int cvVersion,String engine);
Optional<CvAnalysis> findByIdAndUserId(Long id,Long userId);
Page<CvAnalysis> findByUserIdOrderByCreatedAtDesc(Long userId,Pageable pageable);
void deleteByUserId(Long userId);
}
