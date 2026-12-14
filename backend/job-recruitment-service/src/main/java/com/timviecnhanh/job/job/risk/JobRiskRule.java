package com.timviecnhanh.job.job.risk;

import java.util.Optional;

/**
 * Giao diện cho từng quy tắc đánh giá chỉ báo rủi ro độc lập (FR-05).
 * Áp dụng nguyên lý Open-Closed: có thể thêm hoặc tắt bớt rule bằng Spring Bean mà không sửa bộ chấm điểm lõi.
 */
public interface JobRiskRule {

    Optional<RiskFinding> evaluate(JobRiskContext context);
}
