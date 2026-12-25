package com.timviecnhanh.job.job.risk.rules;

import com.timviecnhanh.job.job.risk.JobRiskContext;
import com.timviecnhanh.job.job.risk.JobRiskRule;
import com.timviecnhanh.job.job.risk.RiskFinding;
import org.springframework.stereotype.Component;

import java.util.Optional;

/**
 * Quy tắc 2 (+1 điểm): Doanh nghiệp chưa khai báo mã số thuế để đối chiếu.
 */
@Component
public class MissingTaxCodeRiskRule implements JobRiskRule {

    @Override
    public Optional<RiskFinding> evaluate(JobRiskContext context) {
        if (context.company() == null || context.company().getTaxCode() == null || context.company().getTaxCode().isBlank()) {
            return Optional.of(new RiskFinding(
                    1,
                    "Hồ sơ doanh nghiệp chưa cung cấp mã số thuế để đối chiếu.",
                    "MISSING_TAX_CODE","CONTACT_AND_COMPANY_CONTEXT"));
        }
        return Optional.empty();
    }
}
