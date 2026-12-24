package com.timviecnhanh.job.application.repository;

import com.timviecnhanh.job.application.entity.ApplicationEvaluation;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ApplicationEvaluationRepository extends JpaRepository<ApplicationEvaluation, Long> {
    Page<ApplicationEvaluation> findAllByApplicationIdOrderByCreatedAtDesc(Long applicationId, Pageable pageable);
}
