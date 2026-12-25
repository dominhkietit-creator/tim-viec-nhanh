package com.timviecnhanh.job.report.repository;

import com.timviecnhanh.job.report.entity.JobReport;
import com.timviecnhanh.job.report.enums.ReportStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.Collection;

/**
 * Repository truy vấn bảng báo cáo tin tuyển dụng {@code job_reports}.
 */
public interface JobReportRepository extends JpaRepository<JobReport, Long> {

    boolean existsByJobIdAndReporterUserIdAndStatus(Long jobId, Long reporterUserId, ReportStatus status);

    long countByJobIdAndStatus(Long jobId, ReportStatus status);

    @Query("select count(r) from JobReport r where r.job.company.id = :companyId and r.status = :status")
    long countByCompanyIdAndStatus(@Param("companyId") Long companyId, @Param("status") ReportStatus status);

    @EntityGraph(attributePaths = {"job", "job.company"})
    Optional<JobReport> findWithJobAndCompanyById(Long id);

    @EntityGraph(attributePaths = "job")
    @Query("select r from JobReport r where r.status = :status")
    Page<JobReport> findForAdminByStatus(@Param("status") ReportStatus status, Pageable pageable);

    @EntityGraph(attributePaths = "job")
    @Query("select r from JobReport r")
    Page<JobReport> findForAdmin(Pageable pageable);

    @EntityGraph(attributePaths = "job")
    Page<JobReport> findAllByStatusOrderByCreatedAtDesc(ReportStatus status, Pageable pageable);

    @EntityGraph(attributePaths = "job")
    Page<JobReport> findAllByOrderByCreatedAtDesc(Pageable pageable);

    long countByStatusIn(Collection<ReportStatus> statuses);
}
