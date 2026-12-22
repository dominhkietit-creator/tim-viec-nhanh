package com.timviecnhanh.job.invitation.repository;

import com.timviecnhanh.job.invitation.entity.JobInvitation;
import com.timviecnhanh.job.invitation.enums.InvitationStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Optional;

/**
 * Repository truy vấn bảng lời mời ứng tuyển {@code job_invitations}.
 */
public interface JobInvitationRepository extends JpaRepository<JobInvitation, Long> {

    boolean existsByJobIdAndCandidateId(Long jobId, Long candidateId);

    @EntityGraph(attributePaths = {"job", "job.company"})
    Optional<JobInvitation> findWithJobById(Long id);

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    Optional<JobInvitation> findForUpdateById(Long id);

    @EntityGraph(attributePaths = {"job", "job.company"})
    Page<JobInvitation> findAllByCandidateIdOrderByCreatedAtDesc(Long candidateId, Pageable pageable);

    @EntityGraph(attributePaths = {"job", "job.company"})
    Page<JobInvitation> findAllByRecruiterIdOrderByCreatedAtDesc(Long recruiterId, Pageable pageable);

    /**
     * Chuyển hàng loạt các lời mời ở trạng thái SENT quá hạn phản hồi sang EXPIRED (UC-04 A4).
     */
    @Modifying
    @Query("""
            UPDATE JobInvitation ji
            SET ji.status = :expiredStatus
            WHERE ji.status = :sentStatus
              AND ji.createdAt <= :cutoff
            """)
    int markExpiredInvitations(
            @Param("sentStatus") InvitationStatus sentStatus,
            @Param("expiredStatus") InvitationStatus expiredStatus,
            @Param("cutoff") Instant cutoff);
}
