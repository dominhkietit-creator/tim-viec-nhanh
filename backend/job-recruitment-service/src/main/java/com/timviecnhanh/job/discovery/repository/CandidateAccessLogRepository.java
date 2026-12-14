package com.timviecnhanh.job.discovery.repository;

import com.timviecnhanh.job.discovery.entity.CandidateAccessLog;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;

/**
 * Repository truy vấn bảng nhật ký kiểm toán {@code candidate_access_logs}.
 * Phục vụ đếm quota xem hồ sơ B2B theo tháng và giới hạn tốc độ chống crawl (UC-04 E1).
 */
public interface CandidateAccessLogRepository extends JpaRepository<CandidateAccessLog, Long> {

    /**
     * Đếm tổng số lượt truy cập của một nhà tuyển dụng trong cửa sổ thời gian ngắn để chống crawl.
     */
    long countByRecruiterIdAndAccessedAtAfter(Long recruiterId, Instant since);

    /**
     * Đếm số ứng viên khác nhau mà nhà tuyển dụng đã xem trong tháng hiện tại (tính quota B2B).
     */
    @Query("""
            SELECT COUNT(DISTINCT c.candidateId)
            FROM CandidateAccessLog c
            WHERE c.recruiterId = :recruiterId
              AND c.accessedAt >= :monthStart
            """)
    long countDistinctCandidatesViewedSince(
            @Param("recruiterId") Long recruiterId,
            @Param("monthStart") Instant monthStart);

    /**
     * Kiểm tra nhà tuyển dụng đã từng xem ứng viên này trong tháng hiện tại chưa (xem lại không bị trừ thêm quota).
     */
    boolean existsByRecruiterIdAndCandidateIdAndAccessedAtAfter(
            Long recruiterId, Long candidateId, Instant monthStart);

    Page<CandidateAccessLog> findAllByOrderByAccessedAtDesc(Pageable pageable);

    Page<CandidateAccessLog> findAllByRecruiterIdOrderByAccessedAtDesc(Long recruiterId, Pageable pageable);
}
