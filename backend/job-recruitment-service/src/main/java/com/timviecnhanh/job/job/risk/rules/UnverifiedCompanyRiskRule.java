package com.timviecnhanh.job.job.risk.rules;

import com.timviecnhanh.job.company.enums.VerificationStatus;
import com.timviecnhanh.job.job.risk.JobRiskContext;
import com.timviecnhanh.job.job.risk.JobRiskRule;
import com.timviecnhanh.job.job.risk.RiskFinding;
import org.springframework.stereotype.Component;

import java.util.Optional;

/**
 * Quy tắc 1 (+2 điểm): Doanh nghiệp chưa hoàn tất xác minh pháp nhân trên hệ thống.
 */
@Component
public class UnverifiedCompanyRiskRule implements JobRiskRule {

    @Override
    public Optional<RiskFinding> evaluate(JobRiskContext context) {
        if (context.company() == null || context.company().getVerificationStatus() != VerificationStatus.VERIFIED) {
            return Optional.of(new RiskFinding(
                    2,
                    "Doanh nghiệp chưa hoàn tất xác minh pháp nhân trên hệ thống.",
                    "COMPANY_UNVERIFIED","CONTACT_AND_COMPANY_CONTEXT"));
        }
        return Optional.empty();
    }
}
