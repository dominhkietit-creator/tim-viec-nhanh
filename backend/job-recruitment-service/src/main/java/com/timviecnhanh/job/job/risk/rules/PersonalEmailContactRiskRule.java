package com.timviecnhanh.job.job.risk.rules;

import com.timviecnhanh.job.job.risk.JobRiskContext;
import com.timviecnhanh.job.job.risk.JobRiskRule;
import com.timviecnhanh.job.job.risk.RiskFinding;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Locale;
import java.util.Optional;

/**
 * Quy tắc 5 (+1 điểm): Liên hệ trong nội dung JD sử dụng email cá nhân thay vì tên miền công ty.
 */
@Component
public class PersonalEmailContactRiskRule implements JobRiskRule {

    private static final List<String> PERSONAL_DOMAINS = List.of("@gmail.com", "@yahoo.com", "@hotmail.com");

    @Override
    public Optional<RiskFinding> evaluate(JobRiskContext context) {
        if (context.job() == null) {
            return Optional.empty();
        }
        String combined = (nullSafe(context.job().getDescription()) + " "
                + nullSafe(context.job().getRequirements())).toLowerCase(Locale.ROOT);

        for (String domain : PERSONAL_DOMAINS) {
            if (combined.contains(domain)) {
                return Optional.of(new RiskFinding(
                        1,
                        "Thông tin liên hệ trong bài đăng sử dụng hộp thư cá nhân thay vì tên miền doanh nghiệp.",
                        "PERSONAL_EMAIL_CONTACT","CONTACT_AND_COMPANY_CONTEXT"));
            }
        }
        return Optional.empty();
    }

    private String nullSafe(String s) {
        return s == null ? "" : s;
    }
}
