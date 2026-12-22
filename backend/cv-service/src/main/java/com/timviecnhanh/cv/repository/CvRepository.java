package com.timviecnhanh.cv.repository;
import com.timviecnhanh.cv.domain.Cv;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.domain.*;
import java.util.*;
public interface CvRepository extends JpaRepository<Cv, Long> {
Page<Cv> findByCandidateIdOrderByUpdatedAtDesc(Long candidateId, Pageable pageable);
boolean existsByIdAndCandidateId(Long id, Long candidateId);
Optional<Cv> findByIdAndCandidateId(Long id, Long candidateId);
}
