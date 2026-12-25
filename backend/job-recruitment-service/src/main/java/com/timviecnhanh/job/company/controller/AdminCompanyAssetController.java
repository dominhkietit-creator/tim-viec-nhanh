package com.timviecnhanh.job.company.controller;

import com.timviecnhanh.job.common.dto.ApiResponse;
import com.timviecnhanh.job.company.dto.response.CompanyAssetResponse;
import com.timviecnhanh.job.company.entity.CompanyAsset;
import com.timviecnhanh.job.company.enums.CompanyAssetKind;
import com.timviecnhanh.job.company.service.CompanyAssetService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.util.List;

@RestController
@RequestMapping("/api/admin/companies/{companyId}/assets")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class AdminCompanyAssetController {
    private final CompanyAssetService companyAssetService;

    @GetMapping
    public ApiResponse<List<CompanyAssetResponse>> list(@PathVariable Long companyId) {
        return ApiResponse.ok(companyAssetService.listForAdmin(companyId));
    }

    @GetMapping("/{assetId}/content")
    public ResponseEntity<byte[]> content(@PathVariable Long companyId, @PathVariable Long assetId) {
        CompanyAsset asset = companyAssetService.adminAsset(companyId, assetId);
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.parseMediaType(asset.getContentType()));
        headers.setContentLength(asset.getFileSize());
        headers.setContentDisposition((asset.getKind() == CompanyAssetKind.VERIFICATION_DOCUMENT
                ? ContentDisposition.attachment() : ContentDisposition.inline())
                .filename(asset.getOriginalFileName(), StandardCharsets.UTF_8).build());
        headers.setCacheControl(CacheControl.noStore());
        headers.set("X-Content-Type-Options", "nosniff");
        headers.set("Content-Security-Policy", "sandbox; default-src 'none'");
        return ResponseEntity.ok().headers(headers).body(asset.getContent());
    }
}
