package com.timviecnhanh.job.company.service;

import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.company.dto.request.UpsertCompanyRequest;
import com.timviecnhanh.job.company.dto.request.VerifyCompanyRequest;
import com.timviecnhanh.job.company.dto.request.VerificationActionRequest;
import com.timviecnhanh.job.company.dto.response.CompanyResponse;
import com.timviecnhanh.job.company.dto.response.CompanyCompletenessResponse;
import com.timviecnhanh.job.company.dto.response.CompanyTrustSignalsResponse;
import com.timviecnhanh.job.company.dto.response.CompanyVerificationStatsResponse;
import com.timviecnhanh.job.company.dto.response.CompanyVerificationHistoryResponse;
import com.timviecnhanh.job.company.enums.VerificationStatus;

/**
 * Giao diện nghiệp vụ quản lý hồ sơ doanh nghiệp và xác minh pháp nhân (FR-06 / RBAC A3 & A4).
 */
public interface CompanyService {

    CompanyResponse createMyCompany(Long ownerUserId, UpsertCompanyRequest request);

    CompanyResponse getMyCompany(Long ownerUserId);

    CompanyResponse updateMyCompany(Long ownerUserId, UpsertCompanyRequest request);

    /**
     * Nộp hồ sơ yêu cầu Admin xác minh pháp nhân doanh nghiệp ({@code UNVERIFIED/REJECTED -> PENDING}).
     */
    CompanyResponse submitVerification(Long ownerUserId);

    /**
     * Danh sách doanh nghiệp phục vụ Admin duyệt xác minh (hỗ trợ lọc theo trạng thái & phân trang).
     */
    PageResponse<CompanyResponse> listCompaniesForAdmin(VerificationStatus status, int page, int size);

    default PageResponse<CompanyResponse> listCompaniesForAdmin(
            VerificationStatus status, String keyword, int page, int size) {
        return listCompaniesForAdmin(status, page, size);
    }

    /**
     * Admin phê duyệt ({@code VERIFIED}) hoặc từ chối ({@code REJECTED}) xác minh doanh nghiệp.
     */
    CompanyResponse verifyCompany(Long companyId, VerifyCompanyRequest request);

    CompanyResponse verifyCompany(Long companyId, Long actorUserId, VerifyCompanyRequest request);

    CompanyResponse requestAdditionalDocuments(Long companyId, Long actorUserId, VerificationActionRequest request);

    CompanyResponse revokeVerification(Long companyId, Long actorUserId, VerificationActionRequest request);

    CompanyResponse resubmitVerification(Long ownerUserId);

    PageResponse<CompanyVerificationHistoryResponse> listMyVerificationHistory(Long ownerUserId, int page, int size);

    PageResponse<CompanyVerificationHistoryResponse> listCompanyVerificationHistory(Long companyId, int page, int size);

    CompanyCompletenessResponse getProfileCompleteness(Long ownerUserId);

    CompanyTrustSignalsResponse getTrustSignals(Long ownerUserId);

    CompanyVerificationStatsResponse getVerificationStats();
}
