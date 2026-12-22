package com.timviecnhanh.job.application.repository;

import com.timviecnhanh.job.application.entity.Application;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;

/**
 * Repository truy vấn bảng đơn ứng tuyển {@code applications}.
 */
public interface ApplicationRepository extends JpaRepository<Application, Long> {

    boolean existsByJobIdAndCandidateId(Long jobId, Long candidateId);

    // Serialize competing status transitions without locking the joined job and company.
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Application> findForUpdateById(Long id);

    @EntityGraph(attributePaths = {"job", "job.company"})
    Page<Application> findAllByCandidateIdOrderByAppliedAtDesc(Long candidateId, Pageable pageable);

    @EntityGraph(attributePaths = {"job", "job.company"})
    Page<Application> findAllByJobIdOrderByAppliedAtDesc(Long jobId, Pageable pageable);
}
