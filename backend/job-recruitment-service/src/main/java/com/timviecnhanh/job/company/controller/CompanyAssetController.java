package com.timviecnhanh.job.company.controller;

import com.timviecnhanh.job.common.dto.ApiResponse;
import com.timviecnhanh.job.common.security.SecurityUtils;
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
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.util.List;

@RestController
@RequestMapping("/api/companies/me/assets")
@PreAuthorize("hasRole('RECRUITER')")
@RequiredArgsConstructor
public class CompanyAssetController {
    private final CompanyAssetService companyAssetService;

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ApiResponse<CompanyAssetResponse> upload(@RequestParam CompanyAssetKind kind,
            @RequestPart("file") MultipartFile file) {
        return ApiResponse.ok("Đã tải tệp doanh nghiệp lên", companyAssetService.uploadForOwner(
                SecurityUtils.requireCurrentUser().userId(), kind, file));
    }

    @GetMapping
    public ApiResponse<List<CompanyAssetResponse>> list() {
        return ApiResponse.ok(companyAssetService.listForOwner(SecurityUtils.requireCurrentUser().userId()));
    }

    @GetMapping("/{assetId}/content")
    public ResponseEntity<byte[]> content(@PathVariable Long assetId) {
        CompanyAsset asset = companyAssetService.ownedAsset(SecurityUtils.requireCurrentUser().userId(), assetId);
        return response(asset);
    }

    private ResponseEntity<byte[]> response(CompanyAsset asset) {
        boolean document = asset.getKind() == CompanyAssetKind.VERIFICATION_DOCUMENT;
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.parseMediaType(asset.getContentType()));
        headers.setContentLength(asset.getFileSize());
        headers.setContentDisposition((document ? ContentDisposition.attachment() : ContentDisposition.inline())
                .filename(asset.getOriginalFileName(), StandardCharsets.UTF_8).build());
        headers.setCacheControl(CacheControl.noStore());
        headers.set("X-Content-Type-Options", "nosniff");
        headers.set("Content-Security-Policy", "sandbox; default-src 'none'");
        return ResponseEntity.ok().headers(headers).body(asset.getContent());
    }
}
