package com.timviecnhanh.job.job.risk;

import com.timviecnhanh.job.company.entity.Company;
import com.timviecnhanh.job.job.entity.Job;

/**
 * Ngữ cảnh đầu vào để các quy tắc chỉ báo rủi ro đánh giá một tin tuyển dụng (FR-05).
 */
public record JobRiskContext(
        Job job,
        Company company,
        long openReportCount
) {
}
