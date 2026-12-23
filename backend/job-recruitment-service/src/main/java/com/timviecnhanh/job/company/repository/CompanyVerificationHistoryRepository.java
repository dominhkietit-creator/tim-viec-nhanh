package com.timviecnhanh.job.company.repository;

import com.timviecnhanh.job.company.entity.CompanyVerificationHistory;
import com.timviecnhanh.job.company.enums.VerificationAction;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CompanyVerificationHistoryRepository
        extends JpaRepository<CompanyVerificationHistory, Long> {
    Page<CompanyVerificationHistory> findAllByCompanyIdOrderByCreatedAtDesc(Long companyId, Pageable pageable);
    long countByAction(VerificationAction action);
    long countByCompanyIdAndAction(Long companyId, VerificationAction action);
}
