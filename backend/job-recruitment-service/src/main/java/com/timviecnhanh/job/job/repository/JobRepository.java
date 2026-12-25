package com.timviecnhanh.job.job.repository;

import com.timviecnhanh.job.job.entity.Job;
import com.timviecnhanh.job.job.dto.response.AdminJobSummaryResponse;
import com.timviecnhanh.job.job.enums.JobStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

/**
 * Repository truy vấn bảng tin tuyển dụng {@code jobs}.
 * Hỗ trợ {@link JpaSpecificationExecutor} cho lọc đa tiêu chí và truy vấn Native FULLTEXT trên MySQL 8.
 */
public interface JobRepository extends JpaRepository<Job, Long>, JpaSpecificationExecutor<Job> {

    @EntityGraph(attributePaths = "company")
    Optional<Job> findBySlug(String slug);

    @EntityGraph(attributePaths = "company")
    Optional<Job> findWithCompanyById(Long id);

    Page<Job> findAllByPostedByOrderByCreatedAtDesc(Long postedBy, Pageable pageable);

    @EntityGraph(attributePaths = "company")
    @Query("""
            SELECT j FROM Job j
            WHERE j.company.id = :companyId
              AND j.status = com.timviecnhanh.job.job.enums.JobStatus.PUBLISHED
              AND (j.expiresAt IS NULL OR j.expiresAt > :now)
            ORDER BY j.publishedAt DESC, j.id DESC
            """)
    Page<Job> findActivePublishedByCompanyId(
            @Param("companyId") Long companyId,
            @Param("now") Instant now,
            Pageable pageable);

    List<Job> findAllByCompanyId(Long companyId);

    List<Job> findAllByCompanyIdOrderByUpdatedAtDesc(Long companyId);

    @Query("""
            select (count(j) > 0) from Job j
            where j.company.id = :companyId and j.status = :status
            and (j.expiresAt is null or j.expiresAt > :now)
            """)
    boolean hasOpenJob(@Param("companyId") Long companyId, @Param("status") JobStatus status, @Param("now") Instant now);

    boolean existsByCompanyIdAndStatus(Long companyId, JobStatus status);

    long countByPostedByAndStatusIn(Long postedBy, List<JobStatus> statuses);

    @Query("""
            SELECT new com.timviecnhanh.job.job.dto.response.AdminJobSummaryResponse(
                COUNT(j),
                COUNT(CASE WHEN j.status = com.timviecnhanh.job.job.enums.JobStatus.DRAFT THEN j.id END),
                COUNT(CASE WHEN j.status = com.timviecnhanh.job.job.enums.JobStatus.PENDING_REVIEW THEN j.id END),
                COUNT(CASE WHEN j.status = com.timviecnhanh.job.job.enums.JobStatus.PUBLISHED THEN j.id END),
                COUNT(CASE WHEN j.status = com.timviecnhanh.job.job.enums.JobStatus.PUBLISHED
                    AND (j.expiresAt IS NULL OR j.expiresAt > :asOf) THEN j.id END),
                COUNT(CASE WHEN j.status = com.timviecnhanh.job.job.enums.JobStatus.PUBLISHED
                    AND j.expiresAt IS NOT NULL AND j.expiresAt <= :asOf THEN j.id END),
                COUNT(CASE WHEN j.status = com.timviecnhanh.job.job.enums.JobStatus.HIDDEN
                    AND (j.moderationAction IS NULL OR j.moderationAction <> 'REJECTED') THEN j.id END),
                COUNT(CASE WHEN j.status = com.timviecnhanh.job.job.enums.JobStatus.HIDDEN
                    AND j.moderationAction = 'REJECTED' THEN j.id END),
                COUNT(CASE WHEN j.status = com.timviecnhanh.job.job.enums.JobStatus.CLOSED THEN j.id END),
                :asOf
            )
            FROM Job j
            """)
    AdminJobSummaryResponse getAdminJobSummary(@Param("asOf") Instant asOf);

    /**
     * Đếm số tin đang chiếm hạn mức (PENDING_REVIEW hoặc PUBLISHED chưa hết hạn) theo doanh nghiệp/nhà tuyển dụng.
     */
    @Query("""
            SELECT COUNT(j) FROM Job j
            WHERE j.company.ownerUserId = :ownerUserId
              AND (
                    j.status = com.timviecnhanh.job.job.enums.JobStatus.PENDING_REVIEW
                    OR (j.status = com.timviecnhanh.job.job.enums.JobStatus.PUBLISHED
                        AND (j.expiresAt IS NULL OR j.expiresAt > :now))
                  )
            """)
    long countActiveQuotaJobs(@Param("ownerUserId") Long ownerUserId, @Param("now") Instant now);

    /**
     * Lấy danh sách tin tuyển dụng đang PUBLISHED và chưa hết hạn để cung cấp cho {@code ai-service} (Mục 6.2 STT 3).
     */
    @EntityGraph(attributePaths = "company")
    @Query("""
            SELECT j FROM Job j
            WHERE j.status = com.timviecnhanh.job.job.enums.JobStatus.PUBLISHED
              AND (j.expiresAt IS NULL OR j.expiresAt > :now)
            ORDER BY j.updatedAt DESC
            """)
    List<Job> findAllActivePublished(@Param("now") Instant now);

    /**
     * Tìm kiếm toàn văn (FULLTEXT) trên 3 cột (title, description, requirements) của MySQL 8.
     */
    @Query(value = """
            SELECT id FROM jobs
            WHERE status = 'PUBLISHED'
              AND (expires_at IS NULL OR expires_at > :now)
              AND MATCH(title, description, requirements) AGAINST (:keyword IN NATURAL LANGUAGE MODE)
            """, nativeQuery = true)
    List<Long> findPublishedIdsByFulltext(@Param("keyword") String keyword, @Param("now") Instant now);
}
