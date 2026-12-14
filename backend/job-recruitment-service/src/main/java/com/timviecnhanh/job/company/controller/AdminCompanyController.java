package com.timviecnhanh.job.company.controller;

import com.timviecnhanh.job.common.dto.ApiResponse;
import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.company.dto.request.VerifyCompanyRequest;
import com.timviecnhanh.job.company.dto.response.CompanyResponse;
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
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.ok(companyService.listCompaniesForAdmin(status, page, size));
    }

    @PatchMapping("/{id}/verification")
    public ApiResponse<CompanyResponse> verifyCompany(
            @PathVariable Long id,
            @Valid @RequestBody VerifyCompanyRequest request) {
        return ApiResponse.ok("Cập nhật trạng thái xác minh doanh nghiệp thành công",
                companyService.verifyCompany(id, request));
    }
}
