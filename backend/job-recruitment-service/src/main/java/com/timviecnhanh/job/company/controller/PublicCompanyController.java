package com.timviecnhanh.job.company.controller;

import com.timviecnhanh.job.common.dto.ApiResponse;
import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.company.dto.response.PublicCompanyDetailResponse;
import com.timviecnhanh.job.company.dto.response.PublicCompanyResponse;
import com.timviecnhanh.job.company.service.PublicCompanyService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/companies/public")
@RequiredArgsConstructor
public class PublicCompanyController {
    private final PublicCompanyService companyService;

    @GetMapping
    public ApiResponse<PageResponse<PublicCompanyResponse>> search(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String industry,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.ok(companyService.search(keyword, industry, page, size));
    }

    @GetMapping("/{companyId}")
    public ApiResponse<PublicCompanyDetailResponse> detail(
            @PathVariable Long companyId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.ok(companyService.detail(companyId, page, size));
    }
}
