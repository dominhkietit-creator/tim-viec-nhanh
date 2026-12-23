package com.timviecnhanh.job.job.repository;

import com.timviecnhanh.job.job.entity.JobAuditLog;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

/**
 * Repository truy vấn nhật ký vòng đời tin tuyển dụng ({@code job_audit_logs}).
 */
public interface JobAuditLogRepository extends JpaRepository<JobAuditLog, Long> {

    List<JobAuditLog> findTop50ByJobIdOrderByCreatedAtDescIdDesc(Long jobId);
}
