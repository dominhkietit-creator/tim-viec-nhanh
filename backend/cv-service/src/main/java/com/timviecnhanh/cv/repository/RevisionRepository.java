package com.timviecnhanh.cv.repository;
import com.timviecnhanh.cv.domain.CvRevision;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.domain.*;
import java.util.*;
public interface RevisionRepository extends JpaRepository<CvRevision, Long> {
Page<CvRevision> findByCvIdOrderByVersionDesc(Long cvId, Pageable pageable);
Optional<CvRevision> findByCvIdAndVersion(Long cvId, int version);
boolean existsByCvIdAndSnapshotContaining(Long cvId, String reference);
void deleteByCvId(Long cvId);
}
