package com.timviecnhanh.job.application.repository;

import com.timviecnhanh.job.application.entity.Application;
import com.timviecnhanh.job.application.enums.ApplicationStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.List;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Repository truy vấn bảng đơn ứng tuyển {@code applications}.
 */
public interface ApplicationRepository extends JpaRepository<Application, Long> {

    boolean existsByJobIdAndCandidateId(Long jobId, Long candidateId);

    boolean existsByIdAndCandidateId(Long id, Long candidateId);

    // Serialize competing status transitions without locking the joined job and company.
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Application> findForUpdateById(Long id);

    @EntityGraph(attributePaths = "job")
    @Query("select a from Application a where a.id = :id")
    Optional<Application> findWithJobById(@Param("id") Long id);

    @EntityGraph(attributePaths = {"job", "job.company"})
    Page<Application> findAllByCandidateIdOrderByAppliedAtDesc(Long candidateId, Pageable pageable);

    @EntityGraph(attributePaths = {"job", "job.company"})
    @Query("""
            select a from Application a
            where a.candidateId = :candidateId
              and (:status is null or a.status = :status)
              and (
                    :keyword is null or :keyword = ''
                    or lower(a.job.title) like lower(concat('%', :keyword, '%'))
                    or lower(a.job.company.name) like lower(concat('%', :keyword, '%'))
              )
            """)
    Page<Application> findForCandidate(
            @Param("candidateId") Long candidateId,
            @Param("status") ApplicationStatus status,
            @Param("keyword") String keyword,
            Pageable pageable);

    @EntityGraph(attributePaths = {"job", "job.company"})
    Page<Application> findAllByJobIdOrderByAppliedAtDesc(Long jobId, Pageable pageable);

    @EntityGraph(attributePaths={"job","job.company"})
    @Query("""
            select a from Application a
            where a.job.company.ownerUserId=:ownerUserId
              and (:jobId is null or a.job.id=:jobId)
              and (:status is null or a.status=:status)
              and (:keyword is null or :keyword=''
                   or lower(a.job.title) like lower(concat('%', :keyword, '%')))
            """)
    Page<Application> findAllForRecruiterCompany(
            @Param("ownerUserId") Long ownerUserId,
            @Param("jobId") Long jobId,
            @Param("status") ApplicationStatus status,
            @Param("keyword") String keyword,
            Pageable pageable);

    @EntityGraph(attributePaths = {"job", "job.company"})
    @Query("""
            select a from Application a
            where a.job.company.ownerUserId = :ownerUserId
            order by a.appliedAt desc
            """)
    List<Application> findAllForRecruiterDashboard(
            @Param("ownerUserId") Long ownerUserId);

    @EntityGraph(attributePaths = {"job", "job.company"})
    @Query("""
            select a from Application a
            where a.job.company.ownerUserId = :ownerUserId
              and (:jobId is null or a.job.id = :jobId)
              and a.appliedAt >= :fromInstant
              and a.appliedAt < :toInstant
            order by a.appliedAt desc
            """)
    List<Application> findAllForRecruiterDashboardPeriod(
            @Param("ownerUserId") Long ownerUserId,
            @Param("jobId") Long jobId,
            @Param("fromInstant") java.time.Instant fromInstant,
            @Param("toInstant") java.time.Instant toInstant);

    List<Application> findAllByJobId(Long jobId);
}
