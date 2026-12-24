package com.timviecnhanh.job.application.repository;

import com.timviecnhanh.job.application.entity.ApplicationHistory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;

public interface ApplicationHistoryRepository extends JpaRepository<ApplicationHistory, Long> {

    @Query("""
            select h from ApplicationHistory h
            where h.application.id = :applicationId
              and h.application.job.company.ownerUserId = :recruiterUserId
            order by h.occurredAt desc, h.id desc
            """)
    Page<ApplicationHistory> findForRecruiter(
            @Param("applicationId") Long applicationId,
            @Param("recruiterUserId") Long recruiterUserId,
            Pageable pageable);

    @Query("""
            select h from ApplicationHistory h
            where h.application.id = :applicationId
              and h.application.candidateId = :candidateUserId
              and (
                    h.action = 'APPLIED'
                    or (h.action in ('STATUS_CHANGED', 'BULK_UPDATED')
                        and h.fromStatus is not null
                        and h.toStatus is not null
                        and h.fromStatus <> h.toStatus)
                    or (h.action = 'WITHDRAWN' and h.toStatus = 'WITHDRAWN')
                    or h.action in ('STAGE_CHANGED', 'OFFER_SENT', 'OFFER_WITHDRAWN',
                        'OFFER_ACCEPTANCE_RECORDED', 'HIRED_CONFIRMED')
              )
            order by h.occurredAt desc, h.id desc
            """)
    Page<ApplicationHistory> findCandidateVisibleStatusHistory(
            @Param("applicationId") Long applicationId,
            @Param("candidateUserId") Long candidateUserId,
            Pageable pageable);

    @Query("""
            select h from ApplicationHistory h
            where h.application.job.id in :jobIds
            order by h.occurredAt desc, h.id desc
            """)
    Page<ApplicationHistory> findRecentForJobs(
            @Param("jobIds") Collection<Long> jobIds,
            Pageable pageable);
}
