package com.timviecnhanh.job.company.repository;

import com.timviecnhanh.job.company.entity.CompanyAsset;
import com.timviecnhanh.job.company.enums.CompanyAssetKind;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CompanyAssetRepository extends JpaRepository<CompanyAsset, Long> {
    List<CompanyAsset> findAllByCompanyIdOrderByCreatedAtDesc(Long companyId);

    List<CompanyAsset> findAllByCompanyIdAndKindOrderByCreatedAtDesc(Long companyId, CompanyAssetKind kind);

    Optional<CompanyAsset> findByIdAndCompanyId(Long id, Long companyId);

    boolean existsByCompanyIdAndKind(Long companyId, CompanyAssetKind kind);

    long countByCompanyIdAndKind(Long companyId, CompanyAssetKind kind);
}
