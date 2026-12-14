package com.timviecnhanh.job.company.service;

import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.company.dto.request.UpsertCompanyRequest;
import com.timviecnhanh.job.company.dto.request.VerifyCompanyRequest;
import com.timviecnhanh.job.company.dto.response.CompanyResponse;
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

    /**
     * Admin phê duyệt ({@code VERIFIED}) hoặc từ chối ({@code REJECTED}) xác minh doanh nghiệp.
     */
    CompanyResponse verifyCompany(Long companyId, VerifyCompanyRequest request);
}
