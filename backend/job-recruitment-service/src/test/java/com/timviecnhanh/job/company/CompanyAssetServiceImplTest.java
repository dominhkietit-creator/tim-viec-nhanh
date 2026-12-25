package com.timviecnhanh.job.company;

import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.company.dto.response.CompanyAssetResponse;
import com.timviecnhanh.job.company.entity.Company;
import com.timviecnhanh.job.company.entity.CompanyAsset;
import com.timviecnhanh.job.company.enums.CompanyAssetKind;
import com.timviecnhanh.job.company.repository.CompanyAssetRepository;
import com.timviecnhanh.job.company.repository.CompanyRepository;
import com.timviecnhanh.job.company.service.impl.CompanyAssetServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CompanyAssetServiceImplTest {
    @Mock
    private CompanyRepository companyRepository;
    @Mock
    private CompanyAssetRepository assetRepository;

    private CompanyAssetServiceImpl service;

    @BeforeEach
    void setUp() {
        service = new CompanyAssetServiceImpl(companyRepository, assetRepository);
    }

    @Test
    void uploadAcceptsPdfByContentSignatureAndReturnsOwnerOnlyContentUrl() {
        when(companyRepository.findByOwnerUserId(7L)).thenReturn(Optional.of(Company.builder().id(41L).ownerUserId(7L).build()));
        byte[] pdf = "%PDF-1.7\ncompany proof".getBytes(java.nio.charset.StandardCharsets.US_ASCII);
        MockMultipartFile file = new MockMultipartFile("file", "../proof.pdf", "application/octet-stream", pdf);
        when(assetRepository.save(any(CompanyAsset.class))).thenAnswer(invocation -> {
            CompanyAsset asset = invocation.getArgument(0);
            asset.setId(9L);
            return asset;
        });

        CompanyAssetResponse response = service.uploadForOwner(7L, CompanyAssetKind.VERIFICATION_DOCUMENT, file);

        assertThat(response.contentType()).isEqualTo("application/pdf");
        assertThat(response.fileName()).isEqualTo(".._proof.pdf");
        assertThat(response.contentUrl()).isEqualTo("/api/companies/me/assets/9/content");
        verify(assetRepository).save(any(CompanyAsset.class));
    }

    @Test
    void uploadRejectsImageWhenBytesAreNotAnAllowedImageEvenIfMimeClaimsPng() {
        when(companyRepository.findByOwnerUserId(7L)).thenReturn(Optional.of(Company.builder().id(41L).ownerUserId(7L).build()));
        MockMultipartFile file = new MockMultipartFile("file", "logo.png", "image/png", "not an image".getBytes());

        assertThatThrownBy(() -> service.uploadForOwner(7L, CompanyAssetKind.LOGO, file))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("JPEG, PNG hoặc WebP");
    }

    @Test
    void uploadRejectsOversizedDocumentBeforeReadingContent() {
        when(companyRepository.findByOwnerUserId(7L)).thenReturn(Optional.of(Company.builder().id(41L).ownerUserId(7L).build()));
        MultipartFile file = org.mockito.Mockito.mock(MultipartFile.class);
        when(file.isEmpty()).thenReturn(false);
        when(file.getSize()).thenReturn(10L * 1024 * 1024 + 1);

        assertThatThrownBy(() -> service.uploadForOwner(7L, CompanyAssetKind.VERIFICATION_DOCUMENT, file))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("tối đa 10 MB");
    }

    @Test
    void adminAssetListUsesAdminContentRouteInsteadOfRecruiterMeRoute() {
        CompanyAsset asset = new CompanyAsset();
        asset.setId(22L);
        asset.setCompanyId(41L);
        asset.setKind(CompanyAssetKind.VERIFICATION_DOCUMENT);
        asset.setOriginalFileName("license.pdf");
        asset.setContentType("application/pdf");
        asset.setFileSize(100);
        when(companyRepository.existsById(41L)).thenReturn(true);
        when(assetRepository.findAllByCompanyIdOrderByCreatedAtDesc(41L)).thenReturn(List.of(asset));

        List<CompanyAssetResponse> assets = service.listForAdmin(41L);

        assertThat(assets).singleElement().extracting(CompanyAssetResponse::contentUrl)
                .isEqualTo("/api/admin/companies/41/assets/22/content");
    }

    @Test
    void ownerCannotReadAnAssetOutsideTheirCompany() {
        when(companyRepository.findByOwnerUserId(7L))
                .thenReturn(Optional.of(Company.builder().id(41L).ownerUserId(7L).build()));
        when(assetRepository.findByIdAndCompanyId(22L, 41L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.ownedAsset(7L, 22L))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("Không tìm thấy tài liệu doanh nghiệp");
    }
}
