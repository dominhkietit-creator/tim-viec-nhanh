package com.timviecnhanh.cv.repository;
import com.timviecnhanh.cv.domain.CvOwner;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import java.util.*;
public interface OwnerRepository extends JpaRepository<CvOwner, Long> {
@Modifying
@Query(value="insert ignore into cv_owners(candidate_id) values (:id)", nativeQuery=true)
void ensureOwner(@Param("id") Long id);
@Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
@Query("select o from CvOwner o where o.candidateId = :id")
Optional<CvOwner> lockOwner(@Param("id") Long id);

    @Query("""
            select o from CvOwner o
            where o.candidateId in :ids and exists (
                select c.id from Cv c
                where c.id = o.primaryCvId and c.candidateId = o.candidateId
            )
            """)
    List<CvOwner> findPrimaryOwners(@Param("ids") Collection<Long> ids);
}
