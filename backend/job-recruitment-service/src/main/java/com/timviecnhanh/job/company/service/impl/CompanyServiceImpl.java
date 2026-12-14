package com.timviecnhanh.job.company.service.impl;

import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.common.exception.ErrorCode;
import com.timviecnhanh.job.company.dto.request.UpsertCompanyRequest;
import com.timviecnhanh.job.company.dto.request.VerifyCompanyRequest;
import com.timviecnhanh.job.company.dto.response.CompanyResponse;
import com.timviecnhanh.job.company.entity.Company;
import com.timviecnhanh.job.company.enums.VerificationStatus;
import com.timviecnhanh.job.company.mapper.CompanyMapper;
import com.timviecnhanh.job.company.repository.CompanyRepository;
import com.timviecnhanh.job.company.service.CompanyService;
import com.timviecnhanh.job.job.risk.JobRiskEvaluator;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Objects;

/**
 * Triển khai nghiệp vụ hồ sơ doanh nghiệp và quy trình xác minh pháp nhân (FR-06 / UC-04).
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class CompanyServiceImpl implements CompanyService {

    private final CompanyRepository companyRepository;
    private final CompanyMapper companyMapper;
    private final JobRiskEvaluator jobRiskEvaluator;

    @Override
    @Transactional
    public CompanyResponse createMyCompany(Long ownerUserId, UpsertCompanyRequest request) {
        if (companyRepository.existsByOwnerUserId(ownerUserId)) {
            throw new BusinessException(
                    ErrorCode.CONFLICT,
                    "Tài khoản nhà tuyển dụng này đã có hồ sơ doanh nghiệp, vui lòng sử dụng API cập nhật");
        }

        String taxCode = blankToNull(request.taxCode());
        if (taxCode != null && companyRepository.existsByTaxCode(taxCode)) {
            throw new BusinessException(ErrorCode.CONFLICT, "Mã số thuế '" + taxCode + "' đã được đăng ký bởi doanh nghiệp khác");
        }

        Company company = Company.builder()
                .ownerUserId(ownerUserId)
                .name(request.name().trim())
                .taxCode(taxCode)
                .website(blankToNull(request.website()))
                .logoUrl(blankToNull(request.logoUrl()))
                .industry(blankToNull(request.industry()))
                .companySize(blankToNull(request.companySize()))
                .address(blankToNull(request.address()))
                .description(blankToNull(request.description()))
                .verificationStatus(VerificationStatus.UNVERIFIED)
                .build();

        return companyMapper.toResponse(companyRepository.save(company));
    }

    @Override
    @Transactional(readOnly = true)
    public CompanyResponse getMyCompany(Long ownerUserId) {
        return companyMapper.toResponse(findMyCompanyOrThrow(ownerUserId));
    }

    @Override
    @Transactional
    public CompanyResponse updateMyCompany(Long ownerUserId, UpsertCompanyRequest request) {
        Company existing = findMyCompanyOrThrow(ownerUserId);

        String newName = request.name().trim();
        String newTaxCode = blankToNull(request.taxCode());
        if (newTaxCode != null && companyRepository.existsByTaxCodeAndIdNot(newTaxCode, existing.getId())) {
            throw new BusinessException(ErrorCode.CONFLICT, "Mã số thuế '" + newTaxCode + "' đã thuộc về doanh nghiệp khác");
        }

        // Bảo mật: nếu công ty đã VERIFIED nhưng thay đổi tên pháp nhân hoặc mã số thuế
        // thì tự động đưa về PENDING để Admin xác minh lại, chống mạo danh pháp nhân.
        boolean legalIdentityChanged = !Objects.equals(existing.getName(), newName)
                || !Objects.equals(existing.getTaxCode(), newTaxCode);
        if (existing.isVerified() && legalIdentityChanged) {
            log.info("Công ty id={} thay đổi thông tin pháp nhân sau khi VERIFIED -> chuyển về PENDING để duyệt lại",
                    existing.getId());
            existing.setVerificationStatus(VerificationStatus.PENDING);
            existing.setVerifiedAt(null);
        }

        existing.setName(newName);
        existing.setTaxCode(newTaxCode);
        existing.setWebsite(blankToNull(request.website()));
        existing.setLogoUrl(blankToNull(request.logoUrl()));
        existing.setIndustry(blankToNull(request.industry()));
        existing.setCompanySize(blankToNull(request.companySize()));
        existing.setAddress(blankToNull(request.address()));
        existing.setDescription(blankToNull(request.description()));

        Company saved = companyRepository.save(existing);
        // Cập nhật lại chỉ báo rủi ro cho các JD của công ty khi thay đổi MST / website / trạng thái xác minh
        jobRiskEvaluator.recalculateForCompany(saved.getId());
        return companyMapper.toResponse(saved);
    }

    @Override
    @Transactional
    public CompanyResponse submitVerification(Long ownerUserId) {
        Company company = findMyCompanyOrThrow(ownerUserId);

        if (company.getVerificationStatus() == VerificationStatus.VERIFIED
                || company.getVerificationStatus() == VerificationStatus.PENDING) {
            throw new BusinessException(
                    ErrorCode.INVALID_STATE_TRANSITION,
                    "Doanh nghiệp đang ở trạng thái " + company.getVerificationStatus() + ", không thể gửi lại yêu cầu xác minh");
        }

        if (company.getTaxCode() == null || company.getTaxCode().isBlank()
                || company.getAddress() == null || company.getAddress().isBlank()) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    "Vui lòng bổ sung đầy đủ Mã số thuế và Địa chỉ trụ sở trước khi nộp yêu cầu xác minh");
        }

        company.setVerificationStatus(VerificationStatus.PENDING);
        return companyMapper.toResponse(companyRepository.save(company));
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<CompanyResponse> listCompaniesForAdmin(VerificationStatus status, int page, int size) {
        PageRequest pageable = PageRequest.of(
                PageResponse.sanitizePage(page),
                PageResponse.sanitizeSize(size),
                Sort.by(Sort.Direction.DESC, "createdAt"));

        Page<Company> result = (status != null)
                ? companyRepository.findAllByVerificationStatusOrderByCreatedAtDesc(status, pageable)
                : companyRepository.findAll(pageable);
        return PageResponse.from(result.map(companyMapper::toResponse));
    }

    @Override
    @Transactional
    public CompanyResponse verifyCompany(Long companyId, VerifyCompanyRequest request) {
        if (request.status() != VerificationStatus.VERIFIED && request.status() != VerificationStatus.REJECTED) {
            throw new BusinessException(
                    ErrorCode.INVALID_REQUEST,
                    "Admin chỉ được duyệt sang trạng thái VERIFIED hoặc REJECTED");
        }

        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> new BusinessException(
                        ErrorCode.COMPANY_NOT_FOUND,
                        "Không tìm thấy doanh nghiệp với id: " + companyId));

        company.setVerificationStatus(request.status());
        company.setVerifiedAt(request.status() == VerificationStatus.VERIFIED ? Instant.now() : null);

        Company saved = companyRepository.save(company);
        jobRiskEvaluator.recalculateForCompany(saved.getId());
        log.info("Admin cập nhật trạng thái xác minh công ty id={} -> {}", saved.getId(), saved.getVerificationStatus());
        return companyMapper.toResponse(saved);
    }

    private Company findMyCompanyOrThrow(Long ownerUserId) {
        return companyRepository.findByOwnerUserId(ownerUserId)
                .orElseThrow(() -> new BusinessException(
                        ErrorCode.COMPANY_NOT_FOUND,
                        "Bạn chưa khai báo hồ sơ doanh nghiệp"));
    }

    private String blankToNull(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }
}
