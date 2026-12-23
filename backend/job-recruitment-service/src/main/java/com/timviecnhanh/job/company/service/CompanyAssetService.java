package com.timviecnhanh.job.company.service;

import com.timviecnhanh.job.company.dto.response.CompanyAssetResponse;
import com.timviecnhanh.job.company.entity.CompanyAsset;
import com.timviecnhanh.job.company.enums.CompanyAssetKind;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

public interface CompanyAssetService {
    CompanyAssetResponse uploadForOwner(Long ownerUserId, CompanyAssetKind kind, MultipartFile file);

    List<CompanyAssetResponse> listForOwner(Long ownerUserId);

    CompanyAsset ownedAsset(Long ownerUserId, Long assetId);

    List<CompanyAssetResponse> listForAdmin(Long companyId);

    CompanyAsset adminAsset(Long companyId, Long assetId);
}
