package com.timviecnhanh.job.company.controller;

import com.timviecnhanh.job.common.dto.ApiResponse;
import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.company.dto.request.VerifyCompanyRequest;
import com.timviecnhanh.job.company.dto.response.CompanyResponse;
import com.timviecnhanh.job.company.dto.request.VerificationActionRequest;
import com.timviecnhanh.job.company.dto.response.CompanyVerificationHistoryResponse;
import com.timviecnhanh.job.common.security.CurrentUser;
import com.timviecnhanh.job.common.security.SecurityUtils;
import com.timviecnhanh.job.company.dto.response.CompanyVerificationStatsResponse;
import com.timviecnhanh.job.company.enums.VerificationStatus;
import com.timviecnhanh.job.company.enums.VerificationStatus;
import com.timviecnhanh.job.company.service.CompanyService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

/**
 * Bộ điều khiển dành cho Quản trị viên (ADMIN) duyệt xác minh pháp nhân doanh nghiệp (RBAC A4).
 */
@RestController
@RequestMapping("/api/admin/companies")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class AdminCompanyController {

    private final CompanyService companyService;

    @GetMapping
    public ApiResponse<PageResponse<CompanyResponse>> listCompanies(
            @RequestParam(required = false) VerificationStatus status,
            @RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.ok(companyService.listCompaniesForAdmin(status, keyword, page, size));
    }

    @GetMapping("/verification-stats")
    public ApiResponse<CompanyVerificationStatsResponse> verificationStats() {
        return ApiResponse.ok(companyService.getVerificationStats());
    }

    @PatchMapping("/{id}/verification")
    public ApiResponse<CompanyResponse> verifyCompany(
            @PathVariable Long id,
            @Valid @RequestBody VerifyCompanyRequest request) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Cập nhật trạng thái xác minh doanh nghiệp thành công",
                companyService.verifyCompany(id, user.userId(), request));
    }

    @PostMapping("/{id}/approve")
    public ApiResponse<CompanyResponse> approve(@PathVariable Long id) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        VerifyCompanyRequest request = new VerifyCompanyRequest(VerificationStatus.VERIFIED);
        return ApiResponse.ok("Đã phê duyệt hồ sơ xác minh",
                companyService.verifyCompany(id, user.userId(), request));
    }

    @PostMapping("/{id}/reject")
    public ApiResponse<CompanyResponse> reject(
            @PathVariable Long id,
            @Valid @RequestBody VerificationActionRequest request) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        VerifyCompanyRequest verifyRequest = new VerifyCompanyRequest(
                VerificationStatus.REJECTED, request.reason());
        return ApiResponse.ok("Đã từ chối hồ sơ xác minh",
                companyService.verifyCompany(id, user.userId(), verifyRequest));
    }

    @PostMapping("/{id}/request-documents")
    public ApiResponse<CompanyResponse> requestDocuments(
            @PathVariable Long id,
            @Valid @RequestBody VerificationActionRequest request) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Đã yêu cầu bổ sung tài liệu xác minh",
                companyService.requestAdditionalDocuments(id, user.userId(), request));
    }

    @PostMapping("/{id}/revoke")
    public ApiResponse<CompanyResponse> revoke(
            @PathVariable Long id,
            @Valid @RequestBody VerificationActionRequest request) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Đã thu hồi xác minh doanh nghiệp",
                companyService.revokeVerification(id, user.userId(), request));
    }

    @GetMapping("/{id}/verification-history")
    public ApiResponse<PageResponse<CompanyVerificationHistoryResponse>> verificationHistory(
            @PathVariable Long id,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.ok(companyService.listCompanyVerificationHistory(id, page, size));
    }
}
