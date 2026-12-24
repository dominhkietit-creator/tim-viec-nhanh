package com.timviecnhanh.job.job.risk.rules;

import com.timviecnhanh.job.job.enums.JobLevel;
import com.timviecnhanh.job.job.risk.JobRiskContext;
import com.timviecnhanh.job.job.risk.JobRiskRule;
import com.timviecnhanh.job.job.risk.RiskFinding;
import org.springframework.stereotype.Component;

import java.util.Optional;

/**
 * Quy tắc 6 (+1 điểm): Mức lương tối đa của vị trí Thực tập sinh (INTERN) cao bất thường (> 15 triệu VNĐ).
 */
@Component
public class UnusualInternSalaryRiskRule implements JobRiskRule {

    private static final int INTERN_SALARY_THRESHOLD_VND = 15_000_000;

    @Override
    public Optional<RiskFinding> evaluate(JobRiskContext context) {
        if (context.job() != null
                && context.job().getLevel() == JobLevel.INTERN
                && context.job().getSalaryMax() != null
                && context.job().getSalaryMax() > INTERN_SALARY_THRESHOLD_VND) {
            return Optional.of(new RiskFinding(
                    1,
                    "Mức trợ cấp/lương vượt ngưỡng phổ biến của vị trí Thực tập sinh; ứng viên nên xác nhận rõ điều kiện chi trả.",
                    "UNREALISTIC_COMPENSATION","UNREALISTIC_COMPENSATION"));
        }
        return Optional.empty();
    }
}
