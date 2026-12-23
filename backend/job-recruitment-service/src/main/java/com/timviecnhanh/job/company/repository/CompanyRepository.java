package com.timviecnhanh.job.company.repository;

import com.timviecnhanh.job.company.entity.Company;
import com.timviecnhanh.job.company.enums.VerificationStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

/**
 * Repository truy vấn bảng doanh nghiệp {@code companies}.
 */
public interface CompanyRepository extends JpaRepository<Company, Long> {

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    Optional<Company> findForDiscoveryByOwnerUserId(Long ownerUserId);

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    Optional<Company> findForQuotaLockByOwnerUserId(Long ownerUserId);

    Optional<Company> findByOwnerUserId(Long ownerUserId);

    boolean existsByOwnerUserId(Long ownerUserId);

    boolean existsByTaxCode(String taxCode);

    boolean existsByTaxCodeAndIdNot(String taxCode, Long id);

    Page<Company> findAllByVerificationStatusOrderByCreatedAtDesc(VerificationStatus status, Pageable pageable);

    long countByVerificationStatus(VerificationStatus status);
}
