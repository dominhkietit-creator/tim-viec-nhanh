package com.timviecnhanh.job.job.risk.rules;

import com.timviecnhanh.job.job.risk.*;
import org.springframework.stereotype.Component;
import java.util.Optional;
import com.timviecnhanh.job.job.risk.VietnameseRiskText;
import java.util.regex.Pattern;

@Component
public class CredentialRequestRiskRule implements JobRiskRule {
    private static final Pattern REQUEST = Pattern.compile(
            "\\b(?:gui|cung cap|chia se|nop|chuyen|doc|nhap)\\b[^.!?,;]{0,48}\\b"
            +"(?:otp|mat khau|ma pin|cvv|ma xac thuc|thong tin the|tai khoan ngan hang)\\b");
    private static final Pattern WARNING_ONLY = Pattern.compile(
            "^(?:neu co nguoi|neu ai|neu bat ky ai|neu mot nguoi|"
            +"hay bao cao|bao cao ngay|thong bao den ung vien|canh bao ung vien)\\b");

    @Override
    public Optional<RiskFinding> evaluate(JobRiskContext context) {
        var job = context.job();
        if (job == null) return Optional.empty();
        for (String value : new String[]{job.getTitle(), job.getDescription(), job.getRequirements(), job.getBenefits()}) {
            if (value == null) continue;
            for (String clause : VietnameseRiskText.clauses(value)) {
                if (WARNING_ONLY.matcher(clause).find()) continue;
                if (VietnameseRiskText.positiveRequest(clause, REQUEST)) {
                    return Optional.of(new RiskFinding(4,
                            "Tin có dấu hiệu yêu cầu cung cấp thông tin bảo mật.",
                            "SENSITIVE_INFORMATION_REQUEST", "CONTENT_RISK"));
                }
            }
        }
        return Optional.empty();
    }
}
