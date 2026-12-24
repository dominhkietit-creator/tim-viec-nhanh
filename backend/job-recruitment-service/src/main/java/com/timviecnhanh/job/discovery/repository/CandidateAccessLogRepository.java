package com.timviecnhanh.job.discovery.repository;

import com.timviecnhanh.job.discovery.entity.CandidateAccessLog;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;

/**
 * Repository truy vấn bảng nhật ký kiểm toán {@code candidate_access_logs}.
 * Phục vụ đếm quota xem hồ sơ B2B theo tháng và giới hạn tốc độ chống crawl (UC-04 E1).
 */
public interface CandidateAccessLogRepository extends JpaRepository<CandidateAccessLog, Long> {

    /**
     * Đếm tổng số lượt truy cập của một nhà tuyển dụng trong cửa sổ thời gian ngắn để chống crawl.
     */
    @Query("""
            select count(c) from CandidateAccessLog c where c.recruiterId = :recruiterId
            and c.accessedAt > :since and c.actionType <> com.timviecnhanh.job.discovery.enums.AccessActionType.SEND_INVITATION
            """)
    long countByRecruiterIdAndAccessedAtAfter(@Param("recruiterId") Long recruiterId, @Param("since") Instant since);

    /**
     * Đếm số ứng viên khác nhau mà nhà tuyển dụng đã xem trong tháng hiện tại (tính quota B2B).
     */
    @Query("""
            SELECT COUNT(DISTINCT c.candidateId)
            FROM CandidateAccessLog c
            WHERE c.recruiterId = :recruiterId
              AND c.actionType <> com.timviecnhanh.job.discovery.enums.AccessActionType.SEND_INVITATION
              AND c.accessedAt >= :monthStart
            """)
    long countDistinctCandidatesViewedSince(
            @Param("recruiterId") Long recruiterId,
            @Param("monthStart") Instant monthStart);

    /**
     * Kiểm tra nhà tuyển dụng đã từng xem ứng viên này trong tháng hiện tại chưa (xem lại không bị trừ thêm quota).
     */
    @Query("""
            select distinct c.candidateId from CandidateAccessLog c where c.recruiterId = :recruiterId
            and c.candidateId in :ids and c.accessedAt >= :monthStart
            and c.actionType <> com.timviecnhanh.job.discovery.enums.AccessActionType.SEND_INVITATION
            """)
    List<Long> viewedIds(@Param("recruiterId") Long recruiterId, @Param("ids") List<Long> ids,
                         @Param("monthStart") Instant monthStart);

    Page<CandidateAccessLog> findAllByOrderByAccessedAtDesc(Pageable pageable);

    Page<CandidateAccessLog> findAllByRecruiterIdOrderByAccessedAtDesc(Long recruiterId, Pageable pageable);

    @Query("select c from CandidateAccessLog c")
    Page<CandidateAccessLog> findForAdmin(Pageable pageable);

    @Query("select c from CandidateAccessLog c where c.recruiterId = :recruiterId")
    Page<CandidateAccessLog> findForAdminByRecruiterId(
            @Param("recruiterId") Long recruiterId, Pageable pageable);
}
