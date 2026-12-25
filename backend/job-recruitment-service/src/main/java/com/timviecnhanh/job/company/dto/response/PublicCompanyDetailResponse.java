package com.timviecnhanh.job.company.dto.response;

import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.job.dto.response.PublicJobResponse;

public record PublicCompanyDetailResponse(
        PublicCompanyResponse company,
        PageResponse<PublicJobResponse> jobs
) {
}
