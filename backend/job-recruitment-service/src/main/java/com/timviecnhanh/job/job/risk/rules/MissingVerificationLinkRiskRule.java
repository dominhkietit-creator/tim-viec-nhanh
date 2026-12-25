package com.timviecnhanh.job.job.risk.rules;

import com.timviecnhanh.job.job.risk.JobRiskContext;
import com.timviecnhanh.job.job.risk.JobRiskRule;
import com.timviecnhanh.job.job.risk.RiskFinding;
import org.springframework.stereotype.Component;

import java.util.Optional;

/**
 * Quy tắc 3 (+1 điểm): Thiếu cả website chính thức của công ty lẫn đường dẫn nguồn kiểm chứng JD.
 */
@Component
public class MissingVerificationLinkRiskRule implements JobRiskRule {

    @Override
    public Optional<RiskFinding> evaluate(JobRiskContext context) {
        boolean hasWebsite = context.company() != null
                && context.company().getWebsite() != null
                && !context.company().getWebsite().isBlank();
        boolean hasSourceUrl = context.job() != null
                && context.job().getSourceUrl() != null
                && !context.job().getSourceUrl().isBlank();

        if (!hasWebsite && !hasSourceUrl) {
            return Optional.of(new RiskFinding(
                    1,
                    "Tin tuyển dụng chưa có website chính thức hoặc đường dẫn nguồn để kiểm chứng.",
                    "MISSING_VERIFICATION_LINK","CONTACT_AND_COMPANY_CONTEXT"));
        }
        return Optional.empty();
    }
}
