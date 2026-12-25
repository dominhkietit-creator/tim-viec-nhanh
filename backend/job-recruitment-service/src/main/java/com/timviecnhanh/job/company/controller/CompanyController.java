package com.timviecnhanh.job.company.controller;

import com.timviecnhanh.job.common.dto.ApiResponse;
import com.timviecnhanh.job.common.security.CurrentUser;
import com.timviecnhanh.job.common.security.SecurityUtils;
import com.timviecnhanh.job.company.dto.request.UpsertCompanyRequest;
import com.timviecnhanh.job.company.dto.response.CompanyResponse;
import com.timviecnhanh.job.company.dto.response.CompanyCompletenessResponse;
import com.timviecnhanh.job.company.dto.response.CompanyTrustSignalsResponse;
import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.company.dto.response.CompanyVerificationHistoryResponse;
import com.timviecnhanh.job.company.service.CompanyService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

/**
 * Bộ điều khiển dành cho Nhà tuyển dụng khai báo hồ sơ doanh nghiệp và nộp yêu cầu xác minh pháp nhân.
 */
@RestController
@RequestMapping("/api/companies")
@PreAuthorize("hasRole('RECRUITER')")
@RequiredArgsConstructor
public class CompanyController {

    private final CompanyService companyService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<CompanyResponse> createMyCompany(@Valid @RequestBody UpsertCompanyRequest request) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Tạo hồ sơ doanh nghiệp thành công",
                companyService.createMyCompany(user.userId(), request));
    }

    @GetMapping("/me")
    public ApiResponse<CompanyResponse> getMyCompany() {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(companyService.getMyCompany(user.userId()));
    }

    @PutMapping("/me")
    public ApiResponse<CompanyResponse> updateMyCompany(@Valid @RequestBody UpsertCompanyRequest request) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Cập nhật hồ sơ doanh nghiệp thành công",
                companyService.updateMyCompany(user.userId(), request));
    }

    @PostMapping("/me/verification")
    public ApiResponse<CompanyResponse> submitVerification() {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Đã gửi yêu cầu xác minh pháp nhân doanh nghiệp",
                companyService.submitVerification(user.userId()));
    }

    @PostMapping("/me/verification/resubmit")
    public ApiResponse<CompanyResponse> resubmitVerification() {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Đã gửi lại hồ sơ xác minh",
                companyService.resubmitVerification(user.userId()));
    }

    @GetMapping("/me/verification-history")
    public ApiResponse<PageResponse<CompanyVerificationHistoryResponse>> verificationHistory(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(companyService.listMyVerificationHistory(user.userId(), page, size));
    }

    @GetMapping("/me/profile-completeness")
    public ApiResponse<CompanyCompletenessResponse> profileCompleteness() {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(companyService.getProfileCompleteness(user.userId()));
    }

    @GetMapping("/me/trust-signals")
    public ApiResponse<CompanyTrustSignalsResponse> trustSignals() {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(companyService.getTrustSignals(user.userId()));
    }
}
