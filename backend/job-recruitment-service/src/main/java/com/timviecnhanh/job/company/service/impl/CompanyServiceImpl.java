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
import com.timviecnhanh.job.company.repository.CompanyAssetRepository;
import com.timviecnhanh.job.company.repository.CompanyVerificationHistoryRepository;
import com.timviecnhanh.job.company.entity.CompanyVerificationHistory;
import com.timviecnhanh.job.company.enums.VerificationAction;
import com.timviecnhanh.job.company.dto.request.VerificationActionRequest;
import com.timviecnhanh.job.company.dto.response.CompanyVerificationHistoryResponse;
import com.timviecnhanh.job.company.dto.response.CompanyCompletenessResponse;
import com.timviecnhanh.job.company.dto.response.CompanyTrustSignalsResponse;
import com.timviecnhanh.job.company.dto.response.CompanyVerificationStatsResponse;
import com.timviecnhanh.job.job.repository.JobRepository;
import com.timviecnhanh.job.report.repository.JobReportRepository;
import com.timviecnhanh.job.report.enums.ReportStatus;
import com.timviecnhanh.job.job.enums.JobStatus;
import com.timviecnhanh.job.company.enums.CompanyAssetKind;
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
import java.util.ArrayList;
import java.util.List;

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
    private final CompanyAssetRepository companyAssetRepository;
    private final CompanyVerificationHistoryRepository verificationHistoryRepository;
    private final JobRepository jobRepository;
    private final JobReportRepository jobReportRepository;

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
                .coverImageUrl(blankToNull(request.coverImageUrl()))
                .industry(blankToNull(request.industry()))
                .companySize(blankToNull(request.companySize()))
                .address(blankToNull(request.address()))
                .description(blankToNull(request.description()))
                .cultureDescription(blankToNull(request.cultureDescription()))
                .benefitsDescription(blankToNull(request.benefitsDescription()))
                .representativeName(blankToNull(request.representativeName()))
                .representativeTitle(blankToNull(request.representativeTitle()))
                .recruitmentContactName(blankToNull(request.recruitmentContactName()))
                .recruitmentContactEmail(blankToNull(request.recruitmentContactEmail()))
                .recruitmentContactPhone(blankToNull(request.recruitmentContactPhone()))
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
            recordHistory(existing, ownerUserId, "RECRUITER", VerificationStatus.VERIFIED,
                    VerificationStatus.PENDING, VerificationAction.SUBMITTED,
                    "Thay đổi tên pháp lý hoặc mã số thuế sau khi xác minh",
                    "Hồ sơ cần được xem xét lại");
        }

        existing.setName(newName);
        existing.setTaxCode(newTaxCode);
        existing.setWebsite(blankToNull(request.website()));
        existing.setLogoUrl(blankToNull(request.logoUrl()));
        existing.setCoverImageUrl(blankToNull(request.coverImageUrl()));
        existing.setIndustry(blankToNull(request.industry()));
        existing.setCompanySize(blankToNull(request.companySize()));
        existing.setAddress(blankToNull(request.address()));
        existing.setDescription(blankToNull(request.description()));
        existing.setCultureDescription(blankToNull(request.cultureDescription()));
        existing.setBenefitsDescription(blankToNull(request.benefitsDescription()));
        existing.setRepresentativeName(blankToNull(request.representativeName()));
        existing.setRepresentativeTitle(blankToNull(request.representativeTitle()));
        existing.setRecruitmentContactName(blankToNull(request.recruitmentContactName()));
        existing.setRecruitmentContactEmail(blankToNull(request.recruitmentContactEmail()));
        existing.setRecruitmentContactPhone(blankToNull(request.recruitmentContactPhone()));

        Company saved = companyRepository.save(existing);
        // Cập nhật lại chỉ báo rủi ro cho các JD của công ty khi thay đổi MST / website / trạng thái xác minh
        jobRiskEvaluator.recalculateForCompany(saved.getId());
        return companyMapper.toResponse(saved);
    }

    @Override
    @Transactional
    public CompanyResponse submitVerification(Long ownerUserId) {
        Company company = findMyCompanyOrThrow(ownerUserId);
        VerificationStatus fromStatus = company.getVerificationStatus();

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

        if (!companyAssetRepository.existsByCompanyIdAndKind(company.getId(), CompanyAssetKind.VERIFICATION_DOCUMENT)) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR,
                    "Vui lòng tải lên ít nhất một tài liệu PDF xác minh doanh nghiệp trước khi gửi hồ sơ");
        }

        company.setVerificationStatus(VerificationStatus.PENDING);
        company.setVerificationRejectionReason(null);
        Company saved = companyRepository.save(company);
        recordHistory(saved, ownerUserId, "RECRUITER", fromStatus,
                VerificationStatus.PENDING, VerificationAction.SUBMITTED, null,
                "Recruiter gửi yêu cầu xác minh");
        return companyMapper.toResponse(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<CompanyResponse> listCompaniesForAdmin(VerificationStatus status, int page, int size) {
        return listCompaniesForAdmin(status, null, page, size);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<CompanyResponse> listCompaniesForAdmin(
            VerificationStatus status, String keyword, int page, int size) {
        PageRequest pageable = PageRequest.of(
                PageResponse.sanitizePage(page),
                PageResponse.sanitizeSize(size),
                Sort.by(Sort.Direction.DESC, "createdAt", "id"));
        String normalized=keyword==null?"":keyword.trim();
        if(normalized.length()>200) normalized=normalized.substring(0,200);
        String escaped=normalized.isEmpty()?null:
                normalized.toLowerCase(java.util.Locale.ROOT).replace("\\","\\\\").replace("%","\\%").replace("_","\\_");
        String normalizedKeyword=escaped==null?null:"%"+escaped+"%";
        Page<Company> result=companyRepository.searchAdminCompanies(
                status, normalizedKeyword, pageable);
        return PageResponse.from(result.map(companyMapper::toResponse));
    }

    @Override
    @Transactional
    public CompanyResponse verifyCompany(Long companyId, VerifyCompanyRequest request) {
        return verifyCompany(companyId, null, request);
    }

    @Override
    @Transactional
    public CompanyResponse verifyCompany(Long companyId, Long actorUserId, VerifyCompanyRequest request) {
        if (request.status() != VerificationStatus.VERIFIED && request.status() != VerificationStatus.REJECTED) {
            throw new BusinessException(
                    ErrorCode.INVALID_REQUEST,
                    "Admin chỉ được duyệt sang trạng thái VERIFIED hoặc REJECTED");
        }

        if (request.status() == VerificationStatus.REJECTED
                && (request.rejectionReason() == null || request.rejectionReason().isBlank())) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "Cần ghi rõ lý do từ chối để doanh nghiệp bổ sung hồ sơ");
        }

        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> new BusinessException(
                        ErrorCode.COMPANY_NOT_FOUND,
                        "Không tìm thấy doanh nghiệp với id: " + companyId));

        VerificationStatus fromStatus = company.getVerificationStatus();
        if (fromStatus != VerificationStatus.PENDING
                && fromStatus != VerificationStatus.NEEDS_ADDITIONAL_DOCUMENTS) {
            throw new BusinessException(ErrorCode.INVALID_STATE_TRANSITION,
                    "Chỉ phê duyệt hoặc từ chối hồ sơ đang ở trạng thái PENDING hoặc NEEDS_ADDITIONAL_DOCUMENTS");
        }
        company.setVerificationStatus(request.status());
        company.setVerifiedAt(request.status() == VerificationStatus.VERIFIED ? Instant.now() : null);
        company.setVerificationRejectionReason(request.status() == VerificationStatus.REJECTED
                ? blankToNull(request.rejectionReason()) : null);

        Company saved = companyRepository.save(company);
        jobRiskEvaluator.recalculateForCompany(saved.getId());
        recordHistory(saved, actorUserId, "ADMIN", fromStatus, request.status(),
                request.status() == VerificationStatus.VERIFIED
                        ? VerificationAction.APPROVED : VerificationAction.REJECTED,
                request.rejectionReason(), null);
        log.info("Admin cập nhật trạng thái xác minh công ty id={} -> {}", saved.getId(), saved.getVerificationStatus());
        return companyMapper.toResponse(saved);
    }

    @Override
    @Transactional
    public CompanyResponse requestAdditionalDocuments(Long companyId, Long actorUserId, VerificationActionRequest request) {
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> new BusinessException(ErrorCode.COMPANY_NOT_FOUND));
        if (company.getVerificationStatus() != VerificationStatus.PENDING) {
            throw new BusinessException(ErrorCode.INVALID_STATE_TRANSITION,
                    "Chỉ yêu cầu bổ sung tài liệu cho hồ sơ đang chờ xác minh");
        }
        VerificationStatus fromStatus = company.getVerificationStatus();
        company.setVerificationStatus(VerificationStatus.NEEDS_ADDITIONAL_DOCUMENTS);
        company.setVerificationRejectionReason(blankToNull(request.reason()));
        Company saved = companyRepository.save(company);
        recordHistory(saved, actorUserId, "ADMIN", fromStatus, saved.getVerificationStatus(),
                VerificationAction.ADDITIONAL_DOCUMENTS_REQUESTED, request.reason(), request.note());
        jobRiskEvaluator.recalculateForCompany(saved.getId());
        return companyMapper.toResponse(saved);
    }

    @Override
    @Transactional
    public CompanyResponse revokeVerification(Long companyId, Long actorUserId, VerificationActionRequest request) {
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> new BusinessException(ErrorCode.COMPANY_NOT_FOUND));
        if (company.getVerificationStatus() != VerificationStatus.VERIFIED) {
            throw new BusinessException(ErrorCode.INVALID_STATE_TRANSITION,
                    "Chỉ thu hồi doanh nghiệp đang ở trạng thái VERIFIED");
        }
        VerificationStatus fromStatus = company.getVerificationStatus();
        company.setVerificationStatus(VerificationStatus.REJECTED);
        company.setVerifiedAt(null);
        company.setVerificationRejectionReason(blankToNull(request.reason()));
        Company saved = companyRepository.save(company);
        recordHistory(saved, actorUserId, "ADMIN", fromStatus, saved.getVerificationStatus(),
                VerificationAction.REVOKED, request.reason(), request.note());
        jobRiskEvaluator.recalculateForCompany(saved.getId());
        return companyMapper.toResponse(saved);
    }

    @Override
    @Transactional
    public CompanyResponse resubmitVerification(Long ownerUserId) {
        Company company = findMyCompanyOrThrow(ownerUserId);
        if (company.getVerificationStatus() != VerificationStatus.NEEDS_ADDITIONAL_DOCUMENTS
                && company.getVerificationStatus() != VerificationStatus.REJECTED) {
            throw new BusinessException(ErrorCode.INVALID_STATE_TRANSITION,
                    "Chỉ gửi lại hồ sơ khi trạng thái NEEDS_ADDITIONAL_DOCUMENTS hoặc REJECTED");
        }
        if (company.getTaxCode() == null || company.getTaxCode().isBlank()
                || company.getAddress() == null || company.getAddress().isBlank()) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR,
                    "Vui lòng bổ sung Mã số thuế và Địa chỉ trụ sở");
        }
        if (!companyAssetRepository.existsByCompanyIdAndKind(company.getId(), CompanyAssetKind.VERIFICATION_DOCUMENT)) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR,
                    "Cần ít nhất một tài liệu PDF xác minh");
        }
        VerificationStatus fromStatus = company.getVerificationStatus();
        company.setVerificationStatus(VerificationStatus.PENDING);
        company.setVerificationRejectionReason(null);
        Company saved = companyRepository.save(company);
        recordHistory(saved, ownerUserId, "RECRUITER", fromStatus, VerificationStatus.PENDING,
                VerificationAction.RESUBMITTED, null, "Recruiter gửi lại hồ sơ bổ sung");
        return companyMapper.toResponse(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<CompanyVerificationHistoryResponse> listMyVerificationHistory(
            Long ownerUserId, int page, int size) {
        Company company = findMyCompanyOrThrow(ownerUserId);
        return listVerificationHistory(company.getId(), page, size, false);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<CompanyVerificationHistoryResponse> listCompanyVerificationHistory(
            Long companyId, int page, int size) {
        return listVerificationHistory(companyId, page, size, true);
    }

    private PageResponse<CompanyVerificationHistoryResponse> listVerificationHistory(
            Long companyId, int page, int size, boolean includeAdminNotes) {
        PageRequest pageable = PageRequest.of(
                PageResponse.sanitizePage(page),
                PageResponse.sanitizeSize(size));
        return PageResponse.from(verificationHistoryRepository
                .findAllByCompanyIdOrderByCreatedAtDesc(companyId, pageable)
                .map(history -> toHistoryResponse(history, includeAdminNotes)));
    }

    private void recordHistory(Company company, Long actorUserId, String actorRole,
                               VerificationStatus fromStatus, VerificationStatus toStatus,
                               VerificationAction action, String reason, String note) {
        if (verificationHistoryRepository == null) return;
        verificationHistoryRepository.save(CompanyVerificationHistory.builder()
                .companyId(company.getId())
                .fromStatus(fromStatus)
                .toStatus(toStatus)
                .action(action)
                .actorUserId(actorUserId)
                .actorRole(actorRole)
                .reason(blankToNull(reason))
                .note(blankToNull(note))
                .build());
    }

    private CompanyVerificationHistoryResponse toHistoryResponse(
            CompanyVerificationHistory history, boolean includeAdminNotes) {
        return new CompanyVerificationHistoryResponse(
                history.getId(), history.getCompanyId(), history.getFromStatus(), history.getToStatus(),
                history.getAction(), history.getActorUserId(), history.getActorRole(),
                history.getReason(), includeAdminNotes ? history.getNote() : null, history.getCreatedAt());
    }

    @Override
    @Transactional(readOnly = true)
    public CompanyCompletenessResponse getProfileCompleteness(Long ownerUserId) {
        Company company = findMyCompanyOrThrow(ownerUserId);
        List<String> completed = new ArrayList<>();
        List<String> missing = new ArrayList<>();
        List<String> requiredMissing = new ArrayList<>();
        List<String> actions = new ArrayList<>();

        addField(completed, missing, "Tên doanh nghiệp", company.getName());
        addField(completed, missing, "Mã số thuế", company.getTaxCode());
        addField(completed, missing, "Địa chỉ", company.getAddress());
        addField(completed, missing, "Ngành nghề", company.getIndustry());
        addField(completed, missing, "Logo", company.getLogoUrl());
        addField(completed, missing, "Ảnh bìa", company.getCoverImageUrl());
        addField(completed, missing, "Giới thiệu", company.getDescription());
        addField(completed, missing, "Văn hóa", company.getCultureDescription());
        addField(completed, missing, "Phúc lợi", company.getBenefitsDescription());
        addField(completed, missing, "Website", company.getWebsite());
        addField(completed, missing, "Quy mô", company.getCompanySize());
        addField(completed, missing, "Liên hệ tuyển dụng",
                company.getRecruitmentContactEmail() != null ? company.getRecruitmentContactEmail()
                        : company.getRecruitmentContactPhone());

        if (company.getName() == null || company.getName().isBlank()) requiredMissing.add("Tên doanh nghiệp");
        if (company.getTaxCode() == null || company.getTaxCode().isBlank()) requiredMissing.add("Mã số thuế");
        if (company.getAddress() == null || company.getAddress().isBlank()) requiredMissing.add("Địa chỉ");
        if (!companyAssetRepository.existsByCompanyIdAndKind(company.getId(), CompanyAssetKind.VERIFICATION_DOCUMENT))
            requiredMissing.add("Tài liệu xác minh");

        if (!requiredMissing.isEmpty()) actions.add("Hoàn thiện các trường bắt buộc và tải tài liệu xác minh.");
        if (missing.stream().anyMatch(value -> value.equals("Logo") || value.equals("Ảnh bìa")))
            actions.add("Bổ sung nhận diện thương hiệu để hồ sơ chuyên nghiệp hơn.");
        if (missing.contains("Giới thiệu") || missing.contains("Văn hóa") || missing.contains("Phúc lợi"))
            actions.add("Bổ sung thông tin Employer Branding.");

        int percent = completed.isEmpty() ? 0 : (int) Math.round(completed.size() * 100.0 / 12);
        return new CompanyCompletenessResponse(percent, completed, missing, requiredMissing, actions);
    }

    @Override
    @Transactional(readOnly = true)
    public CompanyTrustSignalsResponse getTrustSignals(Long ownerUserId) {
        Company company = findMyCompanyOrThrow(ownerUserId);
        long rejected = verificationHistoryRepository.countByCompanyIdAndAction(
                company.getId(), VerificationAction.REJECTED);
        long revoked = verificationHistoryRepository.countByCompanyIdAndAction(
                company.getId(), VerificationAction.REVOKED);
        List<com.timviecnhanh.job.job.entity.Job> jobs =
                jobRepository.findAllByCompanyId(company.getId());
        long hiddenOrRejected = jobs.stream()
                .filter(job -> job.getStatus() == JobStatus.HIDDEN
                        || job.getStatus() == JobStatus.CLOSED)
                .count();
        long openReports = jobReportRepository.countByCompanyIdAndStatus(company.getId(), ReportStatus.OPEN);
        CompanyCompletenessResponse completeness = getProfileCompleteness(ownerUserId);
        List<String> reasons = new ArrayList<>();
        if (company.getVerificationStatus() != VerificationStatus.VERIFIED)
            reasons.add("Doanh nghiệp chưa ở trạng thái VERIFIED.");
        if (rejected > 0) reasons.add("Hồ sơ đã từng bị từ chối.");
        if (revoked > 0) reasons.add("Xác minh đã từng bị thu hồi.");
        if (hiddenOrRejected > 0) reasons.add("Có tin tuyển dụng bị ẩn hoặc đã đóng.");
        if (openReports > 0) reasons.add("Có báo cáo vi phạm đang mở.");
        boolean critical = revoked > 0 || openReports > 0;
        return new CompanyTrustSignalsResponse(
                company.getVerificationStatus().name(),
                company.getVerifiedAt(),
                rejected,
                revoked,
                hiddenOrRejected,
                openReports,
                completeness.completionPercent(),
                reasons,
                critical);
    }

    @Override
    @Transactional(readOnly = true)
    public CompanyVerificationStatsResponse getVerificationStats() {
        return new CompanyVerificationStatsResponse(
                companyRepository.countByVerificationStatus(VerificationStatus.PENDING),
                companyRepository.countByVerificationStatus(VerificationStatus.NEEDS_ADDITIONAL_DOCUMENTS),
                companyRepository.countByVerificationStatus(VerificationStatus.VERIFIED),
                companyRepository.countByVerificationStatus(VerificationStatus.REJECTED),
                verificationHistoryRepository.countByAction(VerificationAction.REVOKED),
                companyRepository.countByVerificationStatus(VerificationStatus.UNVERIFIED));
    }

    private void addField(List<String> completed, List<String> missing, String label, String value) {
        if (value != null && !value.isBlank()) completed.add(label);
        else missing.add(label);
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
