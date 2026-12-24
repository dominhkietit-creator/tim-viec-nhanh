package com.timviecnhanh.job.application.repository;

import com.timviecnhanh.job.application.entity.ApplicationCvSnapshot;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface ApplicationCvSnapshotRepository extends JpaRepository<ApplicationCvSnapshot, Long> {
    interface MetadataProjection {
        Long getApplicationId();
        String getCvTitle();
        Integer getCvVersion();
        java.time.Instant getCreatedAt();
        String getStructuredContent();
    }

    Optional<ApplicationCvSnapshot> findByApplicationId(Long applicationId);
    List<ApplicationCvSnapshot> findByApplicationIdIn(Collection<Long> applicationIds);

    @Query("""
            select s.application.id as applicationId,
                   s.cvTitle as cvTitle,
                   s.cvVersion as cvVersion,
                   s.createdAt as createdAt,
                   s.structuredContent as structuredContent
            from ApplicationCvSnapshot s
            where s.application.id in :applicationIds
            """)
    List<MetadataProjection> findMetadataByApplicationIdIn(
            @Param("applicationIds") Collection<Long> applicationIds);
}
