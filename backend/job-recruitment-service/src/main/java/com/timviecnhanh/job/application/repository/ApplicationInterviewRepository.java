package com.timviecnhanh.job.application.repository;

import com.timviecnhanh.job.application.entity.ApplicationInterview;
import com.timviecnhanh.job.application.enums.InterviewStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface ApplicationInterviewRepository extends JpaRepository<ApplicationInterview, Long> {
    Page<ApplicationInterview> findAllByApplicationIdOrderByScheduledAtDesc(Long applicationId, Pageable pageable);

    @Query("""
            select i from ApplicationInterview i
            join fetch i.application a
            join fetch a.job j
            where a.candidateId=:candidateId
              and (:applicationId is null or a.id=:applicationId)
              and (:status is null or i.status=:status)
              and (:fromInstant is null or i.scheduledAt>=:fromInstant)
              and (:toInstant is null or i.scheduledAt<:toInstant)
            """)
    Page<ApplicationInterview> findCandidateInterviews(
            @Param("candidateId") Long candidateId,
            @Param("applicationId") Long applicationId,
            @Param("status") InterviewStatus status,
            @Param("fromInstant") Instant fromInstant,
            @Param("toInstant") Instant toInstant,
            Pageable pageable);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select i from ApplicationInterview i where i.id = :id")
    Optional<ApplicationInterview> findForUpdateById(@Param("id") Long id);

    @Query("""
            select i from ApplicationInterview i
            join fetch i.application a
            join fetch a.job j
            where j.company.ownerUserId = :ownerUserId
              and i.status = :status
              and i.scheduledAt >= :fromInstant
              and i.scheduledAt <= :toInstant
              and (:jobId is null or j.id = :jobId)
            order by i.scheduledAt asc
            """)
    List<ApplicationInterview> findUpcomingForRecruiter(
            @Param("ownerUserId") Long ownerUserId,
            @Param("status") InterviewStatus status,
            @Param("fromInstant") Instant fromInstant,
            @Param("toInstant") Instant toInstant,
            @Param("jobId") Long jobId,
            Pageable pageable);

    @Query(value = """
            select i from ApplicationInterview i
            join fetch i.application a
            join fetch a.job j
            where j.company.ownerUserId = :ownerUserId
              and i.scheduledAt >= :fromInstant
              and i.scheduledAt < :toInstant
              and (:status is null or i.status = :status)
              and (:jobId is null or j.id = :jobId)
            """,
            countQuery = """
            select count(i) from ApplicationInterview i
            join i.application a
            join a.job j
            where j.company.ownerUserId = :ownerUserId
              and i.scheduledAt >= :fromInstant
              and i.scheduledAt < :toInstant
              and (:status is null or i.status = :status)
              and (:jobId is null or j.id = :jobId)
            """)
    Page<ApplicationInterview> findForRecruiterCalendar(
            @Param("ownerUserId") Long ownerUserId,
            @Param("fromInstant") Instant fromInstant,
            @Param("toInstant") Instant toInstant,
            @Param("status") InterviewStatus status,
            @Param("jobId") Long jobId,
            Pageable pageable);
}
