package com.timviecnhanh.job.company.service.impl;

import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.common.exception.ErrorCode;
import com.timviecnhanh.job.company.dto.response.CompanyAssetResponse;
import com.timviecnhanh.job.company.entity.Company;
import com.timviecnhanh.job.company.entity.CompanyAsset;
import com.timviecnhanh.job.company.enums.CompanyAssetKind;
import com.timviecnhanh.job.company.repository.CompanyAssetRepository;
import com.timviecnhanh.job.company.repository.CompanyRepository;
import com.timviecnhanh.job.company.service.CompanyAssetService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.List;

@Service
@RequiredArgsConstructor
public class CompanyAssetServiceImpl implements CompanyAssetService {
    private static final long MAX_IMAGE_BYTES = 5L * 1024 * 1024;
    private static final long MAX_DOCUMENT_BYTES = 10L * 1024 * 1024;

    private final CompanyRepository companyRepository;
    private final CompanyAssetRepository assetRepository;

    @Override
    @Transactional
    public CompanyAssetResponse uploadForOwner(Long ownerUserId, CompanyAssetKind kind, MultipartFile file) {
        Company company = companyRepository.findByOwnerUserId(ownerUserId)
                .orElseThrow(() -> new BusinessException(ErrorCode.COMPANY_NOT_FOUND, "Bạn chưa khai báo hồ sơ doanh nghiệp"));
        if (kind == null || file == null || file.isEmpty()) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "Tệp tải lên không được để trống");
        }
        if (kind == CompanyAssetKind.VERIFICATION_DOCUMENT
                && assetRepository.countByCompanyIdAndKind(company.getId(), kind) >= 5) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR,
                    "Tối đa 5 tài liệu xác minh cho mỗi doanh nghiệp");
        }

        long max = kind == CompanyAssetKind.VERIFICATION_DOCUMENT ? MAX_DOCUMENT_BYTES : MAX_IMAGE_BYTES;
        if (file.getSize() > max) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR,
                    kind == CompanyAssetKind.VERIFICATION_DOCUMENT ? "Tài liệu xác minh tối đa 10 MB" : "Ảnh doanh nghiệp tối đa 5 MB");
        }

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException ex) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "Không thể đọc tệp tải lên");
        }
        String contentType = detectContentType(bytes);
        if (contentType == null || (kind == CompanyAssetKind.VERIFICATION_DOCUMENT) != "application/pdf".equals(contentType)) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR,
                    kind == CompanyAssetKind.VERIFICATION_DOCUMENT
                            ? "Tài liệu xác minh chỉ chấp nhận PDF"
                            : "Ảnh chỉ chấp nhận JPEG, PNG hoặc WebP hợp lệ");
        }

        CompanyAsset asset = new CompanyAsset();
        asset.setCompanyId(company.getId());
        asset.setUploadedByUserId(ownerUserId);
        asset.setKind(kind);
        asset.setOriginalFileName(safeFileName(file.getOriginalFilename()));
        asset.setContentType(contentType);
        asset.setFileSize(bytes.length);
        asset.setSha256(sha256(bytes));
        asset.setContent(bytes);
        return toResponse(assetRepository.save(asset));
    }

    @Override
    @Transactional(readOnly = true)
    public List<CompanyAssetResponse> listForOwner(Long ownerUserId) {
        Company company = companyRepository.findByOwnerUserId(ownerUserId)
                .orElseThrow(() -> new BusinessException(ErrorCode.COMPANY_NOT_FOUND, "Bạn chưa khai báo hồ sơ doanh nghiệp"));
        return assetRepository.findAllByCompanyIdOrderByCreatedAtDesc(company.getId()).stream().map(this::toResponse).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public CompanyAsset ownedAsset(Long ownerUserId, Long assetId) {
        Company company = companyRepository.findByOwnerUserId(ownerUserId)
                .orElseThrow(() -> new BusinessException(ErrorCode.COMPANY_NOT_FOUND, "Bạn chưa khai báo hồ sơ doanh nghiệp"));
        return assetRepository.findByIdAndCompanyId(assetId, company.getId())
                .orElseThrow(() -> new BusinessException(ErrorCode.COMPANY_NOT_FOUND, "Không tìm thấy tài liệu doanh nghiệp"));
    }

    @Override
    @Transactional(readOnly = true)
    public List<CompanyAssetResponse> listForAdmin(Long companyId) {
        ensureCompanyExists(companyId);
        return assetRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId).stream()
                .map(asset -> toResponse(asset, "/api/admin/companies/" + companyId + "/assets/" + asset.getId() + "/content"))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public CompanyAsset adminAsset(Long companyId, Long assetId) {
        ensureCompanyExists(companyId);
        return assetRepository.findByIdAndCompanyId(assetId, companyId)
                .orElseThrow(() -> new BusinessException(ErrorCode.COMPANY_NOT_FOUND, "Không tìm thấy tài liệu doanh nghiệp"));
    }

    private void ensureCompanyExists(Long companyId) {
        if (!companyRepository.existsById(companyId)) {
            throw new BusinessException(ErrorCode.COMPANY_NOT_FOUND, "Không tìm thấy doanh nghiệp");
        }
    }

    private CompanyAssetResponse toResponse(CompanyAsset asset) {
        return toResponse(asset, "/api/companies/me/assets/" + asset.getId() + "/content");
    }

    private CompanyAssetResponse toResponse(CompanyAsset asset, String contentUrl) {
        return new CompanyAssetResponse(asset.getId(), asset.getKind(), asset.getOriginalFileName(),
                asset.getContentType(), asset.getFileSize(), asset.getCreatedAt(), contentUrl);
    }

    private String detectContentType(byte[] bytes) {
        if (bytes.length >= 5 && bytes[0] == '%' && bytes[1] == 'P' && bytes[2] == 'D' && bytes[3] == 'F' && bytes[4] == '-') {
            return "application/pdf";
        }
        if (bytes.length >= 8 && (bytes[0] & 0xff) == 0x89 && bytes[1] == 'P' && bytes[2] == 'N' && bytes[3] == 'G'
                && (bytes[4] & 0xff) == 0x0d && (bytes[5] & 0xff) == 0x0a && (bytes[6] & 0xff) == 0x1a && (bytes[7] & 0xff) == 0x0a) {
            return "image/png";
        }
        if (bytes.length >= 3 && (bytes[0] & 0xff) == 0xff && (bytes[1] & 0xff) == 0xd8 && (bytes[2] & 0xff) == 0xff) {
            return "image/jpeg";
        }
        if (bytes.length >= 12 && new String(bytes, 0, 4, java.nio.charset.StandardCharsets.US_ASCII).equals("RIFF")
                && new String(bytes, 8, 4, java.nio.charset.StandardCharsets.US_ASCII).equals("WEBP")) {
            return "image/webp";
        }
        return null;
    }

    private String safeFileName(String name) {
        String safe = name == null ? "upload" : name.replaceAll("[\\\\/\\r\\n\\\"]", "_").trim();
        if (safe.isBlank()) safe = "upload";
        return safe.substring(0, Math.min(safe.length(), 255));
    }

    private String sha256(byte[] bytes) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 is not available", ex);
        }
    }
}
