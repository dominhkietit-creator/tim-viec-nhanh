package com.timviecnhanh.job.company.dto.response;

import com.timviecnhanh.job.company.enums.CompanyAssetKind;

import java.time.Instant;

public record CompanyAssetResponse(
        Long id,
        CompanyAssetKind kind,
        String fileName,
        String contentType,
        long fileSize,
        Instant createdAt,
        String contentUrl
) {
}
