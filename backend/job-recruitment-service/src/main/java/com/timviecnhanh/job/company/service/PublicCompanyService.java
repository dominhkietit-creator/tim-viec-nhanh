package com.timviecnhanh.job.company.service;

import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.common.exception.ErrorCode;
import com.timviecnhanh.job.company.dto.response.PublicCompanyDetailResponse;
import com.timviecnhanh.job.company.dto.response.PublicCompanyResponse;
import com.timviecnhanh.job.company.entity.Company;
import com.timviecnhanh.job.company.repository.CompanyRepository;
import com.timviecnhanh.job.job.dto.response.JobResponse;
import com.timviecnhanh.job.job.dto.response.PublicJobResponse;
import com.timviecnhanh.job.job.enums.JobStatus;
import com.timviecnhanh.job.job.service.JobQueryService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

@Service
@RequiredArgsConstructor
public class PublicCompanyService {
    private final CompanyRepository companyRepository;
    private final JobQueryService jobQueryService;

    @Transactional(readOnly = true)
    public PageResponse<PublicCompanyResponse> search(
            String keyword, String industry, int page, int size) {
        String normalizedKeyword = normalize(keyword);
        String normalizedIndustry = normalize(industry);
        if ((normalizedKeyword != null && normalizedKeyword.length() > 200)
                || (normalizedIndustry != null && normalizedIndustry.length() > 120)) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR,
                    "Từ khóa hoặc ngành nghề vượt quá độ dài cho phép");
        }

        var companies = companyRepository.searchPublicCompanies(
                normalizedKeyword,
                normalizedIndustry,
                JobStatus.PUBLISHED,
                Instant.now(),
                PageRequest.of(
                        PageResponse.sanitizePage(page),
                        PageResponse.sanitizeSize(size)));
        return PageResponse.from(companies.map(PublicCompanyResponse::from));
    }

    @Transactional(readOnly = true)
    public PublicCompanyDetailResponse detail(Long companyId, int page, int size) {
        PageResponse<JobResponse> jobs = jobQueryService.searchPublishedJobsByCompany(companyId, page, size);
        if (jobs.getTotalElements() == 0) {
            throw new BusinessException(ErrorCode.COMPANY_NOT_FOUND);
        }
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> new BusinessException(ErrorCode.COMPANY_NOT_FOUND));
        return new PublicCompanyDetailResponse(
                PublicCompanyResponse.from(company),
                PublicJobResponse.pageFrom(jobs));
    }

    private String normalize(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
