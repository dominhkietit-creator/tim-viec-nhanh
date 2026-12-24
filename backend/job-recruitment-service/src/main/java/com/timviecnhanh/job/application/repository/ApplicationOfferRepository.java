package com.timviecnhanh.job.application.repository;

import com.timviecnhanh.job.application.entity.ApplicationOffer;
import com.timviecnhanh.job.application.enums.OfferStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.time.Instant;

public interface ApplicationOfferRepository extends JpaRepository<ApplicationOffer, Long> {
    Page<ApplicationOffer> findAllByApplicationIdOrderByCreatedAtDesc(Long applicationId, Pageable pageable);

    @Query("""
            select o from ApplicationOffer o
            join fetch o.application a
            join fetch a.job j
            where a.candidateId=:candidateId
              and o.status<>com.timviecnhanh.job.application.enums.OfferStatus.DRAFT
              and o.status<>com.timviecnhanh.job.application.enums.OfferStatus.SENDING
              and (:applicationId is null or a.id=:applicationId)
              and (:status is null or o.status=:status)
            """)
    Page<ApplicationOffer> findCandidateOffers(
            @Param("candidateId") Long candidateId,
            @Param("applicationId") Long applicationId,
            @Param("status") OfferStatus status,
            Pageable pageable);

    List<ApplicationOffer> findAllByApplicationIdInOrderByApplicationIdAscCreatedAtDesc(
            Collection<Long> applicationIds);

    boolean existsByApplicationIdAndStatusIn(Long applicationId, Collection<OfferStatus> statuses);

    List<ApplicationOffer> findAllByApplicationIdAndStatusIn(Long applicationId, Collection<OfferStatus> statuses);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select o from ApplicationOffer o where o.id = :id")
    Optional<ApplicationOffer> findForUpdateById(@Param("id") Long id);

    @Query("""
            select o from ApplicationOffer o
            where o.status = :status and o.expiresAt is not null and o.expiresAt <= CURRENT_TIMESTAMP
            order by o.expiresAt asc
            """)
    List<ApplicationOffer> findExpired(
            @Param("status") OfferStatus status,
            Pageable pageable);

    @Query(value = """
            select o from ApplicationOffer o
            join fetch o.application a
            join fetch a.job j
            where j.company.ownerUserId = :ownerUserId
              and (:status is null or o.status = :status)
              and (:jobId is null or j.id = :jobId)
              and (:fromInstant is null or o.createdAt >= :fromInstant)
              and (:toInstant is null or o.createdAt < :toInstant)
              and (:keyword is null or lower(j.title) like lower(concat('%', :keyword, '%')))
            """,
            countQuery = """
            select count(o) from ApplicationOffer o
            join o.application a
            join a.job j
            where j.company.ownerUserId = :ownerUserId
              and (:status is null or o.status = :status)
              and (:jobId is null or j.id = :jobId)
              and (:fromInstant is null or o.createdAt >= :fromInstant)
              and (:toInstant is null or o.createdAt < :toInstant)
              and (:keyword is null or lower(j.title) like lower(concat('%', :keyword, '%')))
            """)
    Page<ApplicationOffer> findForRecruiter(
            @Param("ownerUserId") Long ownerUserId,
            @Param("status") OfferStatus status,
            @Param("jobId") Long jobId,
            @Param("fromInstant") Instant fromInstant,
            @Param("toInstant") Instant toInstant,
            @Param("keyword") String keyword,
            Pageable pageable);

    @Query("""
            select o.status as status, count(o) as count
            from ApplicationOffer o
            join o.application a
            join a.job j
            where j.company.ownerUserId = :ownerUserId
              and (:jobId is null or j.id = :jobId)
              and (:fromInstant is null or o.createdAt >= :fromInstant)
              and (:toInstant is null or o.createdAt < :toInstant)
            group by o.status
            """)
    List<OfferStatusCount> countByStatusForRecruiter(
            @Param("ownerUserId") Long ownerUserId,
            @Param("jobId") Long jobId,
            @Param("fromInstant") Instant fromInstant,
            @Param("toInstant") Instant toInstant);
}
