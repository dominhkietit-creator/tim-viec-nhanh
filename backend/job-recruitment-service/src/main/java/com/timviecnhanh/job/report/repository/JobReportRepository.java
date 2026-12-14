package com.timviecnhanh.job.report.repository;

import com.timviecnhanh.job.report.entity.JobReport;
import com.timviecnhanh.job.report.enums.ReportStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

/**
 * Repository truy vấn bảng báo cáo tin tuyển dụng {@code job_reports}.
 */
public interface JobReportRepository extends JpaRepository<JobReport, Long> {

    boolean existsByJobIdAndReporterUserIdAndStatus(Long jobId, Long reporterUserId, ReportStatus status);

    long countByJobIdAndStatus(Long jobId, ReportStatus status);

    @EntityGraph(attributePaths = {"job", "job.company"})
    Optional<JobReport> findWithJobAndCompanyById(Long id);

    @EntityGraph(attributePaths = "job")
    Page<JobReport> findAllByStatusOrderByCreatedAtDesc(ReportStatus status, Pageable pageable);

    @EntityGraph(attributePaths = "job")
    Page<JobReport> findAllByOrderByCreatedAtDesc(Pageable pageable);
}
