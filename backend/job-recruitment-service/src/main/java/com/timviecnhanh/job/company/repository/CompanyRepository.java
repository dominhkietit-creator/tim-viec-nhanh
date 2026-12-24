package com.timviecnhanh.job.company.repository;

import com.timviecnhanh.job.company.entity.Company;
import com.timviecnhanh.job.company.enums.VerificationStatus;
import com.timviecnhanh.job.job.enums.JobStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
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

    Page<Company> findAllByVerificationStatus(VerificationStatus status, Pageable pageable);

    @Query("""
            select c from Company c
            where (:status is null or c.verificationStatus = :status)
              and (:keyword is null
                   or lower(c.name) like :keyword escape '\\'
                   or lower(c.taxCode) like :keyword escape '\\')
            """)
    Page<Company> searchAdminCompanies(
            @Param("status") VerificationStatus status,
            @Param("keyword") String keyword,
            Pageable pageable);

    Page<Company> findAllByVerificationStatusOrderByCreatedAtDesc(VerificationStatus status, Pageable pageable);

    @Query(value = """
            select c from Company c
            where exists (
                select j.id from Job j
                where j.company.id = c.id
                  and j.status = :jobStatus
                  and (j.expiresAt is null or j.expiresAt > :now)
            )
              and (:keyword is null
                   or lower(c.name) like lower(concat('%', :keyword, '%'))
                   or lower(c.description) like lower(concat('%', :keyword, '%')))
              and (:industry is null
                   or lower(c.industry) like lower(concat('%', :industry, '%')))
            order by c.name asc, c.id asc
            """,
            countQuery = """
            select count(c) from Company c
            where exists (
                select j.id from Job j
                where j.company.id = c.id
                  and j.status = :jobStatus
                  and (j.expiresAt is null or j.expiresAt > :now)
            )
              and (:keyword is null
                   or lower(c.name) like lower(concat('%', :keyword, '%'))
                   or lower(c.description) like lower(concat('%', :keyword, '%')))
              and (:industry is null
                   or lower(c.industry) like lower(concat('%', :industry, '%')))
            """)
    Page<Company> searchPublicCompanies(
            @Param("keyword") String keyword,
            @Param("industry") String industry,
            @Param("jobStatus") JobStatus jobStatus,
            @Param("now") Instant now,
            Pageable pageable);

    long countByVerificationStatus(VerificationStatus status);
}
