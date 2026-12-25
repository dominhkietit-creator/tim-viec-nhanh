package com.timviecnhanh.job.job.risk.rules;

import com.timviecnhanh.job.job.risk.JobRiskContext;
import com.timviecnhanh.job.job.risk.JobRiskRule;
import com.timviecnhanh.job.job.risk.RiskFinding;
import org.springframework.stereotype.Component;

import java.util.Optional;

/**
 * Quy tắc 7 (+2 điểm): Tin tuyển dụng đang có nhiều báo cáo chờ xử lý (>= 2 báo cáo OPEN).
 */
@Component
public class MultipleOpenReportsRiskRule implements JobRiskRule {

    private static final long OPEN_REPORT_THRESHOLD = 2L;

    @Override
    public Optional<RiskFinding> evaluate(JobRiskContext context) {
        if (context.openReportCount() >= OPEN_REPORT_THRESHOLD) {
            return Optional.of(new RiskFinding(
                    2,
                    "Tin tuyển dụng đang có nhiều phản ánh từ người dùng chờ quản trị viên kiểm tra.",
                    "MULTIPLE_OPEN_REPORTS","COMMUNITY_REPORT"));
        }
        return Optional.empty();
    }
}
